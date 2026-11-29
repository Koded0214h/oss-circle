import { useEffect, useRef } from 'react';

const CELL = 24; // matches .grid-paper background-size
const START_CARS = 24;
const MAX_CARS = 70;
const GROW_BY = 4;
const BASE_SPEED = 900; // px per second along the grid (minimum)
const IDLE_FADE_AFTER = 5000; // ms without movement before the train fades
const FADE_MS = 2200;

type Pt = { x: number; y: number };

/**
 * A little train on the hero grid. The engine follows the pointer along
 * right-angled grid tracks with no lag; the cars follow its exact path with
 * couplings between them and a touch of jitter. A blinking food cell adds
 * cars. Decorative; listens on the parent.
 */
export function GridSnake({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let cars = START_CARS;
    let food: { c: number; r: number } | null = null;

    // train state
    let head: Pt | null = null; // engine centre, px
    let trail: Pt[] = []; // visited points, newest first (head excluded)
    let queue: Pt[] = []; // upcoming cell centres to drive through
    let lastQueued: { c: number; r: number } | null = null;
    let lastMoveAt = 0;
    let opacity = 0;
    let raf = 0;
    let prev = 0;

    const centre = (c: number, r: number): Pt => ({ x: c * CELL + CELL / 2, y: r * CELL + CELL / 2 });
    const cellOf = (p: Pt) => ({ c: Math.floor(p.x / CELL), r: Math.floor(p.y / CELL) });

    const colors = () => {
      const s = getComputedStyle(document.documentElement);
      return { lime: s.getPropertyValue('--color-lime').trim() || '#b8f34a', ink: s.getPropertyValue('--color-ink').trim() || '#171717' };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = host.clientWidth;
      h = host.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / CELL);
      rows = Math.ceil(h / CELL);
      if (!food) placeFood();
    };

    const placeFood = () => {
      if (!cols || !rows) return;
      food = {
        c: Math.floor(cols * (0.18 + Math.random() * 0.64)),
        r: Math.floor(rows * (0.18 + Math.random() * 0.64)),
      };
    };

    // lay track from the last queued cell to the pointer cell: across, then down
    const enqueueTo = (c: number, r: number) => {
      if (!head) {
        head = centre(c, r);
        trail = [];
        lastQueued = { c, r };
        return;
      }
      let from = lastQueued ?? cellOf(head);
      let guard = 0;
      while ((from.c !== c || from.r !== r) && guard++ < 120) {
        from = from.c !== c ? { c: from.c + Math.sign(c - from.c), r: from.r } : { c: from.c, r: from.r + Math.sign(r - from.r) };
        queue.push(centre(from.c, from.r));
      }
      lastQueued = { c, r };
    };

    /** Point at distance d behind the engine, walking back along the trail. */
    const along = (d: number): Pt => {
      let cur = head!;
      let left = d;
      for (const p of trail) {
        const seg = Math.hypot(cur.x - p.x, cur.y - p.y);
        if (seg >= left) {
          const k = left / seg;
          return { x: cur.x + (p.x - cur.x) * k, y: cur.y + (p.y - cur.y) * k };
        }
        left -= seg;
        cur = p;
      }
      return cur; // train is longer than the track so far: cars bunch at the start
    };

    const step = (dt: number, now: number) => {
      if (!head || !queue.length) return;
      // no lag: cover most of the remaining track every frame, so the engine stays on the pointer
      const remaining = queue.length * CELL;
      const wobble = 1 + 0.12 * Math.sin(now / 90);
      let budget = Math.max(BASE_SPEED * wobble * dt, remaining * Math.min(1, dt * 22));
      while (budget > 0 && queue.length) {
        const target = queue[0];
        const cur: Pt = head;
        const dx = target.x - cur.x;
        const dy = target.y - cur.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= budget) {
          trail.unshift({ ...head });
          head = { ...target };
          queue.shift();
          budget -= dist;
          const cell = cellOf(head);
          if (food && cell.c === food.c && cell.r === food.r) {
            cars = Math.min(MAX_CARS, cars + GROW_BY);
            placeFood();
          }
        } else {
          trail.unshift({ ...cur });
          head = { x: cur.x + (dx / dist) * budget, y: cur.y + (dy / dist) * budget };
          budget = 0;
        }
      }
      // keep only as much trail as the cars need
      let need = cars * CELL + CELL;
      let keep = 0;
      let cur = head;
      for (const p of trail) {
        keep++;
        need -= Math.hypot(cur.x - p.x, cur.y - p.y);
        cur = p;
        if (need <= 0) break;
      }
      trail.length = keep;
    };

    const draw = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, prev ? (now - prev) / 1000 : 0.016);
      prev = now;
      step(dt, now);

      const idle = now - lastMoveAt;
      const moving = queue.length > 0;
      const target = head && (moving || idle < IDLE_FADE_AFTER) ? 1 : 0;
      opacity += (target - opacity) * Math.min(1, (dt * 1000) / (target ? 120 : FADE_MS));
      if (opacity < 0.01 && !target) {
        head = null;
        trail = [];
        queue = [];
        lastQueued = null;
      }

      const { lime, ink } = colors();
      ctx.clearRect(0, 0, w, h);

      if (head && opacity > 0.01) {
        const pts = Array.from({ length: cars }, (_, i) => along(i * CELL));
        // couplings
        ctx.globalAlpha = opacity * 0.35;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
        // cars, tail first so the engine sits on top
        for (let i = pts.length - 1; i >= 0; i--) {
          const p = pts[i];
          const isEngine = i === 0;
          // jitter: each car rattles slightly on the track while moving
          const shake = moving ? 0.9 : 0.2;
          const jx = Math.sin(now / 45 + i * 1.7) * shake;
          const jy = Math.cos(now / 53 + i * 2.3) * shake;
          const size = isEngine ? CELL - 4 : CELL - 6 - Math.min(3, i * 0.05);
          ctx.globalAlpha = opacity * (isEngine ? 1 : 0.95 - (i / pts.length) * 0.45);
          ctx.fillStyle = lime;
          ctx.beginPath();
          ctx.roundRect(p.x - size / 2 + jx, p.y - size / 2 + jy, size, size, isEngine ? 5 : 4);
          ctx.fill();
          if (isEngine) {
            ctx.globalAlpha = opacity;
            ctx.strokeStyle = ink;
            ctx.lineWidth = 1.6;
            ctx.stroke();
            // headlight: a dot pointing where the engine is heading
            const next = queue[0];
            if (next) {
              const a = Math.atan2(next.y - p.y, next.x - p.x);
              ctx.fillStyle = ink;
              ctx.beginPath();
              ctx.arc(p.x + jx + Math.cos(a) * 5, p.y + jy + Math.sin(a) * 5, 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      if (food) {
        const pulse = 0.55 + 0.45 * Math.sin(now / 220);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = lime;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(food.c * CELL + 5, food.r * CELL + 5, CELL - 10, CELL - 10, 3);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };

    const start = () => {
      if (!raf) {
        prev = 0;
        raf = requestAnimationFrame(draw);
      }
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const onMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      const c = Math.floor((e.clientX - rect.left) / CELL);
      const r = Math.floor((e.clientY - rect.top) / CELL);
      if (c < 0 || r < 0 || c >= cols || r >= rows) return;
      lastMoveAt = performance.now();
      enqueueTo(c, r);
    };

    // only animate while the hero is on screen
    const io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()));
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    io.observe(host);
    resize();
    host.addEventListener('pointermove', onMove);

    return () => {
      ro.disconnect();
      io.disconnect();
      host.removeEventListener('pointermove', onMove);
      stop();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`} />;
}
