import { useEffect, useId, useRef } from 'react';
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useApexPanelPins } from './ApexPanelPagePin';
import { MAIN_LINKS, PAGE_LINKS, PLUGIN_LINKS, SETTINGS_LINK } from '../navigation';
import QuestionBankNavigation from './QuestionBankNavigation';

const questionShortcuts = new Set(['overview', 'questions', 'file-manager']);

export default function ApexPanelSidebar({
  darkMode, activeView, collapsed, setCollapsed, drawerOpen, mobileTriggerRef, onCloseDrawer, onSelectView,
  questionTrack, activeQuestionModule, onQuestionTrackChange, onQuestionModuleSelect,
}) {
  const navId = useId();
  const drawerId = `${navId}-drawer`;
  const pins = useApexPanelPins();
  const closeDrawerButton = useRef(null);
  const availableLinks = new Map(PAGE_LINKS.map((link) => [link.view, link]));
  const pinnedLinks = pins.map((id) => availableLinks.get(id)).filter(Boolean);
  const pinnedIds = new Set(pins);
  const visibleMainLinks = MAIN_LINKS.filter(({ view }) => !pinnedIds.has(view));

  useEffect(() => {
    if (!drawerOpen) return;

    const drawer = closeDrawerButton.current?.closest('aside');
    const trigger = mobileTriggerRef.current;
    const focused = document.activeElement;
    const focusInDrawer = drawer?.contains(focused);
    const opener = focusInDrawer || focused === document.body ? null : focused;
    if (!focusInDrawer) closeDrawerButton.current?.focus({ preventScroll: true });
    const handleEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (CSS.supports('selector(select:open)') && drawer?.querySelector('select:open')) return;
      onCloseDrawer();
    };
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('keydown', handleEscape);
      const restoreFocus = opener instanceof HTMLElement && opener.isConnected ? opener : trigger;
      restoreFocus?.focus({ preventScroll: true });
    };
  }, [drawerOpen, mobileTriggerRef, onCloseDrawer]);

  const renderSectionLabel = (label, compact) => (
    <div className={compact ? `my-3 border-t ${darkMode ? 'border-zinc-800' : 'border-slate-200'}` : 'px-2 pt-3 pb-1'}>
      <p className={`${compact ? 'sr-only' : 'truncate'} text-[10px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-zinc-500' : 'text-slate-400'}`}>
        {label}
      </p>
    </div>
  );

  function renderLink({ view, label, Icon }, compact) {
    const active = activeView === view && (view !== 'questions' || compact || !activeQuestionModule);
    return <button key={view} type="button" aria-current={active ? 'page' : undefined} aria-label={label}
      title={compact ? label : undefined} onClick={() => { onSelectView(view); onCloseDrawer(); }}
      className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl text-left text-xs font-bold lg:min-h-9
        ${compact ? 'justify-center px-2' : 'px-3 py-1.5'} ${active
          ? 'bg-theme-primary/10 text-theme-secondary ring-1 ring-inset ring-theme-primary/25 dark:text-theme-dark-accent'
          : 'text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800/70'}`}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span className={compact ? 'sr-only' : 'truncate'}>{label}</span>
    </button>;
  }

  const renderNavigation = (compact, drawer) => (
    <div className={`flex min-h-0 min-w-0 flex-col ${
      drawer ? 'h-full' : 'sticky top-16 h-[calc(100dvh-4rem)]'
    }`}>
      <div
        className={`flex min-h-12 shrink-0 items-center gap-2 border-b px-3 ${
          compact ? 'justify-center' : 'justify-between'
        } ${
          darkMode ? 'border-zinc-800' : 'border-slate-200'
        }`}
      >
        <span
          className={`${compact ? 'sr-only' : 'truncate'} text-[11px] font-extrabold tracking-wider ${
            darkMode ? 'text-zinc-400' : 'text-slate-500'
          }`}
        >
          ApexPanel Navigation
        </span>
        {drawer ? (
          <button
            ref={closeDrawerButton}
            type="button"
            onClick={onCloseDrawer}
            aria-label="Close sidebar"
            className="p-1 rounded hover:bg-slate-200/50 cursor-pointer"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((previous) => !previous)}
            aria-expanded={!compact}
            aria-controls={navId}
            aria-label={`${compact ? 'Expand' : 'Collapse'} ApexPanel sidebar`}
            title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`grid size-8 shrink-0 cursor-pointer place-items-center rounded-md transition ${
              darkMode ? 'text-zinc-300 hover:bg-zinc-800' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {compact
              ? <PanelLeftOpen aria-hidden="true" className="size-4" />
              : <PanelLeftClose aria-hidden="true" className="size-4" />}
          </button>
        )}
      </div>

      <nav
        id={drawer ? drawerId : navId}
        aria-label="ApexPanel navigation"
        className={`apexpanel-navigation-enter relative min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] ${compact ? 'p-2' : 'p-3'}`}
      >
        {pinnedLinks.length > 0 && <>
          <div className="space-y-1.5" role="group" aria-label="Pinned navigation">
            {renderSectionLabel('Pinned', compact)}
            {pinnedLinks.map((link) => renderLink(link, compact))}
          </div>
          <div className="my-2 border-t border-theme-primary/15" />
        </>}
        {visibleMainLinks.filter(({ view }) => questionShortcuts.has(view)).map((link) => renderLink(link, compact))}
        {!compact && <QuestionBankNavigation track={questionTrack} activeModule={activeQuestionModule}
          onTrackChange={onQuestionTrackChange} onModuleSelect={(module) => { onQuestionModuleSelect(module); onCloseDrawer(); }} />}
        {renderSectionLabel('Manage', compact)}
        {visibleMainLinks.filter(({ view }) => !questionShortcuts.has(view)).map((link) => renderLink(link, compact))}
        {PLUGIN_LINKS.some(({ view }) => !pinnedIds.has(view)) && renderSectionLabel('Plugins', compact)}
        {PLUGIN_LINKS.filter(({ view }) => !pinnedIds.has(view)).map((link) => renderLink(link, compact))}
      </nav>
      {!pinnedIds.has(SETTINGS_LINK.view) && (
        <nav aria-label="ApexPanel settings" className={`shrink-0 border-t p-2 ${darkMode ? 'border-zinc-800' : 'border-slate-200'}`}>
          {renderLink(SETTINGS_LINK, compact)}
        </nav>
      )}
    </div>
  );

  return (
    <>
      <aside
        data-event-admin-sidebar
        className={`hidden shrink-0 overflow-clip border-r transition-[width] duration-200 ease-out motion-reduce:transition-none lg:flex lg:flex-col ${
          collapsed ? 'w-16' : 'w-72'
        } ${
          darkMode ? 'bg-[#0d0f12] border-zinc-800' : 'bg-white border-slate-200'
        }`}
      >
        {renderNavigation(collapsed, false)}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-x-0 top-0 z-50 flex h-dvh lg:hidden">
          <div className="apexpanel-drawer-backdrop-enter absolute inset-0 bg-black/50" onClick={onCloseDrawer} />
          <aside
            data-event-admin-sidebar
            className={`apexpanel-mobile-navigation-enter relative z-10 w-72 max-w-[85vw] h-full border-r shadow-2xl ${
              darkMode ? 'bg-[#0d0f12] border-zinc-800' : 'bg-white border-slate-200'
            }`}
          >
            {renderNavigation(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
