import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { moduleGroups, modulesFor } from '../data/modules';
import { localPreview, published, request, useSite } from '../data/site';
import { TrackSwitcher } from './LandingPage';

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
  const { study, records, files } = useSite();
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (localPreview) return;
    let active = true;
    request(`questions/${encodeURIComponent(moduleId)}`)
      .then((items) => { if (active) setResult({ moduleId, items }); })
      .catch((error) => { if (active) setResult({ moduleId, error: error.message }); });
    return () => { active = false; };
  }, [moduleId]);
  const group = moduleGroups.find(({ id }) => id === skill);
  if (!group) return <Navigate to="/#practice" replace />;
  const modules = modulesFor(skill, study.track);
  const selected = modules.find((item) => item.id === moduleId);
  if (!selected) return <Navigate replace to={`/practice/${skill}/${modules[0].id}`} />;
  const questions = localPreview ? published(records, 'questions').filter((item) => item.module === moduleId)
    : result?.moduleId === moduleId ? result.items : null;

  return <section className="wrap inner-page">
    <Link className="inline-link" to={skill === 'tools' ? '/resources' : `/practice/${skill}`}>
      <ArrowLeft size={17} />{group.name}
    </Link>
    <div className="section-header mt-5">
      <h1>{selected.name}</h1>
      <TrackSwitcher />
    </div>
    <div className="panel-list">
      {!questions && <p role="status">{result?.moduleId === moduleId && result.error || 'Loading practice items…'}</p>}
      {questions?.map((item) => <article className="work-card" key={item.id}>
        <h2>{item.name}</h2>
        <p className="whitespace-pre-wrap">{item.body}</p>
        {item.mediaId && <Attachment item={item} file={files.find((file) => file.id === item.mediaId)} />}
        <label>Your response<textarea className="field" rows="5" /></label>
        {item.answer && <details><summary className="cursor-pointer font-semibold">Show sample answer</summary>
          <p className="whitespace-pre-wrap">{item.answer}</p></details>}
      </article>)}
      {questions?.length === 0 && <div className="work-card">
        <h2>No practice items yet</h2>
        <p>New material for this module will appear here when published.</p>
        <Link className="inline-link" to="/study-plan">Open study plan <ArrowRight size={17} /></Link>
      </div>}
    </div>
  </section>;
}

function Attachment({ item, file }) {
  const url = file?.url || `/api/media/${item.mediaId}`;
  const type = item.mediaType || file?.mime || '';
  const name = item.mediaName || file?.name || 'Download attachment';
  if (type.startsWith('audio/')) return <audio className="my-4 w-full" controls preload="metadata" src={url} />;
  if (type.startsWith('video/')) return <video className="my-4 max-h-96" controls preload="metadata" src={url} />;
  if (type.startsWith('image/')) return <img className="my-4 max-h-96" src={url} alt={name} />;
  return <a className="inline-link my-4" href={url} download={name}>{name}</a>;
}
