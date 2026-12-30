import { useEffect, useRef, useState } from 'react';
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

export default function RecordsPanel({ view, questionModule, track, onQuestionTrackChange }) {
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
  const [lastSaved, setLastSaved] = useState(null);
  const editor = useRef(null);
  const table = useRef(null);
  const schema = recordTypes[view];
  const moduleId = questionModule?.id;
  const rows = (records[view] || []).filter((row) => {
    if (questionModule && (row.module !== questionModule.id || !isForTrack(row, track) ||
        (!bin && publication && row.status !== publication) || (difficulty && (row.difficulty || 'Medium') !== difficulty))) return false;
    if (Boolean(row.deleted) !== bin) return false;
    const items = questionModule ? [...(row.items || []).map((item) => item.prompt),
      ...(row.details?.prompts || []).map((prompt) => prompt.text), ...(row.details?.bullets || [])] : [];
    return [row.name, row.status, row.email, row.body, row.material, row.reference, row.source, row.book, row.category, ...items]
      .join(' ').toLowerCase().includes(search.trim().toLowerCase());
  });
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, totalPages);
  const items = rows.slice((current - 1) * pageSize, current * pageSize);
  const roles = activeRecords(records, 'roles');
  const emptyMessage = search || publication || difficulty ? 'No matches found.' : bin ? 'Recycle bin is empty.' : `No ${schema.item}s yet.`;

  useEffect(() => {
    if (!moduleId) return;
    if (draft) editor.current?.querySelector('#question-editor-title')?.focus();
    else if (lastSaved) table.current?.querySelector(`[data-record-id="${CSS.escape(lastSaved)}"]`)?.focus();
  }, [draft, lastSaved, moduleId]);

  function openEditor(row) {
    setNotice('');
    setLastSaved(null);
    setDraft(row);
  }

  function savedQuestion(item) {
    if (!isForTrack(item, track)) {
      onQuestionTrackChange(item.track);
      return;
    }
    setNotice(`${item.name} ${item.status === 'Published' ? 'published' : 'saved as draft'}.`);
    setSearch('');
    setPublication('');
    setDifficulty('');
    const position = (records.questions || []).filter((row) =>
      !row.deleted && row.module === questionModule.id && isForTrack(row, track)).findIndex(({ id }) => id === item.id);
    setPage(position < 0 ? 1 : Math.floor(position / pageSize) + 1);
    setLastSaved(item.id);
    setDraft(null);
  }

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

  if (draft && !questionModule) return <RecordEditor view={view} record={draft} onClose={() => setDraft(null)} />;

  return <div className="space-y-4">
    {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-2 font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{notice}</p>}
    {questionModule && !bin && !draft && <button type="button" className="admin-primary" disabled={busy || !status.questions}
      onClick={() => openEditor({})}><Plus size={17} /> Add question</button>}
    {questionModule && draft && <div ref={editor}><QuestionEditor key={draft.id || 'new'} record={draft} module={questionModule} track={track}
      onSaved={savedQuestion} onClose={() => setDraft(null)} /></div>}
    {questionModule && <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="text-lg font-extrabold">{bin ? 'Archived questions' : 'Saved questions'}</h3>
      <span className="text-sm text-slate-500 dark:text-zinc-400">{rows.length} {rows.length === 1 ? 'question' : 'questions'}</span>
    </div>}
    <div role={questionModule ? 'group' : undefined} aria-label={questionModule ? 'Question filters' : undefined}
      className={questionModule ? 'flex min-w-0 items-center gap-1.5 sm:gap-2 [&>button]:h-11' : 'flex flex-wrap items-center gap-2'}>
      <input className={questionModule ? 'admin-field h-11 min-w-0 flex-1 !px-2 sm:!px-3' : 'admin-field min-w-36 flex-1'}
        aria-label={`Search ${schema.item}s`} type="search"
        placeholder={questionModule ? 'Search' : `Search ${schema.item}s`} value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} />
      {questionModule && <>
        {!bin && <select className="admin-field h-11 shrink-0 !w-[4.75rem] !px-1 !text-[11px] sm:!w-auto sm:!px-3 sm:!text-sm" aria-label="Publication status" value={publication}
          onChange={(event) => { setPublication(event.target.value); setPage(1); }}>
          <option value="">Status</option>
          {schema.statuses.map((option) => <option key={option}>{option}</option>)}
        </select>}
        <select className="admin-field h-11 shrink-0 !w-[4.75rem] !px-1 !text-[11px] sm:!w-auto sm:!px-3 sm:!text-sm" aria-label="Filter by difficulty" value={difficulty}
          onChange={(event) => { setDifficulty(event.target.value); setPage(1); }}>
          <option value="">Difficulty</option>
          {difficulties.map((option) => <option key={option}>{option}</option>)}
        </select>
      </>}
      {!draft && <RecycleBinToggle active={bin} onClick={() => { setBin(!bin); setPage(1); setSearch(''); setDifficulty(''); setPublication(''); }} />}
      {!questionModule && !bin && <button disabled={busy} className="admin-primary"
        onClick={() => openEditor({})}>
        <Plus size={16} /> Add {schema.item}
      </button>}
    </div>
    <div ref={table} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      {items.length || questionModule ? <TableViewport label={schema.item} fitContent>
        <table className="admin-table" aria-label={questionModule ? (bin ? 'Archived questions' : 'Saved questions') : undefined}>
          <thead><tr><th>{schema.label}</th>{questionModule && <th className="hidden sm:table-cell">Difficulty</th>}
            <th>{view === 'roles' ? 'Access' : 'Status'}</th><th className="text-right">Actions</th></tr></thead>
          <tbody>{items.length === 0 && <tr><td colSpan={4} className="h-24 text-center text-slate-500 dark:text-zinc-400">{emptyMessage}</td></tr>}
          {items.map((row) => <tr key={row.id} data-record-id={row.id} tabIndex={lastSaved === row.id ? -1 : undefined}
            className={lastSaved === row.id ? 'bg-theme-accent-soft' : undefined}>
            <td className="font-semibold"><span>{row.name}</span>
              <small className="block text-slate-500 dark:text-slate-400">{row.email}
                {questionModule && [
                  questionTrack(row, questionModule) === 'Both' ? 'Both tracks' : questionTrack(row, questionModule),
                  row.reference,
                  row.details?.variant,
                  row.items?.length ? `${row.items.length} ${row.items.length === 1 ? 'item' : 'items'}` : '',
                  row.details?.prompts?.length ? `${row.details.prompts.length} ${row.details.prompts.length === 1 ? 'prompt' : 'prompts'}` : '',
                  row.attachmentIds?.length ? `${row.attachmentIds.length} ${row.attachmentIds.length === 1 ? 'file' : 'files'}` : row.mediaId ? 'Attachment' : '',
                ].filter(Boolean).join(' · ')}
                {view === 'users' && ` · ${roles.find((role) => role.id === row.role)?.name || 'Student'}`}
                {view === 'payments' && ` · PKR ${row.amount}`}
                {view === 'discounts' && `${row.percent}%`}
              </small>
              {questionModule && <small className="block text-slate-500 sm:hidden dark:text-slate-400">{row.difficulty || 'Medium'}</small>}
            </td>
            {questionModule && <td className="hidden sm:table-cell">{row.difficulty || 'Medium'}</td>}
            <td>{questionModule ? <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap ${row.status === 'Published'
              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
              : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'}`}>{row.status}</span>
              : view === 'roles' ? `${row.permissions.length} permissions` : row.status}</td>
            <td><div className="flex justify-end gap-2">
              {bin ? <>
                <button className="admin-button" aria-label={`Restore ${row.name}`} onClick={() => setAction({ type: 'Restore', row })}><RotateCcw size={16} /></button>
                <PermanentDeleteButton label={row.name} onClick={() => setAction({ type: 'Delete permanently', row })} />
              </> : <>
                <button className="admin-button" aria-label={`Edit ${row.name}`} disabled={busy || Boolean(draft)} onClick={() => openEditor(row)}><Pencil size={16} /></button>
                <button className="admin-button" aria-label={`Archive ${row.name}`} disabled={busy || Boolean(draft)} onClick={() => setAction({ type: 'Move to recycle bin', row })}><Trash2 size={16} /></button>
              </>}
            </div></td>
          </tr>)}</tbody>
        </table>
      </TableViewport> : <p className="p-10 text-center text-slate-500 dark:text-slate-400">
        {emptyMessage}
      </p>}
      <TablePagination label="Results" itemName={schema.item} page={current} pageSize={pageSize}
        data={{ total: rows.length, totalPages, items, page: current, pageSize }} onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
    </div>
    {action && <AccountConfirmationDialog title={`${action.type}?`} confirmLabel={action.type}
      description={action.row.name} danger={action.type !== 'Restore'} onCancel={() => setAction(null)} onConfirm={updateBin} />}
  </div>;
}
