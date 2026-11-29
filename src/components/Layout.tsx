import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { GithubIcon } from './ui.tsx';
import { Nav } from './Nav.tsx';
import { KODEDLABS_URL, REPO_URL, WHATSAPP_URL } from '../lib/links.ts';
import { AsciiLandscape } from './AsciiLandscape.tsx';
import { useApi } from '../lib/api.ts';

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden="true">
        <rect width="28" height="28" rx="7" fill={dark ? '#fafaf8' : '#171717'} />
        <rect x="6" y="6" width="5" height="5" rx="1.2" fill="#b8f34a" />
        <rect x="11.5" y="11.5" width="5" height="5" rx="1.2" fill={dark ? '#171717' : '#fafaf8'} opacity=".35" />
        <rect x="17" y="17" width="5" height="5" rx="1.2" fill="#b8f34a" />
        <rect x="17" y="6" width="5" height="5" rx="1.2" fill={dark ? '#171717' : '#fafaf8'} opacity=".35" />
        <rect x="6" y="17" width="5" height="5" rx="1.2" fill={dark ? '#171717' : '#fafaf8'} opacity=".35" />
      </svg>
      <span className={`text-[16px] font-semibold tracking-tight ${dark ? 'text-white' : 'text-ink'}`}>OSS Circle</span>
    </span>
  );
}

interface SiteInfo {
  githubUrl: string;
  contactEmail: string;
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[16px] font-semibold text-white">{title}</p>
      <span className="mt-2 mb-4 block h-px w-full max-w-[200px] bg-white/70" aria-hidden="true" />
      <ul className="space-y-2.5 text-[14px]">{children}</ul>
    </div>
  );
}

function Social({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="grid size-12 place-items-center rounded-full border-2 border-white/85 text-white transition-colors hover:border-lime hover:bg-lime hover:text-[#171717]"
    >
      {children}
    </a>
  );
}

function Footer() {
  const { data: site } = useApi<SiteInfo>('/api/site');
  const link = 'text-white/75 transition-colors hover:text-lime';
  return (
    <footer className="on-dark relative flex min-h-svh flex-col justify-end overflow-hidden pt-[300px] text-white sm:pt-[320px]">
      {/* sky is the page background; the canvas paints the dark forest floor behind the content */}
      <AsciiLandscape />
      <div data-footer-content className="relative">
        <div className="container-page grid grid-cols-2 gap-x-6 gap-y-9 pt-10 pb-10 lg:grid-cols-[1fr_1fr_1fr_auto_1.2fr] lg:items-start lg:gap-10">
          <FooterColumn title="Explore">
            <li><Link className={link} to="/projects">Explore projects</Link></li>
            <li><Link className={link} to="/issues">Good first issues</Link></li>
            <li><Link className={link} to="/opportunities">Opportunities</Link></li>
            <li><Link className={link} to="/sprints">Sprints and events</Link></li>
          </FooterColumn>
          <FooterColumn title="Contribute">
            <li><Link className={link} to="/submit">Submit a project</Link></li>
            <li><Link className={link} to="/about">About</Link></li>
            <li><Link className={link} to="/privacy">Privacy policy</Link></li>
          </FooterColumn>
          <FooterColumn title="Community">
            <li><a className={link} href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp group</a></li>
            <li><a className={link} href={REPO_URL} target="_blank" rel="noopener noreferrer">Source on GitHub</a></li>
            <li><a className={link} href={KODEDLABS_URL} target="_blank" rel="noopener noreferrer">KodedLabs</a></li>
          </FooterColumn>
          <div className="flex gap-3 self-end lg:self-auto lg:pt-1">
            <Social href={WHATSAPP_URL} label="WhatsApp community">
              <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
                <path d="M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.3 4.8 4.9-1.3A9.8 9.8 0 1 0 12 2.2Zm0 17.8a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20Zm4.4-6c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.7-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.3-.2Z" />
              </svg>
            </Social>
            <Social href={site?.githubUrl || REPO_URL} label="GitHub">
              <GithubIcon className="size-5" />
            </Social>
            <Social href={KODEDLABS_URL} label="KodedLabs">
              <img src="/kl-mark.png" alt="" width={20} height={20} className="size-5 object-contain" />
            </Social>
          </div>
          <div className="col-span-2 lg:col-span-1 lg:text-right">
            <p className="text-[22px] font-semibold tracking-[-0.02em]">OSS Circle</p>
            <p className="mt-2 text-[14px] text-white/75 lg:ml-auto lg:max-w-[30ch]">
              A community directory connecting open-source projects with developers who want to contribute to them.
            </p>
            {site?.contactEmail && (
              <a className={`${link} mt-3 inline-block text-[14px] font-medium`} href={`mailto:${site.contactEmail}`}>
                {site.contactEmail}
              </a>
            )}
          </div>
        </div>
        <div className="container-page">
          <div className="flex flex-col gap-4 border-t border-white/15 py-5 text-[12.5px] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link to="/" className="flex items-center gap-2 text-[17px] font-semibold text-white">
                <HubMarkDark />
                OSS Circle
              </Link>
              <Link className={link} to="/submit">Submit a project</Link>
              <Link className={link} to="/privacy">Privacy policy</Link>
            </div>
            <a href={KODEDLABS_URL} target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-2 text-white/60 hover:text-white">
              © {new Date().getFullYear()} OSS Circle, an initiative by
              <img
                src="/kodedlabs-lockup.png"
                alt="KodedLabs"
                width={85}
                height={32}
                className="h-8 w-auto opacity-70 mix-blend-screen invert transition-opacity group-hover:opacity-100"
              />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

/** Grid mark for dark backgrounds. */
function HubMarkDark() {
  return (
    <svg viewBox="0 0 28 28" className="size-6" aria-hidden="true">
      <rect x="4" y="4" width="6" height="6" rx="1.4" fill="#b8f34a" />
      <rect x="11" y="11" width="6" height="6" rx="1.4" fill="#ffffff" />
      <rect x="18" y="18" width="6" height="6" rx="1.4" fill="#b8f34a" />
      <rect x="18" y="4" width="6" height="6" rx="1.4" fill="#ffffff" opacity=".3" />
      <rect x="4" y="18" width="6" height="6" rx="1.4" fill="#ffffff" opacity=".3" />
    </svg>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="flex min-h-dvh flex-col">
      <Nav />
      <main id="main" className="flex-1 pt-[76px] sm:pt-[90px]">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
