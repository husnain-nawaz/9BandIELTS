import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { localPreview, useSite } from '../../frontend/src/data/site';
import AccountConfirmationDialog from './AccountConfirmationDialog';

export default function FileManager() {
  const { files, uploadFile, removeFile, busy } = useSite();
  const [target, setTarget] = useState(null);

  async function upload(event) {
    const additions = Array.from(event.target.files);
    event.target.value = '';
    for (const file of additions) {
      if (!await uploadFile(file)) break;
    }
  }

  return <div className="admin-card space-y-4">
    <h2 className="font-bold">IELTS-QUESTION_BANK</h2>
    <p>{localPreview ? 'Preview files stay in this tab.' : 'Upload audio, video, images or PDFs up to 100 MB each. Select a file when editing a question.'}</p>
    <input type="file" multiple aria-label="Add files" className="admin-field file:mr-2 file:font-bold"
      accept=".mp3,.wav,.ogg,.m4a,.mp4,.mov,.webm,.png,.jpg,.jpeg,.webp,.pdf" disabled={busy} onChange={upload} />
    {busy && <p role="status">Updating files…</p>}
    {files.map((file) => <div key={file.id} className="flex items-center gap-2">
      <span className="flex-1 truncate">{file.name}</span>
      <a className="admin-button" aria-label={`Download ${file.name}`} download={file.name}
        href={file.url || `/api/media/${file.id}?download=1`}><Download size={16} /></a>
      <button className="admin-button" aria-label={`Remove ${file.name}`} disabled={busy}
        onClick={() => setTarget(file)}><Trash2 size={16} /></button>
    </div>)}
    {target && <AccountConfirmationDialog title="Permanently delete file?" confirmLabel="Delete" danger
      description={target.name} onCancel={() => setTarget(null)} onConfirm={() => { removeFile(target); setTarget(null); }} />}
  </div>;
}
