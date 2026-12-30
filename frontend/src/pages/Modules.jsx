import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { findModule, isForTrack, moduleGroups, modulesFor } from '../data/modules';
import { localPreview, published, request, useSite } from '../data/site';
import { TrackSwitcher } from './LandingPage';
import PracticeQuestion from '../components/PracticeQuestion';

export function ModuleLinks({ skill }) {
  const { study } = useSite();
  return <div className="mb-7 flex flex-wrap gap-2">
    {modulesFor(skill, study.track).map((item) =>
      <Link key={item.id} className="secondary" to={`/practice/${skill}/${item.id}`}>
        {item.name} <ArrowRight size={16} />
      </Link>)}
  </div>;
}

export default function ModulePractice() {
  const { skill, moduleId } = useParams();
  const { study, updateStudy, records, files } = useSite();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [result, setResult] = useState(null);
  const selected = findModule(moduleId);
  const requestedTrack = params.get('track') || study.track;
  const track = selected?.tracks.includes(requestedTrack) ? requestedTrack : selected?.tracks[0];
  const group = moduleGroups.find(({ id }) => id === skill);
  const valid = selected?.group === skill;
  useEffect(() => {
    if (localPreview || !valid) return;
    let active = true;
    request(`questions/${encodeURIComponent(moduleId)}?${new URLSearchParams({ track })}`)
      .then((items) => { if (active) setResult({ moduleId, track, items }); })
      .catch((error) => { if (active) setResult({ moduleId, track, error: error.message }); });
    return () => { active = false; };
  }, [moduleId, track, valid]);
  if (!group) return <Navigate to="/#practice" replace />;
  if (!valid) return <Navigate replace to={`/practice/${skill}/${modulesFor(skill, study.track)[0].id}`} />;
  const currentResult = result?.moduleId === moduleId && result.track === track ? result : null;
  const questions = localPreview
    ? published(records, 'questions').filter((item) => item.module === moduleId && isForTrack(item, track))
    : currentResult?.items;

  function changeTrack(nextTrack) {
    updateStudy({ track: nextTrack });
    const next = selected.tracks.includes(nextTrack) ? moduleId : modulesFor(skill, nextTrack)[0].id;
    navigate(`/practice/${skill}/${next}?${new URLSearchParams({ track: nextTrack })}`);
  }

  return <section className="wrap inner-page">
    <Link className="inline-link" to={skill === 'tools' ? '/resources' : `/practice/${skill}`}>
      <ArrowLeft size={17} />{group.name}
    </Link>
    <div className="section-header mt-5">
      <h1>{selected.name}</h1>
      <TrackSwitcher track={track} onChange={changeTrack} />
    </div>
    <div className="panel-list">
      {!questions && <p role="status">{currentResult?.error || 'Loading practice items…'}</p>}
      {questions?.map((item) => <PracticeQuestion key={`${item.id}/${item.revision || 0}`} item={item} skill={skill}
        file={files.find((file) => file.id === item.mediaId)} />)}
      {questions?.length === 0 && <div className="work-card">
        <h2>No practice items yet</h2>
        <p>New material for this module will appear here when published.</p>
        <Link className="inline-link" to="/study-plan">Open study plan <ArrowRight size={17} /></Link>
      </div>}
    </div>
  </section>;
}
