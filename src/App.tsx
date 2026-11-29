import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout.tsx';
import { Spinner } from './components/ui.tsx';
import { Home } from './pages/Home.tsx';

const Explore = lazy(() => import('./pages/Explore.tsx'));
const Issues = lazy(() => import('./pages/Issues.tsx'));
const ProjectDetail = lazy(() => import('./pages/ProjectDetail.tsx'));
const Submit = lazy(() => import('./pages/Submit.tsx'));
const Opportunities = lazy(() => import('./pages/Opportunities.tsx'));
const About = lazy(() => import('./pages/About.tsx'));
const Sprint = lazy(() => import('./pages/Sprint.tsx'));
const Sprints = lazy(() => import('./pages/Sprints.tsx'));
const Privacy = lazy(() => import('./pages/Privacy.tsx'));
const NotFound = lazy(() => import('./pages/NotFound.tsx'));
const Admin = lazy(() => import('./pages/admin/Admin.tsx'));

export function App() {
  return (
    <Suspense fallback={<div className="container-page"><Spinner /></div>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="projects" element={<Explore />} />
          <Route path="projects/:slug" element={<ProjectDetail />} />
          <Route path="issues" element={<Issues />} />
          <Route path="submit" element={<Submit />} />
          <Route path="opportunities" element={<Opportunities />} />
          <Route path="about" element={<About />} />
          <Route path="sprints" element={<Sprints />} />
          <Route path="sprints/:slug" element={<Sprint />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="admin/*" element={<Admin />} />
      </Routes>
    </Suspense>
  );
}
