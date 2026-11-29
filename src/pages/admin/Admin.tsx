import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router';
import { Logo } from '../../components/Layout.tsx';
import { ThemeToggle } from '../../components/Nav.tsx';
import { Button, ErrorNote, Spinner } from '../../components/ui.tsx';
import { TextField } from '../../components/fields.tsx';
import { api, ApiError, usePageMeta } from '../../lib/api.ts';
import { SubmissionDetail, SubmissionsList } from './Submissions.tsx';
import { ProjectEdit, ProjectsList } from './Projects.tsx';
import { OpportunitiesAdmin } from './Opportunities.tsx';
import { EventsAdmin } from './Events.tsx';
import { IssueFeedAdmin } from './IssueFeed.tsx';

function Login({ onDone, configured }: { onDone: () => void; configured: boolean }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/admin/login', { method: 'POST', json: { password } });
      onDone();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-[18px] border border-line bg-surface p-7">
        <Logo />
        <h1 className="mt-6 text-[22px] font-semibold">Reviewer sign-in</h1>
        {!configured ? (
          <p className="mt-3 text-[14px] text-sub-strong">
            Admin access isn't configured. Set <code className="font-mono">ADMIN_PASSWORD</code> (and <code className="font-mono">SESSION_SECRET</code> in
            production) on the server.
          </p>
        ) : (
          <>
            <div className="mt-6">
              <TextField label="Password" name="password" type="password" autoComplete="current-password" required value={password} onChange={setPassword} />
            </div>
            {error && (
              <div className="mt-4">
                <ErrorNote>{error}</ErrorNote>
              </div>
            )}
            <Button type="submit" variant="dark" className="mt-6 w-full" disabled={busy || !password}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </>
        )}
        <Link to="/" className="mt-6 block text-center text-[13px] text-sub hover:text-ink">
          Back to the site
        </Link>
      </form>
    </div>
  );
}

const NAV = [
  { to: '/admin', label: 'Submissions', end: true },
  { to: '/admin/projects', label: 'Projects' },
  { to: '/admin/opportunities', label: 'Opportunities' },
  { to: '/admin/events', label: 'Sprints & events' },
  { to: '/admin/issues', label: 'Issue feed' },
];

export default function Admin() {
  usePageMeta('Admin — OSS Circle');
  const [session, setSession] = useState<{ configured: boolean; authenticated: boolean } | null>(null);
  const check = () => api<{ configured: boolean; authenticated: boolean }>('/api/admin/session').then(setSession).catch(() => setSession({ configured: false, authenticated: false }));
  useEffect(() => {
    void check();
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  if (!session) return <div className="container-page"><Spinner /></div>;
  if (!session.authenticated) return <Login configured={session.configured} onDone={() => void check()} />;

  async function logout() {
    await api('/api/admin/logout', { method: 'POST' }).catch(() => undefined);
    void check();
  }

  return (
    <div className="min-h-dvh">
      <header className="on-dark sticky top-0 z-40 bg-panel text-white">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-6 px-4">
          <Link to="/admin" aria-label="Admin home">
            <Logo dark />
          </Link>
          <nav className="flex flex-1 gap-1 overflow-x-auto" aria-label="Admin">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) => `rounded-full px-3 py-1.5 text-[14px] whitespace-nowrap ${isActive ? 'bg-white/15 text-white' : 'text-white/60 hover:text-white'}`}
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <Link to="/" className="hidden text-[13px] text-white/60 hover:text-white sm:block">
            View site
          </Link>
          <button type="button" onClick={logout} className="text-[13px] text-white/60 hover:text-white">
            Sign out
          </button>
          <div className="[&_button]:border-white/25 [&_button]:text-white">
            <ThemeToggle size="sm" />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1280px] px-4 py-8">
        <Routes>
          <Route index element={<SubmissionsList />} />
          <Route path="submissions/:id" element={<SubmissionDetail />} />
          <Route path="projects" element={<ProjectsList />} />
          <Route path="projects/:id" element={<ProjectEdit />} />
          <Route path="opportunities" element={<OpportunitiesAdmin />} />
          <Route path="events" element={<EventsAdmin />} />
          <Route path="issues" element={<IssueFeedAdmin />} />
        </Routes>
      </main>
    </div>
  );
}
