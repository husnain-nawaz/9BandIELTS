import { useSite, activeRecords, localPreview } from '../../frontend/src/data/site';
import ImportPreview from './ImportPreview';
import { PAGE_LINKS } from '../navigation';

export function Activity() {
  const { activity } = useSite();
  return <section className="admin-card">
    <h2 className="mb-3 text-base font-bold">Recent activity</h2>
    {!activity.length && <p>Changes made here will appear in this list.</p>}
    {activity.map(({ message, time }, index) => <div key={index}
      className="flex flex-wrap justify-between gap-2 border-t border-slate-100 py-3 text-sm dark:border-zinc-700">
      <p className="wrap-anywhere">{message}</p>
      <time className="text-xs text-slate-500 dark:text-slate-400">{new Date(time).toLocaleString()}</time>
    </div>)}
  </section>;
}

export default function Overview({ onSelectView }) {
  const { records } = useSite();
  const shortcuts = PAGE_LINKS.filter(({ view }) => ['questions', 'users', 'pages', 'blog', 'support', 'promotions'].includes(view));
  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {shortcuts.map(({ view, Icon, label }) => <button key={view} className="admin-card text-left hover:border-theme-primary"
        onClick={() => onSelectView(view)}>
        <Icon size={22} className="mb-4 text-theme-primary" />
        <span className="text-xs font-semibold">{label}</span>
        <strong className="mt-1 block text-2xl">{activeRecords(records, view).length}</strong>
      </button>)}
    </div>
    {!localPreview && <ImportPreview />}
    <Activity />
  </div>;
}

export function Recovery({ onSelectView }) {
  const { records } = useSite();
  const groups = PAGE_LINKS.filter(({ view }) => records[view]?.some((row) => row.deleted));
  return <section className="admin-card space-y-4">
    <p>Open a section’s recycle bin to restore archived records.</p>
    {!groups.length && <p>All recycle bins are empty.</p>}
    {groups.map(({ view, label }) => <button className="admin-button mr-2" key={view} onClick={() => onSelectView(view)}>
      {label} ({records[view].filter((row) => row.deleted).length})
    </button>)}
  </section>;
}
