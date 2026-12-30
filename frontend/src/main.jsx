import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import SiteLayout from './components/SiteLayout';
import { DemoContext, useDemoState } from './data/demo';
import LandingPage from './pages/LandingPage';
import { Practice, StudyPlan } from './pages/Study';
import ModulePractice from './pages/Modules';
import { Resources, Support } from './pages/Resources';
import './index.css';

const ApexPanel = lazy(() => import('../../ApexPanel/ApexPanel'));

function App() {
  const demo = useDemoState();
  return <DemoContext.Provider value={demo}>
    <div data-accent={demo.site.accent}>
      <Suspense fallback={<p role="status" className="p-8">Loading 9BandIELTS…</p>}>
        <Routes>
          <Route element={<SiteLayout />}>
            <Route index element={<LandingPage />} />
            <Route path="dashboard" element={<StudyPlan dashboard />} />
            <Route path="study-plan" element={<StudyPlan />} />
            <Route path="practice/:skill" element={<Practice />} />
            <Route path="practice/:skill/:moduleId" element={<ModulePractice />} />
            <Route path="resources" element={<Resources />} />
            <Route path="support" element={<Support />} />
          </Route>
          <Route path="apexpanel" element={<ApexPanel />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </div>
  </DemoContext.Provider>;
}

createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
