import { useEffect, useRef } from 'react';

/**
 * ASCII forest at dusk: layered mountains, pine forests, a fire-lookout tower
 * with a power line and a few birds, rendered as monospace characters.
 * Layers run from pale teal (far) to near-black green (near), so the footer
 * content sits on the dark forest floor. Drawn once per size; deterministic.
 */

/**
 * Height of the scenic band: everything above the footer content, plus a
 * little overlap so the content sits among the nearest trees.
 */
function bandHeight(host: HTMLElement, H: number) {
  const content = host.querySelector<HTMLElement>('[data-footer-content]');
  const contentH = content ? content.offsetHeight : 300;
  return Math.max(220, Math.min(H * 0.78, H - contentH + 70));
}

const TOWER = [
  '   _______   ',
  '  /_______\\  ',
  '  |[_]|[_]|  ',
  '  |___|___|  ',
  '   |\\   /|   ',
  '   | \\ / |   ',
  '   |  X  |   ',
  '   | / \\ |   ',
  '   |/   \\|   ',
  '   |\\   /|   ',
  '   | \\ / |   ',
  '   |  X  |   ',
  '   | / \\ |   ',
  '  /|/   \\|\\  ',
  ' / |\\   /| \\ ',
];

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

type Layer = {
  top: (x: number) => number; // y of the layer's surface at x (px)
  color: string;
  fill: string; // interior characters, picked by noise
  density: number; // 0..1 chance an interior cell shows a character
  apex: string;
};

