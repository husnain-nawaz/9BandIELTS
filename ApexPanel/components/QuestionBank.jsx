import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { useSite, activeRecords } from '../../frontend/src/data/site';
import { moduleGroups, modulesFor } from '../../frontend/src/data/modules';
import { TrackSwitcher } from '../../frontend/src/pages/LandingPage';
import RecordsPanel from './RecordsPanel';

export default function QuestionBank() {
  const { records, study } = useSite();
  const [group, setGroup] = useState('listening');
  const [selection, setSelection] = useState('');
  const options = modulesFor(group, study.track);
  const current = options.find((item) => item.id === selection) || options[0];
  const questions = activeRecords(records, 'questions');
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <TrackSwitcher />
      <Link className="admin-button" to={`/practice/${group}/${current.id}`}>Student view <ExternalLink size={15} /></Link>
    </div>
    <div className="flex flex-wrap gap-2">
      {moduleGroups.map(({ id, Icon, name }) =>
        <button className="admin-button" key={id} aria-pressed={group === id} onClick={() => setGroup(id)}>
          <Icon size={16} />{name}
        </button>)}
    </div>
    <div className="flex flex-wrap gap-2">
      {options.map(({ id, name }) => <button key={id} className="admin-button" aria-pressed={current.id === id}
        onClick={() => setSelection(id)}>{name} ({questions.filter((row) => row.module === id).length})</button>)}
    </div>
    <RecordsPanel key={current.id} view="questions" moduleId={current.id} />
  </div>;
}
