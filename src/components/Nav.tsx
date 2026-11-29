import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { switchTheme, useTheme } from '../lib/theme.ts';
import { KODEDLABS_URL } from '../lib/links.ts';

const LINKS = [
  { to: '/projects', label: 'Explore' },
  { to: '/issues', label: 'Issues' },
  { to: '/opportunities', label: 'Opportunities' },
  { to: '/sprints', label: 'Sprints' },
  { to: '/about', label: 'About' },
];


/** The OSS Circle grid mark on its own, sized by the parent. */
export function HubMark({ className = 'size-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <rect x="4" y="4" width="6" height="6" rx="1.4" fill="var(--color-lime)" stroke="var(--color-ink)" strokeWidth="1.2" />
      <rect x="11" y="11" width="6" height="6" rx="1.4" fill="var(--color-ink)" />
      <rect x="18" y="18" width="6" height="6" rx="1.4" fill="var(--color-lime)" stroke="var(--color-ink)" strokeWidth="1.2" />
      <rect x="18" y="4" width="6" height="6" rx="1.4" fill="var(--color-ink)" opacity=".25" />
      <rect x="4" y="18" width="6" height="6" rx="1.4" fill="var(--color-ink)" opacity=".25" />
    </svg>
  );
}

/** True once the page's hero (or, without one, the first 160px) has scrolled out of view. */
function useDocked() {
  const { pathname } = useLocation();
  const [docked, setDocked] = useState(false);
  useEffect(() => {
    setDocked(false);
    let observer: IntersectionObserver | undefined;
    let onScroll: (() => void) | undefined;
    // wait a frame so the new route's hero is in the DOM
    const raf = requestAnimationFrame(() => {
      const hero = document.querySelector('[data-nav-hero]');
      if (hero) {
        observer = new IntersectionObserver(([entry]) => setDocked(!entry.isIntersecting), { rootMargin: '-80px 0px 0px 0px' });
        observer.observe(hero);
      } else {
        onScroll = () => setDocked(window.scrollY > 160);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
      }
    });
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      if (onScroll) window.removeEventListener('scroll', onScroll);
    };
  }, [pathname]);
  return docked;
}

