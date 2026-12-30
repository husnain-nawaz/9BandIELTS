import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Download, File, FolderOpen, Search, Trash2, Upload } from 'lucide-react';
import { activeRecords, useSite } from '../../frontend/src/data/site';
import { findModule, mediaFolder, moduleGroups, moduleTracks, questionModules } from '../../frontend/src/data/modules';
import AccountConfirmationDialog from './AccountConfirmationDialog';
import QuestionImport from './QuestionImport';
import { TablePagination } from './PaginatedTable';

const acceptedMedia = '.mp3,.wav,.ogg,.m4a,.mp4,.mov,.webm,.png,.jpg,.jpeg,.webp,.pdf';
const storageLink = (values = {}) => `/apexpanel?${new URLSearchParams({ view: 'file-manager', ...values })}`;

export default function FileManager() {
  const { files, records, status } = useSite();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const module = findModule(params.get('module'));
  const legacy = params.get('module') === 'unassigned';
  const selected = params.get('track');
  const track = module && (moduleTracks(module).includes(selected) ? selected : moduleTracks(module)[0]);
  const scope = module ? { module: module.id, track } : undefined;
  const route = legacy ? { module: 'unassigned' } : scope || {};
  const importing = !legacy && params.get('import') === '1';
  const counts = {};
  for (const file of files) counts[file.module || 'unassigned'] = (counts[file.module || 'unassigned'] || 0) + 1;
  const questionCounts = {};
  for (const question of activeRecords(records, 'questions')) questionCounts[question.module] = (questionCounts[question.module] || 0) + 1;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      {module || legacy ? <Link className="admin-button" to={storageLink()}><ArrowLeft size={16} /> All folders</Link>
        : <label className="relative w-full max-w-xs">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <input type="search" className="admin-field !mt-0 pl-9" placeholder="Find a module" aria-label="Find a module"
            value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>}
      <div className="flex flex-wrap gap-2">
        {module && <Link to={`/apexpanel?${new URLSearchParams({
          view: 'questions', module: module.id, track: track === 'Both' ? 'Academic' : track,
        })}`} className="admin-button">View questions <ArrowRight size={15} /></Link>}
        {!legacy && !importing && <Link className="admin-primary" to={storageLink({ ...route, import: '1' })}>
          <Upload size={16} /> Import package
        </Link>}
      </div>
    </div>
    {importing && <QuestionImport key={JSON.stringify(scope)} scope={scope}
      onClose={() => navigate(storageLink(route))} />}
    {module || legacy ? <>
      <div className="admin-card space-y-3">
        <h2 className="text-xl font-extrabold">{module ? `${module.skill} · ${module.name}` : 'Unassigned files'}</h2>
        {module && <div className="flex flex-wrap gap-2" role="group" aria-label="Storage track">
          {moduleTracks(module).map((audience) => <Link key={audience}
            to={storageLink({ module: module.id, track: audience, ...(importing ? { import: '1' } : {}) })}
            className={audience === track ? 'admin-primary' : 'admin-button'} aria-current={audience === track ? 'page' : undefined}>
            {audience === 'Both' ? 'Shared' : audience}
          </Link>)}
        </div>}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-zinc-300">
          <FolderOpen size={16} aria-hidden="true" />
          <code className="break-all">IELTS-QUESTION_BANK{module ? `/${mediaFolder(module, track).join('/')}/` : '/'}</code>
        </div>
      </div>
      <FolderFiles key={`${module?.id || 'unassigned'}/${track || ''}`} scope={scope}
        files={files.filter((file) => module ? file.module === module.id && file.track === track : !file.module)} />
    </> : <div className="space-y-6">
      {moduleGroups.map(({ id, Icon, name }) => {
        const matching = questionModules.filter((module) => module.group === id &&
          `${module.name} ${module.skill}`.toLowerCase().includes(search.trim().toLowerCase()));
        if (!matching.length) return null;
        return <section key={id} aria-label={name} className="space-y-3">
          <h2 className="flex items-center gap-2 font-extrabold"><Icon size={18} className="text-theme-primary" />{name}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {matching.map((entry) => <FolderCard key={entry.id} title={entry.name} to={storageLink({ module: entry.id })}
              detail={status.questions ? `${questionCounts[entry.id] || 0} questions · ${counts[entry.id] || 0} files` : 'Open folder'} />)}
          </div>
        </section>;
      })}
      {(!search.trim() || 'unassigned files'.includes(search.trim().toLowerCase())) && <div className="max-w-xs">
        <FolderCard title="Unassigned files" to={storageLink({ module: 'unassigned' })} detail={`${counts.unassigned || 0} files`} />
      </div>}
    </div>}
  </div>;
}

function FolderCard({ title, to, detail }) {
  return <Link to={to} className="admin-card group flex min-h-28 items-start gap-3 !p-4 hover:border-theme-primary/50">
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-theme-accent-soft text-theme-primary">
      <FolderOpen size={20} aria-hidden="true" />
    </span>
    <span className="min-w-0 flex-1 self-center">
      <span className="block font-bold group-hover:text-theme-primary">{title}</span>
      <span className="mt-1 block text-xs text-slate-500 dark:text-zinc-400">{detail}</span>
    </span>
    <ArrowRight size={16} className="mt-3 shrink-0 text-slate-400 group-hover:text-theme-primary" aria-hidden="true" />
  </Link>;
}

function FolderFiles({ files, scope }) {
  const { uploadFile, removeFile, busy, status } = useSite();
  const [target, setTarget] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const filtered = files.filter((file) => file.name.toLowerCase().includes(search.trim().toLowerCase()));
  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, totalPages);
  const items = filtered.slice((current - 1) * pageSize, current * pageSize);

  async function upload(event) {
    const selected = Array.from(event.target.files);
    event.target.value = '';
    for (const file of selected) if (!await uploadFile(file, scope)) break;
  }

  return <section className="admin-card space-y-4" aria-label="Media files">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block font-semibold">Find a file
        <input type="search" value={search} className="admin-field" onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
      </label>
      <label className="block font-semibold">Upload media
        <input type="file" multiple className="admin-field" accept={acceptedMedia}
          disabled={busy || !status.questions || !status.storage} onChange={upload} />
      </label>
    </div>
    {!items.length && <p className="py-6 text-center text-slate-500">{search ? 'No matching files.' : 'This folder is empty.'}</p>}
    {items.map((file) => <div key={file.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-zinc-700">
      <File size={16} className="shrink-0 text-theme-primary" />
      <span className="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span>
      <a className="admin-button" aria-label={`Download ${file.name}`} download={file.name}
        href={file.url || `/api/media/${file.id}?download=1`}><Download size={16} /></a>
      <button className="admin-button" aria-label={`Remove ${file.name}`} disabled={busy}
        onClick={() => setTarget(file)}><Trash2 size={16} /></button>
    </div>)}
    {filtered.length > pageSize && <TablePagination label="File pages" itemName="file" page={current} pageSize={pageSize}
      data={{ total: filtered.length, totalPages, items, page: current, pageSize }} onPageChange={setPage} />}
    {target && <AccountConfirmationDialog title="Permanently delete file?" confirmLabel="Delete" danger
      description={target.name} onCancel={() => setTarget(null)} onConfirm={() => { removeFile(target); setTarget(null); }} />}
  </section>;
}
