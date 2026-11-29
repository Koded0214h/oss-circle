import type { ReactNode } from 'react';
import { Link } from 'react-router';

/**
 * Hero call to action: a white (light) or black (dark) pill with a raised lime
 * icon chip on the left. The chip has a soft glow, a top highlight and a
 * pressed-in bottom edge so it reads as a small physical key.
 */
export function IconButton({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="group inline-flex h-[60px] w-full max-w-[19rem] items-center gap-3.5 rounded-full sm:w-auto sm:max-w-none border border-line bg-surface py-2 pr-7 pl-2 text-[16px] font-medium text-ink shadow-[0_1px_0_rgb(0_0_0/0.04),0_10px_30px_-14px_rgb(0_0_0/0.22)] transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_1px_0_rgb(0_0_0/0.04),0_18px_36px_-16px_rgb(0_0_0/0.3)] active:translate-y-0 [:root[data-theme=dark]_&]:bg-black"
    >
      <span
        aria-hidden="true"
        className="relative grid size-11 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#d8ff8a_0%,#b8f34a_45%,#93cf2a_100%)] text-on-accent shadow-[0_8px_18px_-6px_rgb(155_214_46/0.85),0_2px_4px_rgb(0_0_0/0.12),inset_0_1.5px_0_rgb(255_255_255/0.75),inset_0_-3px_0_rgb(0_0_0/0.14)] transition-transform duration-300 ease-out group-hover:-rotate-12 group-hover:scale-105"
      >
        {icon}
      </span>
      {children}
    </Link>
  );
}

export function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="m15.2 15.2 4.3 4.3" />
    </svg>
  );
}

/** Hand pointer, as in a link cursor. */
export function CursorIcon() {
  return (
    <svg viewBox="2.5 2 20 20" className="size-[24px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 11.5V5a1.5 1.5 0 0 1 3 0v5.5" />
      <path d="M12 10V8.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.2a5.5 5.5 0 0 1-4.3-2.1l-2.7-3.4a1.6 1.6 0 0 1 2.3-2.2L9 15" />
    </svg>
  );
}

export function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="5" width="17" height="15" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <path d="m9 15 2 2 4-4" />
    </svg>
  );
}
