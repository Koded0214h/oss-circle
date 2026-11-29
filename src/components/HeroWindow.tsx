/**
 * Interactive product mockup: a project page on the hub for the KodedLabs
 * project, with working tabs, filters, issue pick-up, a joinable session and
 * a checklist. Everything is local state; nothing is saved.
 *
 * It fills its parent. ExpandingWindow sets these CSS variables as it grows:
 *   --frame-pad / --frame-radius  melt the outer frame away
 *   --chrome-h                    grows the top bar to the docked nav's height
 */
import { useState, type ReactNode } from 'react';
import { REPO_URL, WHATSAPP_URL } from '../lib/links.ts';

const REPO = 'github.com/Koded0214h/oss-circle';

// ---------- mock data ----------

const LABEL = {
  gfi: { text: 'good first issue', cls: 'bg-lime text-on-accent' },
  docs: { text: 'documentation', cls: 'bg-info/15 text-info' },
  help: { text: 'help wanted', cls: 'bg-warning/15 text-warning' },
  ui: { text: 'design', cls: 'bg-[#c084fc]/20 text-[#9333ea] [:root[data-theme=dark]_&]:text-[#d8b4fe]' },
} as const;
type LabelKey = keyof typeof LABEL;

interface Issue {
  n: number;
  title: string;
  labels: LabelKey[];
  comments: number;
  who?: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  body: string;
  skills: string[];
}

const ISSUES: Issue[] = [
  { n: 42, title: 'Add a dark mode toggle to the project cards', labels: ['gfi', 'ui'], comments: 3, who: 'AO', level: 'Beginner', body: 'Cards should follow the site theme. Swap hard-coded colours for the theme tokens and add a visual check.', skills: ['React', 'CSS'] },
  { n: 39, title: 'Write setup docs for running the hub locally', labels: ['docs', 'gfi'], comments: 5, level: 'Beginner', body: 'Document cloning, environment variables and seeding the demo database, with a troubleshooting section.', skills: ['Writing', 'Markdown'] },
  { n: 37, title: 'Cache GitHub repository checks for an hour', labels: ['help'], comments: 8, who: 'TF', level: 'Intermediate', body: 'Repeated submissions hit the GitHub API every time. Cache results per repository with a one-hour expiry.', skills: ['Node.js', 'SQLite'] },
  { n: 33, title: 'Keyboard shortcuts for the explore filters', labels: ['ui'], comments: 2, level: 'Intermediate', body: 'Add "/" to focus search and number keys to toggle the first filters, with a small shortcuts hint.', skills: ['React', 'Accessibility'] },
  { n: 31, title: 'Weekly email digest of newly listed projects', labels: ['help', 'docs'], comments: 11, who: 'IB', level: 'Advanced', body: 'A scheduled job that emails subscribers a digest of projects published that week, with unsubscribe links.', skills: ['Node.js', 'Email'] },
];

const PEOPLE: { id: string; handle: string; prs: number; focus: string }[] = [
  { id: 'AO', handle: 'ada-o', prs: 14, focus: 'Frontend' },
  { id: 'TF', handle: 'tobi-f', prs: 11, focus: 'Backend' },
  { id: 'IB', handle: 'ife-b', prs: 9, focus: 'Infra' },
  { id: 'CN', handle: 'chi-n', prs: 7, focus: 'Docs' },
  { id: 'EM', handle: 'emeka-m', prs: 5, focus: 'Testing' },
  { id: 'DU', handle: 'dami-u', prs: 4, focus: 'Design' },
];
const TONES: Record<string, string> = {
  AO: 'bg-lime text-on-accent',
  TF: 'bg-info text-white',
  IB: 'bg-warning text-white',
  CN: 'bg-ink text-contrast',
  EM: 'bg-success text-white',
  DU: 'bg-[#c084fc] text-white',
  You: 'bg-ink text-lime',
};

