import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import SiteLayout from './components/SiteLayout';
import { DataContext, useSiteState } from './data/site';
import LandingPage from './pages/LandingPage';
import { Practice, StudyPlan } from './pages/Study';
import ModulePractice from './pages/Modules';
import { Resources, Support } from './pages/Resources';
import './index.css';

const ApexPanel = lazy(() => import('../../ApexPanel/ApexPanel'));

function App() {
  const data = useSiteState();
  if (!data.ready) return <p className="p-8" role="status">Loading 9BandIELTS…</p>;
  return <DataContext.Provider value={data}>
    <div data-accent={data.site.accent}>
      {data.error && <div role="alert" className="fixed inset-x-3 bottom-4 z-[100] mx-auto flex max-w-lg items-center justify-between gap-4 rounded-xl bg-slate-900 p-4 text-sm text-white shadow-lg">
        {data.error}<button className="font-bold" onClick={() => data.setError('')}>Dismiss</button>
      </div>}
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
  </DataContext.Provider>;
}

createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
