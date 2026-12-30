import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { matchingModules } from '../data/modules';
import { useDemo } from '../data/demo';
import { TrackSwitcher } from '../pages/LandingPage';

export default function PracticeMenu() {
  const { study } = useDemo();
  const [query, setQuery] = useState('');
  const groups = matchingModules(study.track, query);

  return <div className="practice-menu">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <TrackSwitcher />
      <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
        <Search size={17} /><input type="search" value={query} aria-label="Search modules" placeholder="Search modules"
          onChange={(event) => setQuery(event.target.value)} />
      </label>
    </div>
    <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {groups.map(({ id, name, Icon, items }) => <section key={id}>
        <h3 className="mb-2 flex items-center gap-2 font-bold text-theme-secondary"><Icon size={19} />{name}</h3>
        {items.map((item) => <Link key={item.id} to={`/practice/${id}/${item.id}`}>{item.name}</Link>)}
      </section>)}
    </div>
    {!groups.length && <p className="py-4">No modules found.</p>}
  </div>;
}