const LANGS = [
  { name: 'TypeScript', pct: 71, color: '#3178c6' },
  { name: 'CSS', pct: 14, color: '#b8f34a' },
  { name: 'SQL', pct: 9, color: '#e38c00' },
  { name: 'Other', pct: 6, color: 'var(--color-line-strong)' },
];

const STEPS = ['Fork and clone the repo', 'npm install && npm run dev', 'Read CONTRIBUTING.md', 'Pick an issue and say hi'];

const COLS = 26;
const ROWS = 7;
const FILL = [
  'var(--color-muted)',
  'color-mix(in srgb, var(--color-lime) 28%, var(--color-muted))',
  'color-mix(in srgb, var(--color-lime) 62%, var(--color-muted))',
  'var(--color-lime)',
];
function level(r: number, c: number): number {
  const x = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
  const f = x - Math.floor(x);
  const v = f * 0.7 + (c / COLS) * 0.6;
  return v > 0.97 ? 3 : v > 0.8 ? 2 : v > 0.62 ? 1 : 0;
}

// ---------- small pieces ----------

function Avatar({ id, size = 'size-6' }: { id: string; size?: string }) {
  return (
    <span className={`grid ${size} shrink-0 place-items-center rounded-full font-mono text-[9.5px] font-medium ring-2 ring-surface ${TONES[id] ?? 'bg-muted text-ink'}`}>
      {id === 'You' ? 'You' : id}
    </span>
  );
}

