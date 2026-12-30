import { useState } from 'react';
import { Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useDemo, activeRecords } from '../../frontend/src/data/demo';
import { recordTypes } from '../recordTypes';
import AccountConfirmationDialog from './AccountConfirmationDialog';
import { TablePagination, TableViewport } from './PaginatedTable';
import RecycleBinToggle from './recycle-bin/RecycleBinToggle';
import PermanentDeleteButton from './recycle-bin/PermanentDeleteButton';
import RecordEditor from './RecordEditor';

export default function RecordsPanel({ view, moduleId }) {
  const { records, saveRecord, setRecords, log } = useDemo();
  const [draft, setDraft] = useState(null);
  const [action, setAction] = useState(null);
  const [bin, setBin] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const schema = recordTypes[view];
  const rows = (records[view] || []).filter((row) => {
    if (moduleId && row.module !== moduleId) return false;
    if (Boolean(row.deleted) !== bin) return false;
    return [row.name, row.status, row.email, row.body].join(' ').toLowerCase().includes(search.trim().toLowerCase());
  });
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, totalPages);
  const items = rows.slice((current - 1) * pageSize, current * pageSize);
  const roles = activeRecords(records, 'roles');

  function updateBin() {
    const { row, type } = action;
    if (type === 'Delete permanently') {
      setRecords((previous) => ({ ...previous, [view]: previous[view].filter((entry) => entry.id !== row.id) }));
      log(`Deleted ${schema.item} · ${row.name}`);
    } else {
      const restore = type === 'Restore';
      saveRecord(view, { ...row, deleted: !restore }, `${restore ? 'Restored' : 'Archived'} ${schema.item} · ${row.name}`);
    }
    setAction(null);
  }

  if (draft) return <RecordEditor view={view} record={draft} onClose={() => setDraft(null)} />;

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <input className="admin-field min-w-36 flex-1" aria-label={`Search ${schema.item}s`} type="search"
        placeholder={`Search ${schema.item}s`} value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
      <RecycleBinToggle active={bin} onClick={() => { setBin(!bin); setPage(1); setSearch(''); }} />
      {!bin && <button className="admin-primary" onClick={() => setDraft(moduleId ? { module: moduleId } : {})}>
        <Plus size={16} /> Add {schema.item}
      </button>}
    </div>
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      {items.length ? <TableViewport label={schema.item} fitContent>
        <table className="admin-table">
          <thead><tr><th>{schema.label}</th><th>{view === 'roles' ? 'Access' : 'Status'}</th><th className="text-right">Actions</th></tr></thead>
          <tbody>{items.map((row) => <tr key={row.id}>
            <td className="font-semibold">{row.name}
              <small className="block text-slate-500 dark:text-slate-400">{row.email}
                {view === 'users' && ` · ${roles.find((role) => role.id === row.role)?.name || 'Student'}`}
                {view === 'payments' && ` · PKR ${row.amount}`}
                {view === 'discounts' && `${row.percent}%`}
              </small>
            </td>
            <td>{view === 'roles' ? `${row.permissions.length} permissions` : row.status}</td>
            <td><div className="flex justify-end gap-2">
              {bin ? <>
                <button className="admin-button" aria-label={`Restore ${row.name}`} onClick={() => setAction({ type: 'Restore', row })}><RotateCcw size={16} /></button>
                <PermanentDeleteButton label={row.name} onClick={() => setAction({ type: 'Delete permanently', row })} />
              </> : <>
                <button className="admin-button" aria-label={`Edit ${row.name}`} onClick={() => setDraft(row)}><Pencil size={16} /></button>
                <button className="admin-button" aria-label={`Archive ${row.name}`} onClick={() => setAction({ type: 'Move to recycle bin', row })}><Trash2 size={16} /></button>
              </>}
            </div></td>
          </tr>)}</tbody>
        </table>
      </TableViewport> : <p className="p-10 text-center text-slate-500 dark:text-slate-400">
        {search ? 'No matches found.' : bin ? 'Recycle bin is empty.' : `No ${schema.item}s yet.`}
      </p>}
      <TablePagination label="Results" itemName={schema.item} page={current} pageSize={pageSize}
        data={{ total: rows.length, totalPages, items, page: current, pageSize }} onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
    </div>
    {action && <AccountConfirmationDialog title={`${action.type}?`} confirmLabel={action.type}
      description={action.row.name} danger={action.type !== 'Restore'} onCancel={() => setAction(null)} onConfirm={updateBin} />}
  </div>;
}
