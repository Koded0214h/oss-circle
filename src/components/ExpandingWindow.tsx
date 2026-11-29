import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * A pinned stage that grows its child from a framed window to the full
 * viewport as you scroll through it. The top of the window peeks above the
 * fold before scrolling starts. Reduced motion shows the framed window, static.
 */
export function ExpandingWindow({ children }: { children: ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduce(mq.matches);
    const on = () => setReduce(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    if (reduce) return;
    const section = sectionRef.current;
    const box = boxRef.current;
    if (!section || !box) return;
    let raf = 0;

    const update = () => {
      raf = 0;
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const rect = section.getBoundingClientRect();
      const travel = section.offsetHeight - vh; // pinned scroll distance
      // grow over the first 70% of the pinned distance, then hold full-screen
      const raw = travel > 0 ? -rect.top / (travel * 0.7) : 0;
      const p = Math.min(1, Math.max(0, raw));
      const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2; // ease in-out

      const w0 = Math.min(1040, vw - 32);
      const h0 = Math.min(640, vh * 0.72);
      const navH = vw >= 640 ? 72 : 64;
      // full size covers the whole screen; the window's top bar grows to the
      // docked nav's height so the nav sits inside it instead of colliding
      box.style.width = `${w0 + (vw - w0) * e}px`;
      box.style.height = `${h0 + (vh - h0) * e}px`;
      box.style.marginTop = `${24 * (1 - e)}px`;
      box.style.setProperty('--frame-pad', `${7 * (1 - e)}px`);
      box.style.setProperty('--frame-radius', `${22 * (1 - e)}px`);
      box.style.setProperty('--chrome-h', `${40 + (navH - 40) * e}px`);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [reduce]);

  if (reduce)
    return (
      <section className="px-4 pt-6">
        <div className="mx-auto h-[min(640px,72svh)] max-w-[1040px]">{children}</div>
      </section>
    );

  return (
    <section ref={sectionRef} className="relative h-[260svh]">
      <div className="sticky top-0 flex h-svh items-start justify-center overflow-hidden">
        <div ref={boxRef} className="will-change-[width,height]">
          {children}
        </div>
      </div>
    </section>
  );
}