const Icon = {
  star: (filled: boolean) => (
    <svg viewBox="0 0 16 16" className="size-3.5 text-warning" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.3">
      <path d="M8 1.5l1.9 4 4.3.5-3.2 3 .9 4.3L8 11.1 4.1 13.3l.9-4.3-3.2-3 4.3-.5z" strokeLinejoin="round" />
    </svg>
  ),
  fork: (
    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="4" cy="3.5" r="1.6" />
      <circle cx="12" cy="3.5" r="1.6" />
      <circle cx="8" cy="12.5" r="1.6" />
      <path d="M4 5v1.5c0 1.2 1 2 2 2h4c1 0 2-.8 2-2V5M8 8.5v2.4" />
    </svg>
  ),
  issue: (
    <svg viewBox="0 0 16 16" className="size-3.5 shrink-0 text-success" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="8" cy="8" r="6" />
      <circle cx="8" cy="8" r="1.4" fill="currentColor" />
    </svg>
  ),
  comment: (
    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" strokeLinejoin="round" />
    </svg>
  ),
  chevron: (open: boolean) => (
    <svg viewBox="0 0 16 16" className={`size-3.5 text-sub transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

function Card({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-[14px] border border-line bg-surface p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p className="text-[12.5px] font-medium text-ink">{title}</p>
        {aside}
      </div>
      {children}
    </div>
  );
}

function Languages() {
  return (
    <Card title="Languages">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {LANGS.map((l) => (
          <span key={l.name} style={{ width: `${l.pct}%`, background: l.color }} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
        {LANGS.map((l) => (
          <span key={l.name} className="inline-flex items-center gap-1.5 text-[11px] text-sub-strong">
            <span className="size-2 rounded-full" style={{ background: l.color }} />
            {l.name} <span className="font-mono text-sub">{l.pct}%</span>
          </span>
        ))}
      </div>
    </Card>
  );
}

function Checklist({ done, toggle }: { done: boolean[]; toggle: (i: number) => void }) {
  const count = done.filter(Boolean).length;
  return (
    <Card title="Getting started" aside={<span className="font-mono text-[10.5px] text-sub">{count}/{STEPS.length}</span>}>
      <div className="mb-3 h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-lime transition-[width] duration-300" style={{ width: `${(count / STEPS.length) * 100}%` }} />
      </div>
      <ul className="space-y-1">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => toggle(i)}
              aria-pressed={done[i]}
              className="flex w-full items-center gap-2.5 rounded-[8px] px-1.5 py-1 text-left text-[11.5px] text-sub-strong transition-colors hover:bg-muted"
            >
              <span
                className={`grid size-5 shrink-0 place-items-center rounded-full font-mono text-[10px] transition-colors ${
                  done[i] ? 'bg-lime text-on-accent' : 'border border-line-strong'
                }`}
              >
                {done[i] ? Icon.check : i + 1}
              </span>
              <span className={`${s.includes('npm') ? 'font-mono text-[11px]' : ''} ${done[i] ? 'text-sub line-through' : ''}`}>{s}</span>
            </button>
          </li>
        ))}
      </ul>
      {count === STEPS.length && <p className="mt-2 text-[11.5px] font-medium text-success">You're ready to open your first pull request.</p>}
    </Card>
  );
}

// ---------- window ----------

type Tab = 'Overview' | 'Issues' | 'Contributors' | 'Getting started';
type Filter = 'All' | 'Beginner' | 'Docs';

export function HeroWindow() {
  const [tab, setTab] = useState<Tab>('Issues');
  const [filter, setFilter] = useState<Filter>('All');
  const [open, setOpen] = useState<number | null>(42);
  const [assigned, setAssigned] = useState<Record<number, string>>(() => Object.fromEntries(ISSUES.filter((i) => i.who).map((i) => [i.n, i.who!])));
  const [starred, setStarred] = useState(false);
  const [joined, setJoined] = useState(false);
  const [steps, setSteps] = useState<boolean[]>([true, false, false, false]);
  const [activity, setActivity] = useState([
    { who: 'AO', what: 'opened a pull request', ref: '#44 dark mode toggle', when: '2m' },
    { who: 'TF', what: 'merged', ref: '#41 repo check cache', when: '18m' },
    { who: 'IB', what: 'picked up', ref: '#31 email digest', when: '1h' },
    { who: 'CN', what: 'commented on', ref: '#39 setup docs', when: '3h' },
  ]);

  const log = (what: string, ref: string) => setActivity((a) => [{ who: 'You', what, ref, when: 'now' }, ...a].slice(0, 4));
  const shown = ISSUES.filter((i) => filter === 'All' || (filter === 'Beginner' ? i.level === 'Beginner' : i.labels.includes('docs')));
  const pickUp = (i: Issue) => {
    setAssigned((a) => ({ ...a, [i.n]: 'You' }));
    log('picked up', `#${i.n} ${i.title.split(' ').slice(0, 3).join(' ').toLowerCase()}`);
  };
  const toggleJoin = () => {
    if (!joined) log('joined', 'the day 3 walkthrough');
    setJoined((j) => !j);
  };
  const toggleStep = (i: number) => setSteps((s) => s.map((v, j) => (j === i ? !v : v)));

  const chip = (active: boolean) =>
    `shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[11px] transition-colors ${active ? 'bg-ink text-contrast' : 'bg-muted text-sub-strong hover:text-ink'}`;

  return (
    <div
      role="region"
      aria-label="Interactive preview of a project page"
      className="h-full w-full bg-panel shadow-[0_40px_80px_-30px_rgb(0_0_0/0.45)]"
      style={{ padding: 'var(--frame-pad, 7px)', borderRadius: 'var(--frame-radius, 22px)' }}
    >
      <div className="flex h-full flex-col overflow-hidden bg-bg" style={{ borderRadius: 'max(0px, calc(var(--frame-radius, 22px) - 6px))' }}>
        {/* top bar: grows to the nav's height so the docked nav sits inside it */}
        <div className="flex shrink-0 items-center gap-1.5 border-b border-line bg-surface px-4" style={{ height: 'var(--chrome-h, 40px)' }} aria-hidden="true">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          {/* cover band */}
          <div className="relative border-b border-line">
            <div className="grid-paper absolute inset-0 [mask-image:linear-gradient(to_right,black,transparent_85%)]" />
            <div className="absolute -top-16 left-10 size-56 rounded-full bg-lime/25 blur-3xl" />
            <div className="relative mx-auto flex max-w-[1240px] flex-wrap items-end gap-5 px-5 pt-6 pb-5 sm:px-8 sm:pt-8">
              <img src="/koded-avatar.png" alt="" width={72} height={72} className="size-14 rounded-full bg-surface shadow-lg ring-4 ring-surface sm:size-[72px]" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[22px] font-semibold tracking-[-0.03em] text-ink sm:text-[26px]">kodedlabs</p>
                  <span className="rounded-full border border-line-strong px-2 py-0.5 font-mono text-[10.5px] text-sub-strong">Public</span>
                </div>
                <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="mt-0.5 block truncate font-mono text-[12px] text-sub hover:text-ink hover:underline">
                  {REPO}
                </a>
                <p className="mt-2 hidden max-w-[56ch] text-[13px] text-sub-strong sm:block">
                  The open-source circle behind OSS Circle: a project directory and review workflow that connects maintainers with new contributors.
                </p>
              </div>
              <div className="hidden flex-wrap gap-2 lg:flex">
                <button
                  type="button"
                  onClick={() => setStarred((s) => !s)}
                  aria-pressed={starred}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] transition-colors ${
                    starred ? 'border-warning/50 bg-warning/10 text-ink' : 'border-line bg-surface text-sub-strong hover:border-line-strong'
                  }`}
                >
                  {Icon.star(starred)}
                  <span className="font-medium text-ink tabular-nums">{starred ? '1,205' : '1,204'}</span>
                  {starred ? 'starred' : 'stars'}
                </button>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11.5px] text-sub-strong">
                  {Icon.fork}
                  <span className="font-medium text-ink">86</span> forks
                </span>
              </div>
            </div>
            <div className="relative mx-auto flex max-w-[1240px] gap-5 overflow-x-auto px-5 text-[12.5px] sm:px-8" role="tablist" aria-label="Project sections">
              {(['Overview', 'Issues', 'Contributors', 'Getting started'] as Tab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`shrink-0 border-b-2 pb-2.5 whitespace-nowrap transition-colors ${tab === t ? 'border-lime font-medium text-ink' : 'border-transparent text-sub hover:text-ink'}`}
                >
                  {t}
                  {t === 'Issues' && <span className="ml-1.5 rounded-full bg-muted px-1.5 font-mono text-[10.5px] text-sub-strong">{ISSUES.length}</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="mx-auto grid max-w-[1240px] gap-6 px-5 py-6 sm:px-8 md:grid-cols-[1.5fr_1fr]">
            {/* main column */}
            <div className="min-w-0" role="tabpanel" aria-label={tab}>
              {tab === 'Issues' && (
                <>
                  <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <p className="text-[13px] font-medium text-ink">Contribution opportunities</p>
                    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]" role="group" aria-label="Filter issues">
                      {(['All', 'Beginner', 'Docs'] as Filter[]).map((f) => (
                        <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={chip(filter === f)}>
                          {f}{' '}
                          {f === 'All' ? ISSUES.length : ISSUES.filter((i) => (f === 'Beginner' ? i.level === 'Beginner' : i.labels.includes('docs'))).length}
                        </button>
                      ))}
                    </div>
                  </div>
                  <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-surface">
                    {shown.map((i) => {
                      const isOpen = open === i.n;
                      const who = assigned[i.n];
                      return (
                        <li key={i.n} className={isOpen ? 'bg-lime/[0.07]' : ''}>
                          <button
                            type="button"
                            onClick={() => setOpen(isOpen ? null : i.n)}
                            aria-expanded={isOpen}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60"
                          >
                            {Icon.issue}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13px] font-medium text-ink">{i.title}</p>
                              <div className="mt-1 flex items-center gap-1.5">
                                <span className="font-mono text-[10.5px] text-sub">#{i.n}</span>
                                <span className="text-[10.5px] text-sub">{i.level}</span>
                                {i.labels.map((l) => (
                                  <span key={l} className={`hidden rounded-full px-1.5 font-mono text-[10px] leading-[16px] sm:inline ${LABEL[l].cls}`}>
                                    {LABEL[l].text}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <span className="hidden items-center gap-1 text-[11px] text-sub sm:inline-flex">
                              {Icon.comment}
                              {i.comments}
                            </span>
                            {who ? <Avatar id={who} size={who === 'You' ? 'h-6 w-9' : 'size-6'} /> : <span className="rounded-full border border-dashed border-line-strong px-2 py-0.5 text-[10.5px] text-sub">Open</span>}
                            {Icon.chevron(isOpen)}
                          </button>
                          {isOpen && (
                            <div className="px-4 pb-4 pl-[42px]">
                              <p className="text-[12.5px] text-sub-strong">{i.body}</p>
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                {i.skills.map((s) => (
                                  <span key={s} className="rounded-[5px] bg-muted px-1.5 font-mono text-[10.5px] leading-5 text-sub-strong">
                                    {s}
                                  </span>
                                ))}
                                <span className="ml-auto" />
                                {who === 'You' ? (
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3 py-1 text-[11.5px] font-medium text-on-accent">
                                    {Icon.check} Assigned to you
                                  </span>
                                ) : who ? (
                                  <span className="text-[11.5px] text-sub">Someone is already on this one</span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => pickUp(i)}
                                    className="btn-tex rounded-full bg-ink px-3 py-1 text-[11.5px] font-medium text-contrast transition-transform hover:-translate-y-px"
                                  >
                                    Pick up this issue
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <Languages />
                    <Checklist done={steps} toggle={toggleStep} />
                  </div>
                </>
              )}

              {tab === 'Overview' && (
                <div className="space-y-4">
                  <Card title="About">
                    <p className="text-[13px] text-sub-strong">
                      OSS Circle helps developers discover open-source projects that want contributors, and helps maintainers onboard them. Every
                      project is reviewed before it's listed, and contributions happen on GitHub.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {['React', 'TypeScript', 'Hono', 'SQLite', 'Tailwind'].map((t) => (
                        <span key={t} className="rounded-[5px] bg-muted px-1.5 font-mono text-[10.5px] leading-5 text-sub-strong">
                          {t}
                        </span>
                      ))}
                    </div>
                  </Card>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {[
                      ['14', 'open issues'],
                      ['6', 'for beginners'],
                      ['2 days', 'median review'],
                    ].map(([v, l]) => (
                      <div key={l} className="rounded-[14px] border border-line bg-surface p-4">
                        <p className="text-[22px] font-semibold tracking-[-0.03em] text-ink">{v}</p>
                        <p className="text-[11.5px] text-sub">{l}</p>
                      </div>
                    ))}
                  </div>
                  <Languages />
                </div>
              )}

              {tab === 'Contributors' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {PEOPLE.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 rounded-[14px] border border-line bg-surface p-3.5 transition-colors hover:border-line-strong">
                      <Avatar id={p.id} size="size-9" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-[12px] text-ink">@{p.handle}</p>
                        <p className="text-[11px] text-sub">{p.focus}</p>
                      </div>
                      <span className="font-mono text-[11px] text-sub-strong">{p.prs} PRs</span>
                    </div>
                  ))}
                </div>
              )}

              {tab === 'Getting started' && (
                <div className="space-y-4">
                  <Checklist done={steps} toggle={toggleStep} />
                  <Card title="Run it locally">
                    <pre className="overflow-x-auto rounded-[10px] bg-panel p-3 font-mono text-[11.5px] leading-relaxed text-white/85">
                      <span className="text-white/40">$ </span>git clone {REPO_URL}
                      {'\n'}
                      <span className="text-white/40">$ </span>cd oss-circle && npm install
                      {'\n'}
                      <span className="text-white/40">$ </span>npm run dev:demo
                    </pre>
                  </Card>
                </div>
              )}
            </div>

            {/* sidebar */}
            <div className="hidden min-w-0 flex-col gap-4 md:flex">
              <Card title="Sprint activity" aside={<span className="font-mono text-[10.5px] text-sub">last 7 days</span>}>
                <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
                  {Array.from({ length: ROWS * COLS }).map((_, i) => (
                    <span
                      key={i}
                      className="aspect-square rounded-[2px] transition-transform hover:scale-150 hover:ring-1 hover:ring-ink"
                      style={{ background: FILL[level(Math.floor(i / COLS), i % COLS)] }}
                    />
                  ))}
                </div>
                <div className="mt-3 flex justify-between font-mono text-[10.5px] text-sub">
                  <span>38 pull requests</span>
                  <span>12 merged today</span>
                </div>
              </Card>

              <div className="relative overflow-hidden rounded-[14px] bg-panel p-4 text-white ring-1 ring-line">
                <div className="absolute -right-6 -bottom-10 size-32 rounded-full bg-lime/20 blur-2xl" />
                <div className="relative flex items-center gap-2 font-mono text-[10.5px] text-lime">
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-lime opacity-60" />
                    <span className="relative inline-flex size-2 rounded-full bg-lime" />
                  </span>
                  Live now, day 3 of 7
                </div>
                <p className="relative mt-2 text-[14px] font-medium">Repository walkthrough with Koded</p>
                <div className="relative mt-3 flex items-center justify-between">
                  <div className="flex -space-x-1.5 [&>span]:ring-[#171717]">
                    {(joined ? ['You', 'AO', 'TF', 'IB'] : ['AO', 'TF', 'IB', 'CN']).map((c) => (
                      <Avatar key={c} id={c} size={c === 'You' ? 'h-6 w-8' : 'size-6'} />
                    ))}
                    <span className="grid h-6 place-items-center rounded-full bg-white/15 px-1.5 font-mono text-[9.5px] ring-2">+{joined ? 32 : 31}</span>
                  </div>
                  <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => !joined && toggleJoin()}
                    className={`btn-tex rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                      joined ? 'bg-lime text-[#171717]' : 'bg-[#fafaf8] text-[#171717] hover:bg-white'
                    }`}
                  >
                    {joined ? 'Joined' : 'Join session'}
                    <span className="sr-only"> (opens the community WhatsApp group)</span>
                  </a>
                </div>
              </div>

              <Card title="Recent activity">
                <ul className="space-y-3" aria-live="polite">
                  {activity.map((a, idx) => (
                    <li key={`${a.who}-${a.ref}-${idx}`} className={`flex items-center gap-2.5 text-[11.5px] ${a.when === 'now' ? 'card-in' : ''}`}>
                      <Avatar id={a.who} size={a.who === 'You' ? 'h-6 w-8' : 'size-6'} />
                      <span className="min-w-0 flex-1 truncate text-sub-strong">
                        <span className="font-medium text-ink">{a.who}</span> {a.what} <span className="font-mono text-[10.5px] text-ink">{a.ref}</span>
                      </span>
                      <span className={`font-mono text-[10px] ${a.when === 'now' ? 'text-success' : 'text-sub'}`}>{a.when}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card title="Contributors" aside={<span className="font-mono text-[10.5px] text-sub">24 people</span>}>
                <button type="button" onClick={() => setTab('Contributors')} className="flex -space-x-2" aria-label="See all contributors">
                  {PEOPLE.map((p) => (
                    <Avatar key={p.id} id={p.id} size="size-8" />
                  ))}
                  <span className="grid size-8 place-items-center rounded-full bg-muted font-mono text-[10px] text-sub-strong ring-2 ring-surface">+18</span>
                </button>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
