import { useId, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { findModule, isForTrack, moduleGroups, modulesFor } from '../../frontend/src/data/modules';
import { tracks } from '../../frontend/src/data/ielts';
import { activeRecords, useSite } from '../../frontend/src/data/site';

const bankGroups = ['speaking', 'writing', 'reading', 'listening', 'tools'].map((id) =>
  moduleGroups.find((group) => group.id === id));

export default function QuestionBankNavigation({ track, activeModule, onTrackChange, onModuleSelect }) {
  const { records, status } = useSite();
  const id = useId();
  const activeGroup = findModule(activeModule)?.group;
  const [expanded, setExpanded] = useState({ speaking: { open: true }, writing: { open: true } });

  const counts = new Map();
  for (const question of activeRecords(records, 'questions')) {
    if (isForTrack(question, track)) counts.set(question.module, (counts.get(question.module) || 0) + 1);
  }

  return <section aria-labelledby={`${id}-title`} className="mt-4 space-y-2 border-t border-slate-200 pt-4 dark:border-zinc-800">
    <h2 id={`${id}-title`} className="px-2 text-[11px] font-extrabold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
      Practice Question Bank
    </h2>
    <div className="relative">
      <select aria-label="IELTS question bank track" value={track} onChange={(event) => onTrackChange(event.target.value)}
        className="min-h-11 w-full appearance-none rounded-xl border border-theme-primary/50 bg-white px-3.5 py-2 pr-9 text-sm font-extrabold text-slate-900 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-theme-primary focus-visible:ring-offset-2 dark:bg-zinc-900 dark:text-zinc-100">
        {tracks.map((item) => <option key={item} value={item}>IELTS {item}</option>)}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-theme-secondary dark:text-theme-dark-accent" aria-hidden="true" />
    </div>

    {bankGroups.map(({ id: group, name, Icon }) => {
      const selection = expanded[group];
      const open = (group === activeGroup && selection?.module !== activeModule) || Boolean(selection?.open);
      const groupId = `${id}-${group}`;
      const Arrow = open ? ChevronDown : ChevronRight;
      return <div key={group}>
        <button type="button" aria-expanded={open} aria-controls={groupId}
          onClick={() => setExpanded((current) => ({ ...current, [group]: { open: !open, module: activeModule } }))}
          className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-left text-sm font-extrabold text-slate-700 outline-offset-[-2px] hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-theme-primary dark:text-zinc-200 dark:hover:bg-zinc-800">
          <Icon size={17} className="shrink-0 text-theme-secondary dark:text-theme-dark-accent" aria-hidden="true" />
          <span className="min-w-0 flex-1">{name}</span>
          <Arrow size={15} className="shrink-0 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
        </button>
        <ul id={groupId} hidden={!open} className="ml-5 space-y-0.5 border-l border-slate-200 pl-2.5 dark:border-zinc-800">
          {modulesFor(group, track).map(({ id: module, name: label }) => {
            const active = module === activeModule;
            const count = counts.get(module) || 0;
            return <li key={module}>
              <button type="button" aria-current={active ? 'page' : undefined} onClick={() => onModuleSelect(module)}
                className={`flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] leading-snug font-semibold outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-theme-primary ${active
                  ? 'bg-theme-primary/10 text-theme-secondary ring-1 ring-inset ring-theme-primary/25 dark:text-theme-dark-accent'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800'}`}>
                <span className="min-w-0 flex-1">{label}</span>
                {status.questions && <span aria-label={`${count} ${count === 1 ? 'question' : 'questions'}`}
                  className="min-w-6 shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-center text-[11px] tabular-nums text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {count}
                </span>}
              </button>
            </li>;
          })}
        </ul>
      </div>;
    })}
  </section>;
}
