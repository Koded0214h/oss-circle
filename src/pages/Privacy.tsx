import { PageHero } from '../components/PageHero.tsx';
import { usePageMeta } from '../lib/api.ts';

const SECTIONS: [string, string[]][] = [
  [
    'What we collect',
    [
      'When you submit a project we store the project details you provide, your name, GitHub username, email address and your answers about your role and availability.',
      'Browsing the site requires no account. We keep standard server logs (request route, status and timing) for reliability. Logs exclude form contents and email addresses.',
    ],
  ],
  [
    'How we use it',
    [
      'Your email address is used only to communicate with you about your submission: confirming receipt, asking for more information, and telling you the outcome.',
      'If your project is approved, the project information and your public GitHub username are displayed on its project page. Your email address is never published.',
    ],
  ],
  ['Sharing', ['We do not sell or share submission data. Email is delivered through a transactional email provider that processes it on our behalf.']],
  [
    'Retention and your choices',
    ['You can ask us to update or remove your submission or listing at any time using the contact details in the footer. Rejected submissions are deleted on request.'],
  ],
];

export default function Privacy() {
  usePageMeta('Privacy policy — OSS Circle');
  return (
    <>
      <PageHero size="md" title="Privacy policy." intro="We store only what we need to review and publish projects." />
      <div className="container-page pb-10">
        <div className="mx-auto grid max-w-[880px] gap-4">
          {SECTIONS.map(([title, paras], i) => (
            <section key={title} className="grid gap-4 rounded-[22px] border border-line bg-surface p-6 sm:grid-cols-[56px_1fr] sm:p-8">
              <span className="font-mono text-[13px] text-sub">0{i + 1}</span>
              <div>
                <h2 className="text-[20px] font-medium tracking-[-0.02em]">{title}</h2>
                {paras.map((p) => (
                  <p key={p} className="mt-3 text-[15.5px] text-sub-strong">
                    {p}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
