import { useEffect, useRef, useState, type ReactNode } from 'react';

/** 5×7 pixel glyphs: 7 rows, like the 7 days of a contribution graph. */
const GLYPHS: Record<string, string[]> = {
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
};

/** Rasterise lines of text into a grid of cells, each glyph pixel doubled. */
function rasterise(lines: string[]) {
  // build each line on its own, then centre the shorter lines under the longest
  const bands = lines.map((line) => {
    const band: string[] = Array.from({ length: 7 }, () => '');
    [...line].forEach((ch, i) => {
      const g = GLYPHS[ch] ?? GLYPHS[' '];
      for (let r = 0; r < 7; r++) band[r] += (i ? '.' : '') + g[r];
    });
    return band;
  });
  const lineWidth = Math.max(...bands.map((b) => b[0].length));
  const rows: string[][] = [];
  bands.forEach((band, li) => {
    const pad = Math.floor((lineWidth - band[0].length) / 2);
    rows.push(...band.map((b) => [...'.'.repeat(pad) + b]));
    if (li < bands.length - 1) rows.push([]); // one blank row between lines
  });
  // double every pixel into a 2×2 block so the letters read bold
  const bold = rows.flatMap((r) => {
    const wide = r.flatMap((ch) => [ch, ch]);
    return [wide, [...wide]];
  });
  const width = Math.max(...bold.map((r) => r.length));
  return { rows: bold, width, height: bold.length };
}

const PALETTE = {
  dark: { bg: ['#1e1f1d', '#24331a', '#2f4d17', '#466f1c'], unlit: '#2f4d17', outline: '' },
  light: { bg: ['#ebebe6', '#e0ecce', '#cbe6a3', '#addb6c'], unlit: '#cbe6a3', outline: '#171717' },
};
const LIME = '#b8f34a';

/**
 * A full-height contribution graph whose brightest cells spell out a word.
 * The letters light up column by column when the section scrolls into view.
 */
export function SprintGraph({ children }: { children: ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [textBottom, setTextBottom] = useState<number | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0;
    let h = 0;
    let cell = 0;
    let cols = 0;
    let rows = 0;
    let offX = 0;
    let offY = 0;
    let text = new Set<string>();
    let textCols: [number, number] = [0, 0];
    let bg: number[] = [];
    let revealStart = 0; // 0 = not revealed yet
    let raf = 0;

    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = wrap.clientWidth;
      h = wrap.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const lines = w < 720 ? ['OSS', 'CIRCLE'] : ['OSS CIRCLE'];
      const t = rasterise(lines);
      const pad = w < 720 ? 3 : 6;
      cols = t.width + pad * 2;
      cell = Math.min(20, w / cols);
      cols = Math.floor(w / cell);
      rows = Math.ceil(h / cell);
      offX = (w - cols * cell) / 2;
      offY = 0;

      const startC = Math.floor((cols - t.width) / 2);
      const startR = Math.max(1, Math.floor(rows * 0.42 - t.height / 2));
      text = new Set();
      t.rows.forEach((row, r) => row.forEach((ch, c) => ch === '#' && text.add(`${startC + c},${startR + r}`)));
      textCols = [startC, startC + t.width];
      setTextBottom(offY + (startR + t.height) * cell);

      // deterministic background "activity", denser near the word
      bg = [];
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const x = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
          const f = x - Math.floor(x);
          const near = Math.abs(r - (startR + t.height / 2)) / rows;
          const v = f - near * 0.9;
          bg.push(v > 0.86 ? 3 : v > 0.7 ? 2 : v > 0.48 ? 1 : 0);
        }
      draw(performance.now());
    };

    const draw = (now: number) => {
      raf = 0;
      const pal = PALETTE[document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'];
      const BG = pal.bg;
      ctx.clearRect(0, 0, w, h);
      const gap = Math.max(1, cell * 0.16);
      const size = cell - gap;
      const radius = Math.min(4, size * 0.22);
      const span = textCols[1] - textCols[0];
      const progress = reduce ? 1 : revealStart ? Math.min(1, (now - revealStart) / 1400) : 0;
      const litUpTo = textCols[0] + progress * (span + 2);

      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const isText = text.has(`${c},${r}`);
          const lit = isText && c <= litUpTo;
          ctx.fillStyle = isText ? (lit ? LIME : pal.unlit) : BG[bg[r * cols + c]];
          ctx.beginPath();
          ctx.roundRect(offX + c * cell + gap / 2, offY + r * cell + gap / 2, size, size, radius);
          ctx.fill();
          if (lit && pal.outline) {
            ctx.strokeStyle = pal.outline;
            ctx.lineWidth = Math.max(0.8, cell * 0.07);
            ctx.stroke();
          }
          if (isText && c <= litUpTo && c > litUpTo - 2 && progress < 1) {
            ctx.fillStyle = 'rgb(255 255 255 / 0.35)';
            ctx.fill();
          }
        }
      if (progress < 1 && revealStart) raf = requestAnimationFrame(draw);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !revealStart) {
          revealStart = performance.now();
          if (!raf) raf = requestAnimationFrame(draw);
        }
      },
      { threshold: 0.35 },
    );
    const ro = new ResizeObserver(layout);
    ro.observe(wrap);
    const onTheme = () => draw(performance.now());
    window.addEventListener('osshub:theme', onTheme);
    io.observe(wrap);
    layout();
    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('osshub:theme', onTheme);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={wrapRef} className="relative h-full w-full">
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0" />
      <div
        className="absolute inset-x-0 flex flex-col items-center px-4 text-center"
        style={{ top: textBottom !== null ? textBottom + 36 : '60%' }}
      >
        {children}
      </div>
    </div>
  );
}
