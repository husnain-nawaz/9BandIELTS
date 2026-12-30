import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, ExternalLink, FolderOpen, Upload } from 'lucide-react';
import { useSite, activeRecords } from '../../frontend/src/data/site';
import { findModule, isForTrack, moduleGroups, modulesFor } from '../../frontend/src/data/modules';
import { tracks } from '../../frontend/src/data/ielts';
import RecordsPanel from './RecordsPanel';

export default function QuestionBank() {
  const { records, status } = useSite();
  const [params, setParams] = useSearchParams();
  const requestedTrack = params.get('track');
  const track = tracks.includes(requestedTrack) ? requestedTrack : 'Academic';
  const selected = findModule(params.get('module'));
  const current = selected?.tracks.includes(track) ? selected : null;
  const questions = activeRecords(records, 'questions').filter((question) => isForTrack(question, track));
  const counts = {};
  for (const question of questions) counts[question.module] = (counts[question.module] || 0) + 1;

  function navigate(nextTrack, module) {
    setParams({ view: 'questions', track: nextTrack, ...(module ? { module } : {}) });
  }

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-label="Question bank track" className="track-switch">
        {tracks.map((option) => <button key={option} type="button" aria-pressed={track === option}
          onClick={() => navigate(option, current?.tracks.includes(option) ? current.id : null)}>{option}</button>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link className="admin-button" to={`/apexpanel?${new URLSearchParams({ view: 'file-manager', ...(current ? { module: current.id, track } : {}) })}`}>
          <FolderOpen size={16} /> Question storage
        </Link>
        <Link className="admin-button" to={`/apexpanel?${new URLSearchParams({
          view: 'file-manager', import: '1', ...(current ? { module: current.id, track } : {}),
        })}`}>
          <Upload size={16} /> Import questions
        </Link>
        {current && <Link className="admin-button" target="_blank" rel="noopener noreferrer"
          to={`/practice/${current.group}/${current.id}?${new URLSearchParams({ track })}`}>
          Student view <ExternalLink size={15} />
        </Link>}
      </div>
    </div>

    {current ? <section className="space-y-4" aria-labelledby="question-module-title">
      <button type="button" className="admin-button" onClick={() => navigate(track)}>
        <ArrowLeft size={16} /> All modules
      </button>
      <header className="space-y-1">
        <p className="text-sm font-semibold text-theme-primary">{current.skill}</p>
        <h2 id="question-module-title" className="text-xl font-extrabold">{current.name}</h2>
      </header>
      <RecordsPanel key={`${current.id}/${track}`} view="questions" questionModule={current} track={track} />
    </section> : <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {moduleGroups.map(({ id, Icon, name }) => <section key={id} aria-label={name}
        className={`admin-card self-stretch space-y-3 !p-4 ${id === 'tools' ? 'sm:col-span-2' : ''}`}>
        <h2 className="flex items-center gap-2.5 font-extrabold">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-theme-accent-soft text-theme-primary">
            <Icon size={19} aria-hidden="true" />
          </span>
          {name}
        </h2>
        <div className={`grid gap-1 ${id === 'tools' ? 'sm:grid-cols-2' : ''}`}>
          {modulesFor(id, track).map(({ id: module, name: label }) => <button type="button" key={module}
            onClick={() => navigate(track, module)}
            className="group flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left font-semibold hover:bg-theme-accent-soft hover:text-theme-primary dark:hover:bg-zinc-800">
            <span className="min-w-0 flex-1">{label}</span>
            {status.questions && <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-zinc-400"
              aria-label={`${counts[module] || 0} questions`}>{counts[module] || 0}</span>}
            <ChevronRight className="shrink-0 text-slate-400 group-hover:text-theme-primary" aria-hidden="true" size={15} />
          </button>)}
        </div>
      </section>)}
    </div>}
  </div>;
}
