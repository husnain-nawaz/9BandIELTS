import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Globe, GraduationCap, LogOut, Menu, Moon, Sun } from 'lucide-react';
import { Brand } from '../frontend/src/components/SiteLayout';
import { tracks } from '../frontend/src/data/ielts';
import { findModule, modulesFor } from '../frontend/src/data/modules';
import { localPreview, request, useSite } from '../frontend/src/data/site';
import AdminAccess from './components/AdminAccess';
import { PAGE_LINKS } from './navigation';
import { recordTypes } from './recordTypes';
import { ApexPanelPageHeading, ApexPanelPagePins } from './components/ApexPanelPagePin';
import ApexPanelSidebar from './components/ApexPanelSidebar';
import DashboardToolbarAction from './components/DashboardToolbarAction';
import Overview, { Activity, Recovery } from './components/Overview';
import RecordsPanel from './components/RecordsPanel';
import QuestionBank from './components/QuestionBank';
import SiteSettings from './components/SiteSettings';
import FileManager from './components/FileManager';
import './apexPanel.css';

const PuckEditorPanel = lazy(() => import('./plugins/puck/PuckEditorPanel'));
const bankTrackKey = '9bandielts:apex-question-track';

function storedBankTrack() {
  try {
    const saved = localStorage.getItem(bankTrackKey);
    if (tracks.includes(saved)) return saved;
  } catch {
    // The active track can still live in the current session.
  }
  return tracks[0];
}

function persistBankTrack(track) {
  try {
    localStorage.setItem(bankTrackKey, track);
  } catch {
    // The URL and in-memory selection remain usable.
  }
}

function moduleOnTrack(module, track) {
  if (!module) return null;
  if (module.tracks.includes(track)) return module;
  return findModule(modulesFor(module.group, track)[0].id);
}

function Workspace({ view, onSelectView, bankTrack, bankModule, onSelectBank, onBankTrackChange }) {
  if (view === 'overview') return <Overview onSelectView={onSelectView} />;
  if (view === 'questions') return <QuestionBank track={bankTrack} current={bankModule}
    onNavigate={onSelectBank} onTrackChange={onBankTrackChange} />;
  if (view === 'file-manager') return <FileManager />;
  if (view === 'puck-editor') return <PuckEditorPanel onSelectView={onSelectView} />;
  if (view === 'recovery') return <Recovery onSelectView={onSelectView} />;
  if (recordTypes[view]) return <RecordsPanel view={view} />;
  return <SiteSettings view={view} />;
}

export default function ApexPanel() {
  const { admin } = useSite();
  return admin ? <WorkspaceLayout /> : <AdminAccess />;
}

