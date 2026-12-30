import { useState } from 'react';
import { Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useSite, activeRecords } from '../../frontend/src/data/site';
import { isForTrack, questionTrack } from '../../frontend/src/data/modules';
import { difficulties } from '../../shared/questionBank';
import { recordTypes } from '../recordTypes';
import AccountConfirmationDialog from './AccountConfirmationDialog';
import { TablePagination, TableViewport } from './PaginatedTable';
import RecycleBinToggle from './recycle-bin/RecycleBinToggle';
import PermanentDeleteButton from './recycle-bin/PermanentDeleteButton';
import RecordEditor from './RecordEditor';
import QuestionEditor from './QuestionEditor';

export default function RecordsPanel({ view, questionModule, track }) {
  const { records, saveRecord, deleteRecord, busy, status } = useSite();
  const [draft, setDraft] = useState(null);
  const [action, setAction] = useState(null);
  const [bin, setBin] = useState(false);
  const [search, setSearch] = useState('');
  const [publication, setPublication] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const schema = recordTypes[view];
  const rows = (records[view] || []).filter((row) => {
    if (questionModule && (row.module !== questionModule.id || !isForTrack(row, track) ||
        (!bin && publication && row.status !== publication) || (difficulty && (row.difficulty || 'Medium') !== difficulty))) return false;
    if (Boolean(row.deleted) !== bin) return false;
    const items = questionModule ? (row.items || []).map((item) => item.prompt) : [];
    return [row.name, row.status, row.email, row.body, row.material, row.reference, row.source, row.book, row.category, ...items]
      .join(' ').toLowerCase().includes(search.trim().toLowerCase());
  });
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, totalPages);
  const items = rows.slice((current - 1) * pageSize, current * pageSize);
  const roles = activeRecords(records, 'roles');

  async function updateBin() {
    const { row, type } = action;
    if (type === 'Delete permanently') {
      if (await deleteRecord(view, row)) setNotice(`${row.name} deleted.`);
    } else {
      const restore = type === 'Restore';
      if (await saveRecord(view, { ...row, deleted: !restore }, `${restore ? 'Restored' : 'Archived'} ${schema.item} · ${row.name}`)) {
        setNotice(`${row.name} ${restore ? 'restored' : 'moved to recycle bin'}.`);
      }
    }
    setAction(null);
  }

  if (draft && questionModule) return <QuestionEditor record={draft} module={questionModule} track={track}
    onSaved={(item) => { setNotice(`${item.name} ${item.status === 'Published' ? 'published' : 'saved as draft'}.`); setDraft(null); }}
    onClose={() => setDraft(null)} />;
  if (draft) return <RecordEditor view={view} record={draft} onClose={() => setDraft(null)} />;

  return <div className="space-y-4">
    {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-2 font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{notice}</p>}
    <div className="flex flex-wrap items-center gap-2">
      <input className="admin-field min-w-36 flex-1" aria-label={`Search ${schema.item}s`} type="search"
        placeholder={`Search ${schema.item}s`} value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
      {questionModule && <>
        {!bin && <select className="admin-field w-auto" aria-label="Publication status" value={publication}
          onChange={(event) => { setPublication(event.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {schema.statuses.map((option) => <option key={option}>{option}</option>)}
        </select>}
        <select className="admin-field w-auto" aria-label="Filter by difficulty" value={difficulty}
          onChange={(event) => { setDifficulty(event.target.value); setPage(1); }}>
          <option value="">All difficulties</option>
          {difficulties.map((option) => <option key={option}>{option}</option>)}
        </select>
      </>}
      <RecycleBinToggle active={bin} onClick={() => { setBin(!bin); setPage(1); setSearch(''); setDifficulty(''); setPublication(''); }} />
      {!bin && <button disabled={busy || (questionModule && !status.questions)} className="admin-primary"
        onClick={() => { setNotice(''); setDraft({}); }}>
        <Plus size={16} /> Add {schema.item}
      </button>}
    </div>
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      {items.length ? <TableViewport label={schema.item} fitContent>
        <table className="admin-table">
          <thead><tr><th>{schema.label}</th>{questionModule && <th>Difficulty</th>}
            <th>{view === 'roles' ? 'Access' : 'Status'}</th><th className="text-right">Actions</th></tr></thead>
          <tbody>{items.map((row) => <tr key={row.id}>
            <td className="font-semibold">{row.name}
              <small className="block text-slate-500 dark:text-slate-400">{row.email}
                {questionModule && [
                  questionTrack(row, questionModule) === 'Both' ? 'Both tracks' : questionTrack(row, questionModule),
                  row.items?.length ? `${row.items.length} ${row.items.length === 1 ? 'item' : 'items'}` : '',
                  row.mediaId ? 'Attachment' : '',
                ].filter(Boolean).join(' · ')}
                {view === 'users' && ` · ${roles.find((role) => role.id === row.role)?.name || 'Student'}`}
                {view === 'payments' && ` · PKR ${row.amount}`}
                {view === 'discounts' && `${row.percent}%`}
              </small>
            </td>
            {questionModule && <td>{row.difficulty || 'Medium'}</td>}
            <td>{questionModule ? <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${row.status === 'Published'
              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
              : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'}`}>{row.status}</span>
              : view === 'roles' ? `${row.permissions.length} permissions` : row.status}</td>
            <td><div className="flex justify-end gap-2">
              {bin ? <>
                <button className="admin-button" aria-label={`Restore ${row.name}`} onClick={() => setAction({ type: 'Restore', row })}><RotateCcw size={16} /></button>
                <PermanentDeleteButton label={row.name} onClick={() => setAction({ type: 'Delete permanently', row })} />
              </> : <>
                <button className="admin-button" aria-label={`Edit ${row.name}`} onClick={() => { setNotice(''); setDraft(row); }}><Pencil size={16} /></button>
                <button className="admin-button" aria-label={`Archive ${row.name}`} onClick={() => setAction({ type: 'Move to recycle bin', row })}><Trash2 size={16} /></button>
              </>}
            </div></td>
          </tr>)}</tbody>
        </table>
      </TableViewport> : <p className="p-10 text-center text-slate-500 dark:text-slate-400">
        {search || publication || difficulty ? 'No matches found.' : bin ? 'Recycle bin is empty.' : `No ${schema.item}s yet.`}
      </p>}
      <TablePagination label="Results" itemName={schema.item} page={current} pageSize={pageSize}
        data={{ total: rows.length, totalPages, items, page: current, pageSize }} onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
    </div>
    {action && <AccountConfirmationDialog title={`${action.type}?`} confirmLabel={action.type}
      description={action.row.name} danger={action.type !== 'Restore'} onCancel={() => setAction(null)} onConfirm={updateBin} />}
  </div>;
}
