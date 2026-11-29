import { IconButton, CursorIcon, SearchIcon } from '../components/IconButton.tsx';
import { HeroPill, PageHero } from '../components/PageHero.tsx';
import { usePageMeta } from '../lib/api.ts';

export default function NotFound() {
  usePageMeta('Page not found — OSS Circle');
  return (
    <PageHero
      eyebrow={<HeroPill>404</HeroPill>}
      title="This page isn't here."
      intro="The link may be out of date, or the project may no longer be listed. Try the directory instead."
      actions={
        <>
          <IconButton to="/projects" icon={<SearchIcon />}>
            Explore Projects
          </IconButton>
          <IconButton to="/" icon={<CursorIcon />}>
            Go to the home page
          </IconButton>
        </>
      }
    />
  );
}
