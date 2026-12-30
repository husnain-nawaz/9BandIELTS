import { useState } from 'react';
import { activeRecords, useSite } from '../../frontend/src/data/site';
import AccountConfirmationDialog from './AccountConfirmationDialog';
import RolePermissionPicker from './RolePermissionPicker';
import { recordTypes } from '../recordTypes';

export default function RecordEditor({ view, record, onClose }) {
  const { records, saveRecord, files, busy } = useSite();
  const [permissions, setPermissions] = useState(record.permissions || []);
  const [confirmation, setConfirmation] = useState(null);
  const [error, setError] = useState('');
  const schema = recordTypes[view];
  const roles = activeRecords(records, 'roles');

  async function save(item) {
    setConfirmation(null);
    const saved = await saveRecord(view, item, `Saved ${schema.item} · ${item.name}`);
    if (saved) onClose();
  }

  function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const item = { ...record, ...fields, id: record.id || crypto.randomUUID(), name: fields.name.trim() };
    if (!item.name || (fields.body !== undefined && !fields.body.trim())) {
      setError('Enter a title or name and fill in the required text.');
      return;
    }
    if (view === 'roles') {
      if (roles.some((role) => role.id !== item.id && role.name.toLowerCase() === item.name.toLowerCase())) {
        setError('This role name already exists.');
        return;
      }
      item.permissions = permissions;
    }
    if (view === 'questions') setConfirmation({ ...item, mediaId: item.mediaId || null });
    else save(item);
  }

  function togglePermission(id) {
    setPermissions((list) => list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id]);
  }

  return <form onSubmit={submit} className="admin-card max-w-3xl space-y-4">
    <h2 className="text-lg font-bold">{record.id ? 'Edit' : 'Add'} {schema.item}</h2>
    <label>{schema.label}<input className="admin-field" name="name" required maxLength="150" defaultValue={record.name} /></label>
    {schema.fields?.map(({ key, label, type, options, min, max, optional }) => {
      const props = { className: 'admin-field', name: key, required: !optional, defaultValue: record[key] };
      return <label key={key}>{label}{optional && ' (optional)'}
        {options ? <select {...props}>{options.map((value) => <option key={value}>{value}</option>)}</select>
          : type === 'textarea' ? <textarea {...props} rows={5} maxLength={12000} />
          : <input {...props} type={type} min={min} max={max} maxLength={500} pattern={type === 'url' ? 'https://.+' : undefined} />}
      </label>;
    })}
    {view === 'questions' && <label>Attachment from File Manager
      <select name="mediaId" className="admin-field" defaultValue={record.mediaId || ''}>
        <option value="">No attachment</option>
        {files.map((file) => <option key={file.id} value={file.id}>{file.name}</option>)}
      </select>
    </label>}
    {view === 'users' && <label>Role
      <select name="role" defaultValue={record.role || ''} className="admin-field">
        <option value="">Student</option>
        {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
      </select>
    </label>}
    {view === 'roles' && <RolePermissionPicker permissions={permissions} onToggle={togglePermission} />}
    {schema.statuses && <label>Status
      <select name="status" className="admin-field" defaultValue={record.status}>
        {schema.statuses.map((status) => <option key={status}>{status}</option>)}
      </select>
    </label>}
    {error && <p role="alert" className="text-rose-600">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <button disabled={busy} className="admin-primary">Save {schema.item}</button>
      <button type="button" className="admin-button" onClick={onClose}>Cancel</button>
    </div>
    {confirmation && <AccountConfirmationDialog title="Save question?" confirmLabel="Confirm save"
      description={confirmation.status === 'Published' ? 'This item will be visible in the student practice module.' : 'This draft will only appear in ApexPanel.'}
      onCancel={() => setConfirmation(null)} onConfirm={() => save(confirmation)} />}
  </form>;
}
