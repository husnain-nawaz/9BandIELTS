import { useState } from 'react';
import { ArrowLeft, Eye, Plus, Trash2 } from 'lucide-react';
import { matchesMediaScope, questionTrack } from '../../frontend/src/data/modules';
import { useSite } from '../../frontend/src/data/site';
import PracticeQuestion from '../../frontend/src/components/PracticeQuestion';
import { checkQuestion, difficulties, exerciseOptions, exerciseTypes, maxQuestionAttachments, questionMetadataFields, typesForSkill, usesExercises } from '../../shared/questionBank';
import { questionExample } from '../../shared/questionExamples';
import AccountConfirmationDialog from './AccountConfirmationDialog';

const supportedMedia = '.mp3,.wav,.ogg,.m4a,.mp4,.mov,.webm,.png,.jpg,.jpeg,.webp,.pdf';
const promptLabels = {
  reading: 'Instructions', listening: 'Instructions', writing: 'Writing prompt', speaking: 'Speaking prompt', tools: 'Instructions',
};

function editorItems(items) {
  return items.map((item) => ({ ...item, editorId: crypto.randomUUID() }));
}

export default function QuestionEditor({ record, module, track, onClose, onSaved }) {
  const { files, saveRecord, uploadFile, busy } = useSite();
  const [draft, setDraft] = useState(() => ({
    ...record,
    id: record.id || crypto.randomUUID(),
    module: module.id,
    name: record.name || '',
    body: record.body || '',
    material: record.material || '',
    answer: record.answer || '',
    attachmentIds: record.attachmentIds || (record.mediaId ? [record.mediaId] : []),
    difficulty: record.difficulty || 'Medium',
    track: record.id ? questionTrack(record, module) : module.tracks.length === 1 ? track : 'Both',
    items: editorItems(record.items || []),
  }));
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const types = typesForSkill(module.group);
  const availableFiles = files.filter((entry) => entry.module &&
    matchesMediaScope(entry, module.id, draft.track) && !draft.attachmentIds.includes(entry.id));
  const attachments = draft.attachmentIds.map((id) => files.find((entry) => entry.id === id)).filter(Boolean);
  const materialLabel = { reading: 'Reading passage', listening: 'Transcript' }[module.group];
  const mediaLabel = { listening: 'Audio or video', writing: 'Image or document', speaking: 'Audio, video or image' }[module.group] || 'Attachment';
  const trackOptions = module.tracks.length === 1 ? module.tracks : ['Both', ...module.tracks];

  function change(fields) {
    setDraft((previous) => ({ ...previous, ...fields }));
  }

  function useExample() {
    const example = questionExample(module.id);
    change({ ...example, answer: '', items: editorItems(example.items) });
  }

  function changeItem(index, fields) {
    setDraft((previous) => ({
      ...previous, items: previous.items.map((item, position) => position === index ? { ...item, ...fields } : item),
    }));
  }

  async function upload(event) {
    const added = event.target.files[0];
    event.target.value = '';
    if (!added) return;
    const uploaded = await uploadFile(added, { module: module.id, track: draft.track });
    if (uploaded) change({ attachmentIds: [...draft.attachmentIds, uploaded.id] });
  }

  async function save(item) {
    setConfirmation(null);
    const success = await saveRecord('questions', item, `${item.status === 'Published' ? 'Published' : 'Saved draft'} · ${item.name}`);
    if (success) onSaved(item);
  }

  function requestSave(status) {
    const item = {
      ...draft, status, name: draft.name.trim(), mediaId: draft.attachmentIds[0] || null,
      items: draft.items.map(({ type, prompt, options, answers }) => ({
        type, prompt: prompt.trim(), options: options.map((value) => value.trim()).filter((value) => status === 'Draft' || value),
        answers: answers.map((value) => value.trim()).filter(Boolean),
      })),
    };
    const problem = !item.name ? 'Enter a title.' : checkQuestion(item, module);
    setError(problem);
    if (problem) return;
    if (status === 'Published' || record.status === 'Published') setConfirmation(item);
    else save(item);
  }

  if (preview) return <section className="space-y-4">
    <button type="button" className="admin-button" onClick={() => setPreview(false)}><ArrowLeft size={16} /> Back to editor</button>
    <PracticeQuestion item={{ ...draft, attachments }} skill={module.group} files={files} />
  </section>;

  return <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
    <section className="admin-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-extrabold">{record.id ? 'Edit question' : 'Add question'}</h3>
        <div className="flex flex-wrap gap-2">
          {!record.id && <button type="button" className="admin-button" disabled={busy || Boolean(draft.name || draft.body || draft.items.length)}
            onClick={useExample}>Use example</button>}
          <button type="button" className="admin-button" disabled={busy} onClick={() => setPreview(true)}><Eye size={16} /> Preview</button>
        </div>
      </div>
      <label>Title<input name="title" className="admin-field" maxLength={150} value={draft.name}
        onChange={(event) => change({ name: event.target.value })} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="font-semibold">Available to
          <select className="admin-field" value={draft.track} disabled={trackOptions.length === 1}
            onChange={(event) => change({ track: event.target.value })}>
            {trackOptions.map((option) => <option key={option} value={option}>{option === 'Both' ? 'Academic and General Training' : option}</option>)}
          </select>
        </label>
        <label className="font-semibold">Difficulty
          <select className="admin-field" value={draft.difficulty} onChange={(event) => change({ difficulty: event.target.value })}>
            {difficulties.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      </div>
      <details className="rounded-xl border border-slate-200 px-4 py-3 dark:border-zinc-700">
        <summary className="cursor-pointer font-semibold">Question reference and source</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {Object.entries(questionMetadataFields).map(([field, maxLength]) => <label key={field} className="font-semibold capitalize">
            {field}<input className="admin-field" maxLength={maxLength} value={draft[field] || ''}
              onChange={(event) => change({ [field]: event.target.value })} />
          </label>)}
        </div>
        {record.id?.startsWith('imp-') && <a className="admin-button mt-3" href={`/api/question-import/${record.id}/source`}>
          Download original JSON
        </a>}
      </details>
      <label>{module.id === 'speaking-2' ? 'Cue card' : promptLabels[module.group]}
        <textarea className="admin-field" rows={4} maxLength={12000} value={draft.body}
          onChange={(event) => change({ body: event.target.value })} />
      </label>
      {materialLabel && <label>{materialLabel}
        <textarea className="admin-field" rows={6} maxLength={30000} value={draft.material}
          onChange={(event) => change({ material: event.target.value })} />
      </label>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="font-semibold">Add from storage
          <select className="admin-field" value="" disabled={draft.attachmentIds.length >= maxQuestionAttachments}
            onChange={(event) => {
              if (event.target.value) change({ attachmentIds: [...draft.attachmentIds, event.target.value] });
            }}>
            <option value="">Select a file</option>
            {availableFiles.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </label>
        <label className="font-semibold">Upload attachment
          <input className="admin-field" type="file" accept={supportedMedia}
            disabled={busy || draft.attachmentIds.length >= maxQuestionAttachments} onChange={upload} />
        </label>
      </div>
      {attachments.length > 0 && <div className="space-y-2">
        <p className="font-semibold">{mediaLabel}</p>
        {attachments.map((file) => <div key={file.id} className="flex items-center justify-between gap-2">
          <span className="truncate">{file.name}</span>
          <button type="button" className="admin-button" aria-label={`Detach ${file.name}`}
            onClick={() => change({ attachmentIds: draft.attachmentIds.filter((id) => id !== file.id) })}><Trash2 size={15} /></button>
        </div>)}
      </div>}
      <label>{draft.items.length ? 'Explanation (optional)' : 'Sample answer (optional)'}
        <textarea className="admin-field" rows={4} maxLength={12000} value={draft.answer}
          onChange={(event) => change({ answer: event.target.value })} />
      </label>
    </section>

    {usesExercises(module.group) && <section className="admin-card space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-extrabold">Questions and answer key</h3>
        <button type="button" className="admin-button" disabled={draft.items.length >= 40}
          onClick={() => change({ items: [...draft.items, ...editorItems([{ type: 'short', prompt: '', options: [], answers: [] }])] })}>
          <Plus size={16} /> Add item
        </button>
      </header>
      {draft.items.map((item, index) => <ExerciseEditor key={item.editorId} item={item} index={index} types={types}
        onChange={(fields) => changeItem(index, fields)}
        onRemove={() => change({ items: draft.items.filter((entry) => entry.editorId !== item.editorId) })} />)}
    </section>}
    {error && <p role="alert" className="rounded-xl bg-rose-100 px-4 py-3 font-semibold text-rose-800">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className="admin-primary" disabled={busy}
        onClick={() => requestSave('Published')}>{record.status === 'Published' ? 'Update published question' : 'Publish question'}</button>
      <button type="button" className="admin-button" disabled={busy}
        onClick={() => requestSave('Draft')}>{record.status === 'Published' ? 'Move to draft' : 'Save draft'}</button>
      <button type="button" className="admin-button" disabled={busy} onClick={onClose}>Cancel</button>
    </div>
    {confirmation && <AccountConfirmationDialog
      title={confirmation.status === 'Published' ? 'Publish this question?' : 'Move this question to draft?'}
      confirmLabel={confirmation.status === 'Published' ? 'Publish' : 'Move to draft'}
      description={confirmation.status === 'Published' ? 'This question will appear in student practice.' : 'This question will be hidden from students.'}
      onCancel={() => setConfirmation(null)} onConfirm={() => save(confirmation)} />}
  </form>;
}

function ExerciseEditor({ item, index, types, onChange, onRemove }) {
  const short = item.type === 'short';
  const fixedOptions = exerciseTypes[item.type].options;
  const multi = item.type === 'multiple';

  function changeType(type) {
    const customOptions = ['single', 'multiple', 'matching'].includes(type);
    onChange({ type, options: customOptions ? ['', '', '', ''] : [], answers: [] });
  }

  function updateChoice(position, value) {
    const previous = item.options[position];
    const options = item.options.map((choice, option) => position === option ? value : choice);
    onChange({ options, answers: item.answers.map((answer) => answer === previous ? value : answer) });
  }

  function removeChoice(position) {
    onChange({
      options: item.options.filter((_, option) => option !== position),
      answers: item.answers.filter((answer) => answer !== item.options[position]),
    });
  }

  function selectAnswer(option, checked) {
    const answers = multi ? checked ? [...item.answers, option] : item.answers.filter((answer) => answer !== option) : [option];
    onChange({ answers });
  }

  return <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3 sm:p-4 dark:border-zinc-700">
    <legend className="px-2 font-bold">Item {index + 1}</legend>
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-48 flex-1 font-semibold">Question type
        <select className="admin-field" value={item.type} onChange={(event) => changeType(event.target.value)}>
          {types.map((type) => <option key={type} value={type}>{exerciseTypes[type].name}</option>)}
        </select>
      </label>
      <button type="button" className="admin-button" aria-label={`Remove item ${index + 1}`} onClick={onRemove}><Trash2 size={16} /></button>
    </div>
    <label className="block font-semibold">Question text
      <textarea className="admin-field" value={item.prompt} maxLength={1500} rows={2}
        onChange={(event) => onChange({ prompt: event.target.value })} />
    </label>
    {short ? <label className="block font-semibold">Accepted answers (one per line)
      <textarea className="admin-field" rows={2} maxLength={4200} value={item.answers.join('\n')}
        onChange={(event) => onChange({ answers: event.target.value.split('\n') })} />
    </label> : <div className="grid gap-2">
      <span className="font-semibold">{multi ? 'Select all correct choices' : 'Select the correct choice'}</span>
      {exerciseOptions(item).map((option, position) => <div key={position} className="flex items-center gap-2">
        <input type={multi ? 'checkbox' : 'radio'} name={`correct-${item.editorId}`}
          aria-label={`Mark ${fixedOptions ? option : `choice ${position + 1}`} correct`}
          disabled={!option.trim()} checked={Boolean(option && item.answers.includes(option))}
          onChange={(event) => selectAnswer(option, event.target.checked)} />
        {fixedOptions ? <span>{option}</span> : <>
          <input className="admin-field" aria-label={`Choice ${position + 1}`} maxLength={350} value={option}
            onChange={(event) => updateChoice(position, event.target.value)} />
          <button type="button" className="admin-button" disabled={item.options.length <= 2}
            aria-label={`Remove choice ${position + 1}`} onClick={() => removeChoice(position)}><Trash2 size={15} /></button>
        </>}
      </div>)}
      {!fixedOptions && <button type="button" className="admin-button justify-self-start" disabled={item.options.length >= 12}
        onClick={() => onChange({ options: [...item.options, ''] })}><Plus size={15} /> Add choice</button>}
    </div>}
  </fieldset>;
}
