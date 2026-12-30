import { useState } from 'react';
import { Download, FileUp, X } from 'lucide-react';
import { questionModules } from '../../frontend/src/data/modules';
import { localPreview, useSite } from '../../frontend/src/data/site';
import { questionExample } from '../../shared/questionExamples';

export default function QuestionImport({ scope, onClose }) {
  const { busy, status, importQuestions } = useSite();
  const [files, setFiles] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  function downloadTemplate() {
    const modules = scope ? questionModules.filter(({ id }) => id === scope.module) : questionModules;
    const questions = modules.map((module) => ({
      module: module.id,
      track: scope?.track || (module.tracks.length === 1 ? module.tracks[0] : 'Both'),
      source: '9BandIELTS',
      ...questionExample(module.id),
      attachments: [],
    }));
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, questions }, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = scope ? `${scope.module}-questions.json` : 'ielts-questions-template.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function submit(event) {
    event.preventDefault();
    setResult(null);
    const documents = files.filter((file) => /\.(zip|json)$/i.test(file.name));
    if (documents.length !== 1) {
      setError('Choose one ZIP or JSON question file. You can include its media files in the same upload.');
      return;
    }
    if (files.reduce((total, file) => total + file.size, 0) >= 125 * 1024 * 1024) {
      setError('Split the import into uploads under 125 MB.');
      return;
    }
    setError('');
    const form = new FormData();
    form.append('bundle', documents[0]);
    for (const file of files) if (file !== documents[0]) form.append('media', file);
    const imported = await importQuestions(form, scope);
    if (imported) setResult(imported);
  }

  return <form onSubmit={submit} className="admin-card space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-lg font-extrabold"><FileUp size={19} /> Import questions</h2>
      <button type="button" onClick={onClose} className="admin-button" aria-label="Close import" disabled={busy}><X size={16} /></button>
    </div>
    <p className="text-sm text-slate-600 dark:text-zinc-300">
      Upload a ZIP with its question manifest and media, or select one JSON file and its matching media files together.
      Questions are saved as drafts and linked to files in their module folder.
    </p>
    <details className="text-sm text-slate-600 dark:text-zinc-300">
      <summary className="cursor-pointer font-semibold">Media paths in the manifest</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>List general files in <code>attachments</code>.</li>
        <li>Put the main Listening recording in <code>details.audioPath</code>.</li>
        <li>Set <code>mediaPath</code> on a Speaking prompt or an exercise group to assign its clip or visual.</li>
      </ul>
    </details>
    {scope && <p className="text-sm text-slate-600 dark:text-zinc-300">This upload accepts only questions for the selected module and track.</p>}
    <label>Question package and attachments
      <input type="file" multiple className="admin-field" accept=".zip,.json,.mp3,.m4a,.ogg,.wav,.mp4,.webm,.mov,.jpeg,.jpg,.png,.webp,.pdf"
        disabled={busy} onChange={(event) => { setFiles(Array.from(event.target.files)); setError(''); setResult(null); }} />
    </label>
    {files.length > 0 && <p className="text-sm text-slate-600 dark:text-zinc-300">{files.length} {files.length === 1 ? 'file' : 'files'} selected</p>}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-800">{error}</p>}
    {result && <div role="status" className="rounded-xl bg-emerald-50 p-3 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
      {result.imported.length} drafts saved · {result.files.length} files stored · {result.duplicates} duplicates skipped
      {result.unlinked > 0 && <p className="mt-1">{result.unlinked} media files had no attachment reference and were skipped.</p>}
    </div>}
    <div className="flex flex-wrap gap-2">
      <button className="admin-primary" disabled={busy || !files.length || localPreview || !status.questions || !status.storage}>
        {busy ? 'Importing…' : 'Import into question bank'}
      </button>
      <button type="button" className="admin-button" onClick={downloadTemplate}><Download size={15} /> Download template</button>
    </div>
  </form>;
}