export function ThemeToggle({ size }: { size: 'lg' | 'sm' }) {
  const theme = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    switchTheme(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  };
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className={
        size === 'lg'
          ? 'grid size-[46px] shrink-0 place-items-center rounded-full border-[3.5px] border-ink bg-surface text-ink transition-colors hover:bg-lime hover:text-on-accent sm:size-[54px]'
          : 'grid size-9 shrink-0 place-items-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink'
      }
    >
      {theme === 'dark' ? (
        <svg viewBox="0 0 24 24" className={size === 'lg' ? 'size-5' : 'size-[18px]'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className={size === 'lg' ? 'size-5' : 'size-[18px]'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      )}
    </button>
  );
}

function KodedLabsLink({ size }: { size: 'lg' | 'sm' }) {
  return (
    <a
      href={KODEDLABS_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="KodedLabs (opens kodedlabs.com)"
      title="KodedLabs"
      className={
        size === 'lg'
          ? 'grid size-[46px] shrink-0 place-items-center overflow-hidden rounded-full border-[3.5px] border-ink bg-black transition-transform hover:-rotate-6 sm:size-[54px]'
          : 'grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-black ring-1 ring-line-strong transition-transform hover:-rotate-6'
      }
    >
      <img src="/kl-mark.png" alt="" width={64} height={64} className="size-[54%] object-contain" />
    </a>
  );
}

function MenuButton({ open, onClick, variant }: { open: boolean; onClick: () => void; variant: 'pill' | 'tab' }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls="site-menu"
      onClick={onClick}
      className={
        variant === 'pill'
          ? 'grid h-9 w-14 place-items-center rounded-full bg-surface text-ink transition-colors hover:bg-lime hover:text-on-accent sm:h-11 sm:w-16 lg:hidden'
          : 'grid size-9 place-items-center rounded-full text-ink hover:bg-muted lg:hidden'
      }
    >
      <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
      <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={variant === 'pill' ? 2 : 1.6} aria-hidden="true">
        {open ? <path d="m5 5 10 10M15 5 5 15" strokeLinecap="round" /> : <path d="M3 6h14M3 10h14M3 14h14" strokeLinecap="round" />}
      </svg>
    </button>
  );
}

/** State 1: badge + black pill of white pill links, over the hero. */
function PillNav({ hidden, menuOpen, toggleMenu }: { hidden: boolean; menuOpen: boolean; toggleMenu: () => void }) {
  const pill = (active: boolean) =>
    `flex h-9 items-center rounded-full px-3.5 font-mono text-[13px] tracking-[0.04em] uppercase whitespace-nowrap transition-colors sm:h-11 sm:px-[18px] sm:text-[14.5px] ${
      active ? 'bg-lime text-on-accent' : 'bg-surface text-ink hover:bg-lime hover:text-on-accent'
    }`;
  return (
    <div
      inert={hidden}
      aria-hidden={hidden || undefined}
      className={`absolute inset-x-0 top-3 flex justify-center px-2 transition-[opacity,transform] duration-300 ease-out sm:top-4 ${
        hidden ? 'pointer-events-none -translate-y-3 opacity-0' : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Link
          to="/"
          aria-label="OSS Circle home"
          className="grid size-[46px] shrink-0 place-items-center rounded-full border-[3.5px] border-ink bg-surface transition-transform hover:rotate-6 sm:size-[54px]"
        >
          <HubMark className="size-6 sm:size-7" />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 rounded-full bg-ink p-[4px] sm:p-[5px]">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => `${pill(isActive)} hidden lg:flex`}>
              {l.label}
            </NavLink>
          ))}
          <MenuButton open={menuOpen} onClick={toggleMenu} variant="pill" />
          <NavLink to="/submit" className={({ isActive }) => `${pill(true)} hidden lg:flex${isActive ? ' ring-2 ring-surface ring-inset' : ''}`}>
            Submit a project
          </NavLink>
        </nav>
        <KodedLabsLink size="lg" />
        <ThemeToggle size="lg" />
      </div>
    </div>
  );
}

/** State 2: a tab hanging from the top edge, with concave corners. */
function TabNav({ hidden, menuOpen, toggleMenu }: { hidden: boolean; menuOpen: boolean; toggleMenu: () => void }) {
  const ear = 'pointer-events-none absolute top-0 size-6';
  return (
    <div
      inert={hidden}
      aria-hidden={hidden || undefined}
      className={`absolute inset-x-0 top-0 flex justify-center px-6 drop-shadow-[0_8px_18px_rgb(0_0_0/0.09)] transition-[transform,opacity] duration-300 ease-out sm:px-10 ${
        hidden ? 'pointer-events-none -translate-y-[110%] opacity-0' : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="relative w-full max-w-[1180px]">
        {/* concave corners joining the tab to the top edge */}
        <span className={`${ear} -left-6`} style={{ background: 'radial-gradient(circle at 0 100%, transparent 23.5px, var(--color-surface) 24px)' }} />
        <span className={`${ear} -right-6`} style={{ background: 'radial-gradient(circle at 100% 100%, transparent 23.5px, var(--color-surface) 24px)' }} />
        <nav aria-label="Main" className="grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 rounded-b-[24px] bg-surface px-3 sm:h-[72px] sm:px-6">
          <div className="flex items-center gap-6">
            <MenuButton open={menuOpen} onClick={toggleMenu} variant="tab" />
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) => `hidden text-[15px] whitespace-nowrap transition-colors lg:block ${isActive ? 'font-medium text-ink' : 'text-sub-strong hover:text-ink'}`}
              >
                {l.label}
              </NavLink>
            ))}
          </div>
          <Link to="/" aria-label="OSS Circle home" className="flex items-center gap-2">
            <HubMark className="size-7" />
            <span className="hidden text-[19px] font-semibold tracking-[-0.03em] text-ink sm:inline">OSS Circle</span>
          </Link>
          <div className="flex items-center justify-end gap-2">
            <Link
              to="/submit"
              className="btn-tex hidden h-10 items-center rounded-full bg-lime px-[18px] text-[14.5px] font-medium whitespace-nowrap text-on-accent hover:bg-lime-deep lg:inline-flex"
            >
              Submit a project
            </Link>
            <KodedLabsLink size="sm" />
            <ThemeToggle size="sm" />
          </div>
        </nav>
      </div>
    </div>
  );
}

export function Nav() {
  const docked = useDocked();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const toggleMenu = () => setMenuOpen((o) => !o);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0">
      <a
        href="#main"
        className="pointer-events-auto sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-contrast"
      >
        Skip to content
      </a>
      <div className="pointer-events-auto">
        <PillNav hidden={docked} menuOpen={menuOpen} toggleMenu={toggleMenu} />
        <TabNav hidden={!docked} menuOpen={menuOpen} toggleMenu={toggleMenu} />
      </div>
      {menuOpen && (
        <div ref={menuRef} id="site-menu" className="pointer-events-auto absolute inset-x-3 top-[72px] rounded-[24px] border border-line bg-surface p-2 shadow-xl lg:hidden">
          {[...LINKS, { to: '/submit', label: 'Submit a project' }].map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `block rounded-[16px] px-4 py-3 font-mono text-[15px] tracking-[0.04em] uppercase ${isActive ? 'bg-lime text-on-accent' : 'text-ink hover:bg-muted'}`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </div>
      )}
    </header>
  );
}
