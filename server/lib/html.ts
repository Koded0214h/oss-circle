import { config } from '../config.ts';

export interface PageMeta {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: 'website' | 'article';
  noindex?: boolean;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const abs = (p: string) => (/^https?:\/\//.test(p) ? p : `${config.publicUrl}${p.startsWith('/') ? '' : '/'}${p}`);

export const DEFAULT_DESCRIPTION =
  'Discover open-source projects looking for contributors, connect with maintainers and start working on software that matters.';

export function renderMeta(meta: PageMeta): string {
  const title = esc(meta.title);
  const desc = esc(meta.description.slice(0, 300));
  const url = esc(abs(meta.path));
  const image = esc(abs(meta.image || '/og.png'));
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${desc}" />`,
    `<link rel="canonical" href="${url}" />`,
    meta.noindex ? `<meta name="robots" content="noindex, nofollow" />` : '',
    `<meta property="og:type" content="${meta.type ?? 'website'}" />`,
    `<meta property="og:site_name" content="OSS Circle" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${desc}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${desc}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ]
    .filter(Boolean)
    .join('\n    ');
}

export function injectMeta(template: string, meta: PageMeta): string {
  return template.replace(/<!--meta:start-->[\s\S]*<!--meta:end-->/, renderMeta(meta));
}

export const STATIC_META: Record<string, Omit<PageMeta, 'path'>> = {
  '/': { title: 'OSS Circle — Find your next open-source contribution', description: DEFAULT_DESCRIPTION },
  '/projects': {
    title: 'Explore open-source projects — OSS Circle',
    description: 'Discover projects, explore technologies and find somewhere to make your next contribution.',
  },
  '/submit': {
    title: 'Submit a project — OSS Circle',
    description: 'Have an open-source project looking for contributors? Submit it for review and connect with developers.',
  },
  '/opportunities': {
    title: 'Open-source opportunities — OSS Circle',
    description: 'Mentorships, paid programmes, grants, fellowships and contribution initiatives in open source.',
  },
  '/about': {
    title: 'About — OSS Circle',
    description: 'OSS Circle connects open-source projects with developers who want to contribute to them.',
  },
  '/issues': {
    title: 'Good first issues — OSS Circle',
    description: 'Fresh beginner-friendly issues from hundreds of active open-source projects, updated every few hours.',
  },
  '/sprints': {
    title: 'Sprints and events — OSS Circle',
    description: 'Community contribution sprints, project showcases and maintainer sessions.',
  },
  '/privacy': { title: 'Privacy policy — OSS Circle', description: 'How OSS Circle handles information submitted to the platform.' },
};
