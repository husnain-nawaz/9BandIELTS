import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Pause, Play, RotateCcw } from 'lucide-react';
import { published, useSite } from '../data/site';
import { skills } from '../data/ielts';
import { PracticeSection, TrackSwitcher } from './LandingPage';
import { ModuleLinks } from './Modules';

function TargetBand() {
  const { study, updateStudy } = useSite();
  return <label className="target-band">Target band
    <select value={study.band} onChange={(event) => updateStudy({ band: event.target.value })}>
      {Array.from({ length: 17 }, (_, index) => (1 + index / 2).toFixed(1)).map((band) =>
        <option key={band}>{band}</option>)}
    </select>
  </label>;
}

export function StudyPlan({ dashboard = false }) {
  const { records, study } = useSite();
  const completed = skills.filter(({ id }) => study[study.track]?.[id]?.done).length;
  return <>
    <section className="wrap inner-page">
      <div className="section-header">
        <h1>{dashboard ? 'My dashboard' : 'My study plan'}</h1>
        <TrackSwitcher />
      </div>
      {dashboard && published(records, 'sidebar-banners').map((row) => <p className="announcement" key={row.id}>{row.name}</p>)}
      <div className="progress-banner">
        <div className="flex-1">
          <h3>{completed} of 4 sessions complete</h3>
          <progress value={completed} max="4" aria-label="Completed sessions" />
        </div>
        <TargetBand />
      </div>
      {dashboard ? <Link className="inline-link" to="/study-plan">Open study plan <ArrowRight size={17} /></Link> :
        <div className="panel-list">
          {skills.map(({ id, Icon, title, minutes, name }) =>
            <Link key={id} className={`study-row ${id}`} to={`/practice/${id}`}>
              <span className="skill-icon"><Icon /></span>
              <div className="flex-1"><small>{name} · {minutes} min</small><h3>{title}</h3></div>
              {study[study.track]?.[id]?.done ? <Check aria-label="Completed" /> : <ArrowRight size={20} />}
            </Link>)}
        </div>}
    </section>
    {dashboard && <PracticeSection showTrack={false} />}
  </>;
}

function Timer({ minutes }) {
  const [remaining, setRemaining] = useState(minutes * 60);
  const [end, setEnd] = useState(null);
  useEffect(() => {
    if (!end) return;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) setEnd(null);
    }, 250);
    return () => clearInterval(timer);
  }, [end]);

  return <div className="timer">
    <strong>{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</strong>
    <div className="flex gap-2">
      <button className="primary" disabled={!remaining} onClick={() => setEnd(end ? null : Date.now() + remaining * 1000)}>
        {end ? <Pause size={17} /> : <Play size={17} />}{end ? 'Pause' : remaining ? 'Start timer' : 'Time’s up'}
      </button>
      <button className="secondary" aria-label="Reset timer" onClick={() => { setEnd(null); setRemaining(minutes * 60); }}><RotateCcw size={18} /></button>
    </div>
  </div>;
}

export function Practice() {
  const { skill } = useParams();
  const { study, updateSession } = useSite();
  const selected = skills.find(({ id }) => id === skill);
  if (!selected) return <Navigate replace to="/#practice" />;
  const session = study[study.track]?.[skill] || {};
  const steps = study.track === 'General Training' && selected.general ? selected.general : selected.steps;
  return <section className="wrap inner-page">
    <Link className="inline-link" to="/study-plan"><ArrowLeft size={18} /> Study plan</Link>
    <div className="section-header mt-6">
      <h1>{selected.name} practice</h1>
      <TrackSwitcher />
    </div>
    <ModuleLinks skill={skill} />
    <div className="practice-layout">
      <div className="work-card">
        <h2>{selected.title}</h2>
        <ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
        <label>My notes
          <textarea className="field" maxLength={5000} rows="5" value={session.notes || ''}
            placeholder="Write down what you want to work on next."
            onChange={(event) => updateSession(skill, { notes: event.target.value })} />
        </label>
        <button className="primary" aria-pressed={Boolean(session.done)}
          onClick={() => updateSession(skill, { done: !session.done })}>
          <Check size={18} />{session.done ? 'Completed · Undo' : 'Mark complete'}
        </button>
      </div>
      <Timer key={skill + study.track} minutes={selected.minutes} />
    </div>
  </section>;
}
