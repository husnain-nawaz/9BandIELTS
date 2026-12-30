import { Download, Trash2 } from 'lucide-react';
import { useDemo } from '../../frontend/src/data/demo';

function download(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function FileManager() {
  const { files, setFiles } = useDemo();
  return <div className="admin-card space-y-4">
    <p>Files stay in this tab until you reload or close it.</p>
    <input type="file" multiple aria-label="Add files" className="admin-field file:mr-2 file:font-bold"
      onChange={(event) => {
        const additions = Array.from(event.target.files, (file) => ({ id: crypto.randomUUID(), file }));
        setFiles((list) => [...list, ...additions]);
        event.target.value = '';
      }} />
    {files.map(({ id, file }) => <div key={id} className="flex items-center gap-2">
      <span className="flex-1 truncate">{file.name}</span>
      <button className="admin-button" aria-label={`Download ${file.name}`} onClick={() => download(file)}><Download size={16} /></button>
      <button className="admin-button" aria-label={`Remove ${file.name}`}
        onClick={() => setFiles((list) => list.filter((item) => item.id !== id))}><Trash2 size={16} /></button>
    </div>)}
  </div>;
}
