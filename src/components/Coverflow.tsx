import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';

/**
 * One row of cards fanned like a coverflow: the active card sits in front,
 * neighbours shrink, dim and tuck behind it. Click a card, use the arrows,
 * the dots or the left/right keys.
 */
export function Coverflow<T>({
  items,
  getKey,
  getName,
  renderCard,
  label,
}: {
  items: T[];
  getKey: (item: T) => string | number;
  getName: (item: T) => string;
  renderCard: (item: T, index: number, active: boolean) => ReactNode;
  label: string;
}) {
  const [active, setActive] = useState(Math.floor((items.length - 1) / 2));
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    setActive((a) => Math.min(a, Math.max(0, items.length - 1)));
  }, [items.length]);

  const go = (i: number) => setActive(Math.max(0, Math.min(items.length - 1, i)));
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') go(active - 1);
    if (e.key === 'ArrowRight') go(active + 1);
  };
  const step = narrow ? 118 : 205;
  const visible = narrow ? 1 : 2;

  return (
    <div className="relative overflow-x-clip" role="region" aria-roledescription="carousel" aria-label={label} onKeyDown={onKey}>
      <div className="relative mx-auto h-[540px] max-w-[1100px] sm:h-[560px]">
        {items.map((item, i) => {
          const d = i - active;
          const dist = Math.abs(d);
          const hidden = dist > visible;
          return (
            <div
              key={getKey(item)}
              aria-hidden={d !== 0}
              onClick={() => d !== 0 && go(i)}
              className={`absolute top-1/2 left-1/2 h-[500px] w-[280px] transition-[transform,opacity,filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:h-[520px] sm:w-[300px] ${
                d !== 0 ? 'cursor-pointer' : ''
              } ${hidden ? 'pointer-events-none' : ''}`}
              style={{
                transform: `translate(-50%, -50%) translateX(${d * step}px) scale(${1 - dist * 0.12})`,
                zIndex: 20 - dist,
                opacity: hidden ? 0 : 1,
                filter: d === 0 ? 'none' : `brightness(${1 - dist * 0.08}) saturate(${1 - dist * 0.15})`,
              }}
            >
              {renderCard(item, i, d === 0)}
            </div>
          );
        })}
      </div>

      {items.length > 1 && (
        <div className="mt-2 flex items-center justify-center gap-4">
          <ArrowButton dir="prev" onClick={() => go(active - 1)} disabled={active === 0} />
          <div className="flex gap-1.5">
            {items.map((item, i) => (
              <button
                key={getKey(item)}
                type="button"
                onClick={() => go(i)}
                aria-label={`Show ${getName(item)}`}
                aria-current={i === active}
                className={`h-1.5 rounded-full transition-all ${i === active ? 'w-6 bg-ink' : 'w-1.5 bg-line-strong hover:bg-sub'}`}
              />
            ))}
          </div>
          <ArrowButton dir="next" onClick={() => go(active + 1)} disabled={active === items.length - 1} />
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        Showing {items[active] ? getName(items[active]) : ''}, {active + 1} of {items.length}
      </p>
    </div>
  );
}

function ArrowButton({ dir, onClick, disabled }: { dir: 'prev' | 'next'; onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 'prev' ? 'Previous' : 'Next'}
      className="grid size-10 place-items-center rounded-full border border-line-strong bg-surface text-ink transition-colors hover:border-ink disabled:opacity-35"
    >
      <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d={dir === 'prev' ? 'M12 5 7 10l5 5' : 'm8 5 5 5-5 5'} />
      </svg>
    </button>
  );
}

/** Shared card layout for coverflow rows: cover, title, subtitle, description, stats, footer. */
export function CoverCard({
  cover,
  title,
  subtitle,
  description,
  stats,
  footLabel,
  footValue,
  action,
}: {
  cover: ReactNode;
  title: string;
  subtitle: ReactNode;
  description: string;
  stats: [string, string][];
  footLabel: string;
  footValue: string;
  action: ReactNode;
}) {
  return (
    <article className="flex h-full flex-col rounded-[22px] border border-line bg-surface p-3 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.45)]">
      {cover}
      <div className="flex flex-1 flex-col px-2 pt-4 pb-1">
        <h3 className="truncate text-[19px] font-semibold tracking-[-0.02em] text-ink">{title}</h3>
        <div className="mt-1 flex items-center gap-1.5 truncate text-[12px] text-sub-strong">{subtitle}</div>
        <p className="mt-3 text-[12.5px] font-semibold text-ink">Description</p>
        <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-sub-strong">{description}</p>
        <dl className="mt-4 grid grid-cols-3 gap-2">
          {stats.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-[11px] text-sub">{k}</dt>
              <dd className="truncate text-[13px] font-semibold text-success">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div className="min-w-0">
            <p className="text-[11px] text-sub">{footLabel}</p>
            <p className="truncate text-[16px] font-semibold tracking-[-0.02em] text-ink">{footValue}</p>
          </div>
          {action}
        </div>
      </div>
    </article>
  );
}

/** Lime-grid cover art with tinted glows and a centred badge. */
export function CoverArt({ seed, badge, children }: { seed: number; badge?: ReactNode; children: ReactNode }) {
  const glow = ['bg-lime/45', 'bg-info/30', 'bg-warning/30', 'bg-[#c084fc]/30'][seed % 4];
  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-[14px] bg-muted">
      <div className="grid-paper absolute inset-0" />
      <div className={`absolute -top-10 -left-8 size-44 rounded-full blur-2xl ${glow}`} />
      <div className="absolute -right-10 -bottom-12 size-40 rounded-full bg-lime/30 blur-2xl" />
      <div className="absolute inset-0 grid place-items-center">
        <div className="rotate-[-4deg] rounded-[16px] bg-surface p-2 shadow-[0_12px_30px_-10px_rgb(0_0_0/0.35)]">{children}</div>
      </div>
      {badge && <div className="absolute top-3 left-3">{badge}</div>}
    </div>
  );
}

export const roundArrowClass =
  'grid size-11 shrink-0 place-items-center rounded-full bg-ink text-contrast shadow-[0_8px_18px_-8px_rgb(0_0_0/0.6)] transition-transform hover:-rotate-45 hover:scale-105';

export function ArrowGlyph() {
  return (
    <svg viewBox="0 0 20 20" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10h12M11 5l5 5-5 5" />
    </svg>
  );
}