function WorkspaceLayout() {
  const [params, setParams] = useSearchParams();
  const current = PAGE_LINKS.find(({ view }) => view === params.get('view')) || PAGE_LINKS[0];
  const [rememberedTrack, setRememberedTrack] = useState(storedBankTrack);
  const requestedModule = current.view === 'questions' ? findModule(params.get('module')) : null;
  const requestedTrack = current.view === 'questions' ? params.get('track') : null;
  const bankTrack = tracks.includes(requestedTrack) ? requestedTrack
    : requestedModule && !requestedModule.tracks.includes(rememberedTrack) ? requestedModule.tracks[0] : rememberedTrack;
  const bankModule = moduleOnTrack(requestedModule, bankTrack);
  const { preferences: { collapsed, darkMode }, updatePreferences, status, account, setError } = useSite();
  const setCollapsed = (change) => updatePreferences({ collapsed: change(collapsed) });
  async function logout() {
    try {
      await request('logout', 'POST');
      window.location.reload();
    } catch (error) {
      setError(error.message);
    }
  }
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const mobileTriggerRef = useRef(null);
  const activity = useRef(null);
  function rememberTrack(track) {
    setRememberedTrack(track);
    persistBankTrack(track);
  }

  useEffect(() => {
    document.title = `${current.label} | 9BandIELTS ApexPanel`;
    window.scrollTo(0, 0);
  }, [current, bankModule?.id]);

  useEffect(() => {
    if (current.view === 'questions') persistBankTrack(bankTrack);
  }, [bankTrack, current.view]);

  function selectBank(track, module) {
    rememberTrack(track);
    setParams({ view: 'questions', track, ...(module ? { module } : {}) });
  }

  function changeBankTrack(track) {
    if (current.view === 'questions') selectBank(track, moduleOnTrack(bankModule, track)?.id);
    else rememberTrack(track);
  }

  function selectView(view) {
    if (view === 'questions') selectBank(bankTrack);
    else {
      if (current.view === 'questions') rememberTrack(bankTrack);
      setParams(view === 'overview' ? {} : { view });
    }
  }

  return <ApexPanelPagePins activePage={{ id: current.view, label: current.label }}>
    <div className={darkMode ? 'dark' : ''}>
      <div className="apex min-h-dvh bg-slate-50 text-sm text-slate-900 dark:bg-zinc-950 dark:text-slate-100">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 lg:px-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <button ref={mobileTriggerRef} className="grid size-10 place-items-center lg:hidden"
              aria-label="Open ApexPanel sidebar" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}><Menu size={21} /></button>
            <Brand /><span className="ml-2 hidden font-bold sm:inline">ApexPanel</span>
          </div>
          <div className="flex gap-1.5">
            <DashboardToolbarAction label="Website" to="/"><Globe size={17} /></DashboardToolbarAction>
            <DashboardToolbarAction label="Student dashboard" to="/dashboard"><GraduationCap size={17} /></DashboardToolbarAction>
            <DashboardToolbarAction label="Activity" onClick={() => activity.current.showModal()}><Bell size={17} /></DashboardToolbarAction>
            <DashboardToolbarAction label={darkMode ? 'Light mode' : 'Dark mode'} onClick={() => updatePreferences({ darkMode: !darkMode })}>
              {darkMode ? <Sun size={17} /> : <Moon size={17} />}
            </DashboardToolbarAction>
            <DashboardToolbarAction label="Sign out" onClick={logout}><LogOut size={17} /></DashboardToolbarAction>
          </div>
        </header>
        <div className="flex min-h-[calc(100dvh-4rem)]">
          <ApexPanelSidebar darkMode={darkMode} activeView={current.view} collapsed={collapsed} setCollapsed={setCollapsed}
            drawerOpen={drawerOpen} mobileTriggerRef={mobileTriggerRef} onCloseDrawer={closeDrawer} onSelectView={selectView}
            questionTrack={bankTrack} activeQuestionModule={bankModule?.id} onQuestionTrackChange={changeBankTrack}
            onQuestionModuleSelect={(module) => selectBank(bankTrack, module)} />
          <main className="mx-auto min-w-0 max-w-7xl flex-1 space-y-5 p-4 sm:p-7">
            <div>
              <ApexPanelPageHeading className="text-2xl font-extrabold tracking-tight">{current.label}</ApexPanelPageHeading>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">9BandIELTS ApexPanel · Superadmin · {account.email}</p>
              {!localPreview && !status.all && <p role="alert" className="mt-2 text-rose-600">Website database unavailable. Check the _all connection.</p>}
              {!localPreview && !status.questions && <p role="alert" className="mt-2 text-rose-600">Question bank unavailable. Check the _QB connection.</p>}
              {!localPreview && !status.storage && <p role="alert" className="mt-2 text-rose-600">Media storage unavailable.</p>}
            </div>
            <Suspense fallback={<p role="status">Loading editor…</p>}>
              <Workspace key={current.view} view={current.view} onSelectView={selectView}
                bankTrack={bankTrack} bankModule={bankModule} onSelectBank={selectBank} onBankTrackChange={changeBankTrack} />
            </Suspense>
          </main>
        </div>
        <dialog className="m-auto max-h-[80dvh] w-[92%] max-w-lg rounded-2xl bg-white p-4 text-inherit backdrop:bg-black/50 dark:bg-zinc-900"
          aria-label="Recent activity" ref={activity}>
          <Activity />
          <button className="admin-button mt-3" onClick={() => activity.current.close()}>Close</button>
        </dialog>
      </div>
    </div>
  </ApexPanelPagePins>;
}
