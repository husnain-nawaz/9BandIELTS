import { useState } from 'react';
import { CloudUpload, FileAudio, FileImage, FileText, FileVideo, Trash2 } from 'lucide-react';
import { maxQuestionAttachments } from '../../shared/questionBank';

const supportedMedia = '.mp3,.wav,.ogg,.m4a,.mp4,.mov,.webm,.png,.jpg,.jpeg,.webp,.pdf';
const icons = { audio: FileAudio, video: FileVideo, image: FileImage };

function sizeLabel(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export default function QuestionMediaEditor({
  attachments, availableFiles, remaining, disabled, uploadDisabled, uploading, error, targets,
  onUpload, onAttach, onDetach,
}) {
  const [dragging, setDragging] = useState(false);

  return <div className="space-y-3">
    <div className="grid items-start gap-3 sm:grid-cols-2">
      <label className="min-w-0 text-sm font-semibold">
        Add from question storage
        <select className="admin-field" value="" disabled={disabled || !remaining}
          onChange={(event) => { if (event.target.value) onAttach(event.target.value); }}>
          <option value="">{availableFiles.length ? 'Select a file' : 'No files in this folder'}</option>
          {availableFiles.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label onDragOver={(event) => { event.preventDefault(); if (!uploadDisabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!uploadDisabled) void onUpload(Array.from(event.dataTransfer.files));
        }}
        className={`flex min-w-0 items-center gap-3 rounded-xl border border-dashed p-3 text-sm focus-within:ring-2 focus-within:ring-theme-primary
          ${uploadDisabled ? 'border-slate-200 opacity-60 dark:border-zinc-700' : 'cursor-pointer border-theme-primary/40 hover:bg-theme-accent-soft'}
          ${dragging ? 'bg-theme-accent-soft' : ''}`}>
        <input className="sr-only" type="file" multiple accept={supportedMedia} aria-label="Upload attachments" disabled={uploadDisabled}
          aria-describedby="question-upload-limit" onChange={(event) => {
            const picked = Array.from(event.target.files);
            event.target.value = '';
            void onUpload(picked);
          }} />
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-theme-accent-soft text-theme-primary"><CloudUpload size={20} /></span>
        <span className="min-w-0">
          <span className="block font-bold">Drop files here or browse</span>
          <span id="question-upload-limit" className="mt-1 block text-xs text-slate-500 dark:text-zinc-400">Up to {maxQuestionAttachments} files, 100 MB each</span>
        </span>
      </label>
    </div>
    {uploading && <div className="space-y-1">
      <p role="status" className="text-sm font-medium">Uploading file {uploading.current} of {uploading.total}…</p>
      <progress className="block h-2 w-full accent-rose-600" max={uploading.total} value={uploading.current - 1} aria-label="Files uploaded" />
    </div>}
    {error && <p role="alert" className="wrap-anywhere rounded-xl bg-rose-100 px-3 py-2 text-sm text-rose-800">{error}</p>}
    {attachments.length > 0 && <ul aria-label="Attached files" className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-zinc-700 dark:border-zinc-700">
      {attachments.map((file) => {
        const Icon = icons[file.mime?.split('/')[0]] || FileText;
        const metadata = [sizeLabel(file.bytes), ...(targets.get(file.id) || [])].filter(Boolean);
        return <li key={file.id} className="flex min-w-0 items-center gap-3 p-2.5 text-sm">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-theme-accent-soft text-theme-primary"><Icon size={17} /></span>
          <div className="min-w-0 flex-1">
            <p className="wrap-anywhere font-semibold">{file.name}</p>
            {metadata.length > 0 && <p className="text-xs text-slate-500 dark:text-zinc-400">{metadata.join(' · ')}</p>}
          </div>
          <button type="button" className="admin-button shrink-0" aria-label={`Detach ${file.name}`} disabled={disabled}
            onClick={() => onDetach(file.id)}><Trash2 size={15} /></button>
        </li>;
      })}
    </ul>}
  </div>;
}