export function AsciiLandscape({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = host.clientWidth;
      const H = host.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const fontSize = W < 640 ? 10 : 12;
      ctx.font = `${fontSize}px 'Geist Mono Variable', ui-monospace, Menlo, monospace`;
      ctx.textBaseline = 'top';
      const cw = ctx.measureText('M').width;
      const ch = Math.round(fontSize * 1.12);
      const cols = Math.ceil(W / cw);
      const rows = Math.ceil(H / ch);
      const L = bandHeight(host, H);
      const rand = rng(7);
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';

      // forest floor: fade to near-black green from the trees down, so the content always sits on dark
      const floor = ctx.createLinearGradient(0, L * 0.6, 0, L + 40);
      floor.addColorStop(0, 'rgba(18, 34, 25, 0)');
      floor.addColorStop(0.75, 'rgba(18, 34, 25, 0.92)');
      floor.addColorStop(1, '#0c1510');
      ctx.fillStyle = floor;
      ctx.fillRect(0, L * 0.6, W, H - L * 0.6);

      // smooth ridge from a few sine octaves
      const ridge = (base: number, amp: number, f: number, phase: number) => (x: number) =>
        base - amp * (0.55 * Math.sin(x * f + phase) + 0.3 * Math.sin(x * f * 2.3 + phase * 1.7) + 0.15 * Math.sin(x * f * 5.1 + phase * 0.3));

      // pine forest: the surface is the lowest of many narrow triangles
      const forest = (base: number, minH: number, maxH: number, spacing: number, seed: number) => {
        const r = rng(seed);
        const trees: { x: number; top: number }[] = [];
        for (let x = -spacing; x < W + spacing; x += spacing * (0.55 + r() * 0.9)) trees.push({ x, top: base - (minH + r() * (maxH - minH)) });
        const slope = 2.6; // px down per px sideways: tall, narrow pines
        return (x: number) => {
          let y = base;
          for (const t of trees) {
            const d = Math.abs(x - t.x);
            const ty = t.top + d * slope;
            if (ty < y) y = ty;
          }
          return y;
        };
      };

      const s = L / 340; // scale the scene to the band height
      const layers: Layer[] = [
        { top: ridge(L * 0.34, 55 * s, 0.006, 1.2), color: '#8db3ac', fill: '. ', density: 0.18, apex: '^' },
        { top: ridge(L * 0.5, 45 * s, 0.009, 4.1), color: '#6a958a', fill: '.:', density: 0.3, apex: '^' },
        { top: forest(L * 0.68, 20 * s, 60 * s, 16 * s + 6, 11), color: '#5f8f7c', fill: ':!', density: 0.45, apex: 'A' },
        { top: forest(L * 0.8, 30 * s, 90 * s, 22 * s + 8, 23), color: '#3f6d5a', fill: '!|', density: 0.6, apex: 'A' },
        { top: forest(L * 0.97, 50 * s, 170 * s, 34 * s + 10, 37), color: '#21422f', fill: '#%', density: 0.75, apex: 'A' },
      ];
      const ground = { color: '#1a2e22', fill: '.,`', density: 0.22 };

      const inside = (li: number, x: number, y: number) => y >= layers[li].top(x);
      const frontLayer = (x: number, y: number) => {
        for (let i = layers.length - 1; i >= 0; i--) if (inside(i, x, y)) return i;
        return -1;
      };

      // tower grid placement: legs end inside the middle forest
      const towerCol = Math.round((W * (W < 640 ? 0.62 : 0.46)) / cw) - Math.floor(TOWER[0].length / 2);
      const towerBottomRow = Math.round((L * 0.84) / ch);
      const towerTopRow = towerBottomRow - TOWER.length + 1;
      const towerAt = (c: number, r: number) => {
        const tr = r - towerTopRow;
        const tc = c - towerCol;
        if (tr < 0 || tr >= TOWER.length || tc < 0 || tc >= TOWER[0].length) return '';
        const chr = TOWER[tr][tc];
        return chr === ' ' ? '' : chr;
      };

      // power line: a sagging cable from the cabin to the right edge
      const cableStartX = (towerCol + TOWER[0].length - 2) * cw;
      const cableY0 = (towerTopRow + 2) * ch;
      const cableAt = (x: number) => {
        if (x < cableStartX) return null;
        const t = (x - cableStartX) / Math.max(1, W - cableStartX);
        return cableY0 + Math.sin(t * Math.PI) * 26 * s + t * 30 * s;
      };

      const birds = [
        [0.6, 0.18],
        [0.63, 0.15],
        [0.65, 0.2],
        [0.67, 0.16],
        [0.7, 0.13],
      ].map(([fx, fy]) => [Math.round((W * fx) / cw), Math.round((L * fy) / ch)]);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cw + cw / 2;
          const y = r * ch + ch / 2;
          const li = frontLayer(x, y);
          const nearTrees = li === layers.length - 1;
          let chr = '';
          let color = '';

          // tower sits in front of everything except the nearest trees
          const t = !nearTrees ? towerAt(c, r) : '';
          if (t) {
            chr = t;
            color = dark ? '#b7d3c9' : '#0e1c15';
          } else if (li >= 0) {
            const L_ = layers[li];
            const left = !inside(li, x - cw, y);
            const right = !inside(li, x + cw, y);
            const up = !inside(li, x, y - ch);
            if (left && right) chr = L_.apex;
            else if (left) chr = '/';
            else if (right) chr = '\\';
            else if (up) chr = li < 2 ? '_' : '^';
            else if (rand() < L_.density) chr = L_.fill[Math.floor(rand() * L_.fill.length)];
            color = L_.color;
            // the floor below the band becomes sparse ground texture
            if (!left && !right && !up && y > L * 1.02) {
              chr = rand() < ground.density ? ground.fill[Math.floor(rand() * ground.fill.length)] : '';
              color = ground.color;
            }
          } else {
            // sky: the cable and birds
            const cy = cableAt(x);
            if (cy !== null && Math.abs(y - cy) < ch / 2) {
              chr = (c + r) % 2 ? '-' : '~';
              color = '#6d7f78';
            } else if (birds.some(([bc, br]) => bc === c && br === r)) {
              chr = 'v';
              color = '#56665f';
            }
          }
          if (!chr) continue;
          ctx.fillStyle = color;
          ctx.fillText(chr, c * cw, r * ch);
        }
      }
    };

    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };
    const ro = new ResizeObserver(schedule);
    ro.observe(host);
    window.addEventListener('osshub:theme', schedule);
    // redraw once the monospace font has loaded so character widths are right
    void document.fonts?.ready.then(schedule);
    schedule();
    return () => {
      ro.disconnect();
      window.removeEventListener('osshub:theme', schedule);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`} />;
}
