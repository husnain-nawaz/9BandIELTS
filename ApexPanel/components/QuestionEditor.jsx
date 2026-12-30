import { useState } from 'react';
import { ArrowLeft, Eye, Plus, Trash2 } from 'lucide-react';
import { questionTrack } from '../../frontend/src/data/modules';
import { useSite } from '../../frontend/src/data/site';
import PracticeQuestion from '../../frontend/src/components/PracticeQuestion';
import { checkQuestion, difficulties, exerciseOptions, exerciseTypes, typesForSkill, usesExercises } from '../../shared/questionBank';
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
    mediaId: record.mediaId || null,
    difficulty: record.difficulty || 'Medium',
    track: record.id ? questionTrack(record, module) : module.tracks.length === 1 ? track : 'Both',
    items: editorItems(record.items || []),
  }));
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const types = typesForSkill(module.group);
  const file = files.find((entry) => entry.id === draft.mediaId);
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
    const uploaded = await uploadFile(added);
    if (uploaded) change({ mediaId: uploaded.id });
  }

  async function save(item) {
    setConfirmation(null);
    const success = await saveRecord('questions', item, `${item.status === 'Published' ? 'Published' : 'Saved draft'} · ${item.name}`);
    if (success) onSaved(item);
  }

  function requestSave(status) {
    const item = {
      ...draft, status, name: draft.name.trim(),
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
    <PracticeQuestion item={draft} skill={module.group} file={file} />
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
      <label>{module.id === 'speaking-2' ? 'Cue card' : promptLabels[module.group]}
        <textarea className="admin-field" rows={4} maxLength={12000} value={draft.body}
          onChange={(event) => change({ body: event.target.value })} />
      </label>
      {materialLabel && <label>{materialLabel}
        <textarea className="admin-field" rows={6} maxLength={30000} value={draft.material}
          onChange={(event) => change({ material: event.target.value })} />
      </label>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="font-semibold">{mediaLabel}
          <select className="admin-field" value={draft.mediaId || ''} onChange={(event) => change({ mediaId: event.target.value || null })}>
            <option value="">No attachment</option>
            {files.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </label>
        <label className="font-semibold">Upload attachment
          <input className="admin-field" type="file" accept={supportedMedia} disabled={busy} onChange={upload} />
        </label>
      </div>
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
