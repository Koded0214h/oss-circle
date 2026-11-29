import type { ReactNode } from 'react';

const MASK = '[mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_78%)]';

/**
 * Inner-page hero in the landing style: the masked grid background,
 * a large display headline, a short intro and optional actions or content.
 */
export function PageHero({
  title,
  intro,
  eyebrow,
  actions,
  children,
  align = 'center',
  size = 'lg',
}: {
  title: ReactNode;
  intro?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  align?: 'center' | 'left';
  size?: 'lg' | 'md';
}) {
  const centered = align === 'center';
  return (
    <section data-nav-hero className="relative overflow-hidden px-4">
      <div className={`grid-paper pointer-events-none absolute inset-0 ${MASK}`} aria-hidden="true" />
      <div
        className={`pointer-events-none relative mx-auto flex max-w-[1100px] flex-col py-[clamp(56px,11vh,120px)] [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_label]:pointer-events-auto ${
          centered ? 'items-center text-center' : 'items-start'
        }`}
      >
        {eyebrow && <div className="mb-5">{eyebrow}</div>}
        <h1 className={`display ${size === 'lg' ? 'text-[clamp(42px,7vw,96px)]' : 'text-[clamp(36px,5.6vw,72px)]'} leading-[0.98] ${centered ? 'max-w-[16ch]' : 'max-w-[18ch]'}`}>
          {title}
        </h1>
        {intro && <div className={`mt-6 max-w-[38rem] text-[16px] text-sub-strong sm:text-[18.5px] ${centered ? 'mx-auto' : ''}`}>{intro}</div>}
        {actions && <div className={`mt-9 flex flex-col gap-3.5 sm:flex-row ${centered ? 'items-center justify-center' : ''}`}>{actions}</div>}
        {children && <div className={`mt-9 w-full ${centered ? 'max-w-2xl' : ''}`}>{children}</div>}
      </div>
    </section>
  );
}

/** Small pill used above hero headlines (status, counts, dates). */
export function HeroPill({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'lime' }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-[12.5px] tracking-[0.02em] ${
        tone === 'lime' ? 'bg-lime text-on-accent' : 'border border-line bg-surface text-sub-strong'
      }`}
    >
      {children}
    </span>
  );
}

/** A heading for sections inside inner pages. */
export function SectionTitle({ title, aside }: { title: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <h2 className="display max-w-[18ch] text-[clamp(28px,3.8vw,48px)]">{title}</h2>
      {aside}
    </div>
  );
}
