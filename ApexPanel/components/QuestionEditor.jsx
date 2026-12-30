import { useState } from 'react';
import { Eye, Plus, X } from 'lucide-react';
import { matchesMediaScope, moduleTracks, questionTrack } from '../../frontend/src/data/modules';
import { activeRecords, localPreview, useSite } from '../../frontend/src/data/site';
import PracticeQuestion from '../../frontend/src/components/PracticeQuestion';
import { checkQuestion, difficulties, maxQuestionAttachments, maxQuestionMediaBytes, questionMetadataFields, usesExercises } from '../../shared/questionBank';
import { questionExample } from '../../shared/questionExamples';
import { defaultQuestionDetails, maxSpeakingPrompts, questionFormat } from '../../shared/questionFormats';
import AccountConfirmationDialog from './AccountConfirmationDialog';
import QuestionGroupsEditor, { AttachmentSelect, loadQuestionGroups, moveEntry, OrderButtons, serializeQuestionGroups } from './QuestionGroupsEditor';
import QuestionMediaEditor from './QuestionMediaEditor';

const isRecording = (entry) => /^(audio|video)\//.test(entry.mime || '');
const textLines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);
const newPrompt = (text = '') => ({ text, editorId: crypto.randomUUID() });

function TextField({ label, value, onChange, rows, maxLength, placeholder }) {
  const attributes = { className: 'admin-field', value: value ?? '', maxLength, placeholder, onChange: (event) => onChange(event.target.value) };
  return <label className="block text-sm font-semibold">{label}
    {rows ? <textarea {...attributes} rows={rows} /> : <input {...attributes} />}
  </label>;
}

function NumberField({ label, value, onChange, min = 0, max }) {
  return <label className="block text-sm font-semibold">{label}
    <input className="admin-field" type="number" min={min} max={max} value={value ?? ''}
      onChange={(event) => onChange(event.target.value === '' ? undefined : Number(event.target.value))} />
  </label>;
}

export default function QuestionEditor({ record, module, track, onClose, onSaved }) {
  const { records, files, saveRecord, uploadFile, busy, status } = useSite();
  const format = questionFormat(module.id);
  const objective = usesExercises(module.group);
  const listening = module.group === 'listening';
  const reading = module.group === 'reading';
  const writing = module.group === 'writing';
  const speaking = module.group === 'speaking';
  const [draft, setDraft] = useState(() => ({
    ...record,
    id: record.id || crypto.randomUUID(),
    module: module.id,
    name: record.name || '',
    body: format.promptList && !record.details?.prompts ? '' : record.body || '',
    material: record.material || '',
    answer: record.answer || '',
    attachmentIds: [...new Set([...(record.attachmentIds || []), record.mediaId].filter(Boolean))],
    difficulty: record.difficulty || 'Medium',
    track: record.id ? questionTrack(record, module) : module.tracks.length === 1 ? track : 'Both',
    details: { ...defaultQuestionDetails(module.id), ...record.details },
  }));
  const [groups, setGroups] = useState(() => objective ? loadQuestionGroups(record, format.defaultType) : []);
  const [prompts, setPrompts] = useState(() => {
    const existing = record.details?.prompts?.map((prompt) => ({ ...newPrompt(), ...prompt }));
    if (existing || !format.promptList) return existing || [];
    return [newPrompt(record.body?.trim() ? record.body : '')];
  });
  const [points, setPoints] = useState(() => draft.details.bullets?.join('\n') || '');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [uploadBatch, setUploadBatch] = useState(null);
  const [mediaError, setMediaError] = useState('');
  const locked = busy || Boolean(uploadBatch);
  const remainingAttachments = maxQuestionAttachments - draft.attachmentIds.length;
  const availableFiles = files.filter((entry) => entry.module &&
    matchesMediaScope(entry, module.id, draft.track) && !draft.attachmentIds.includes(entry.id));
  const attachments = draft.attachmentIds.map((id) => files.find((entry) => entry.id === id)).filter(Boolean);
  const recordings = attachments.filter(isRecording);
  const mediaTargets = new Map();
  for (const [id, label] of [
    [listening ? draft.details.audioId || recordings[0]?.id : undefined, 'Main recording'],
    ...prompts.map(({ mediaId }, index) => [mediaId, `Prompt ${index + 1}`]),
    ...groups.map(({ mediaId }, index) => [mediaId, `Group ${index + 1}`]),
  ]) {
    if (id) mediaTargets.set(id, [...(mediaTargets.get(id) || []), label]);
  }
  const cueCards = module.id === 'speaking-3' ? activeRecords(records, 'questions')
    .filter((entry) => entry.module === 'speaking-2' && entry.status === 'Published' &&
      ['Both', draft.track].includes(questionTrack(entry))) : [];
  const materialLabel = reading ? 'Reading passage' : listening ? 'Listening transcript' : 'Chart or diagram data';

  function change(fields) {
    setDraft((previous) => ({ ...previous, ...fields }));
  }

  function changeDetails(fields) {
    setDraft((previous) => ({ ...previous, details: { ...previous.details, ...fields } }));
  }

  function attach(id) {
    setDraft((previous) => previous.attachmentIds.length >= maxQuestionAttachments || previous.attachmentIds.includes(id)
      ? previous : { ...previous, attachmentIds: [...previous.attachmentIds, id] });
  }

  function detach(ids) {
    setDraft((previous) => ({
      ...previous, attachmentIds: previous.attachmentIds.filter((id) => !ids.includes(id)),
      details: { ...previous.details, audioId: ids.includes(previous.details.audioId) ? undefined : previous.details.audioId },
    }));
    setGroups((previous) => previous.map((group) => ids.includes(group.mediaId) ? { ...group, mediaId: undefined } : group));
    setPrompts((previous) => previous.map((prompt) => ids.includes(prompt.mediaId) ? { ...prompt, mediaId: undefined } : prompt));
  }

  function selectTrack(nextTrack) {
    const incompatible = attachments.filter((file) => !matchesMediaScope(file, module.id, nextTrack));
    if (incompatible.length) detach(incompatible.map(({ id }) => id));
    const cueChanged = draft.details.relatedCueId && !cueCards.some((cue) => cue.id === draft.details.relatedCueId &&
      ['Both', nextTrack].includes(questionTrack(cue)));
    if (cueChanged) changeDetails({ relatedCueId: undefined, relatedCueTitle: undefined });
    change({ track: nextTrack });
    setError(incompatible.length ? 'Files from the previous track were detached. They are still available in question storage.' : '');
  }

  function useExample() {
    const example = questionExample(module.id);
    const exampleDetails = { ...defaultQuestionDetails(module.id), ...example.details };
    if (format.promptList) setPrompts((exampleDetails.prompts || textLines(example.body).map((text) => ({ text })))
      .map((prompt) => ({ ...newPrompt(), ...prompt })));
    if (objective) setGroups(loadQuestionGroups({ ...example, details: exampleDetails }, format.defaultType));
    setPoints(exampleDetails.bullets?.join('\n') || '');
    change({ ...example, body: format.promptList && !exampleDetails.prompts ? '' : example.body, details: exampleDetails });
  }

  async function upload(selected) {
    if (!selected.length || locked) return;
    if (selected.length > remainingAttachments) {
      setMediaError(`This question has room for ${remainingAttachments} more ${remainingAttachments === 1 ? 'file' : 'files'}.`);
      return;
    }
    const invalid = selected.find(({ size }) => !size || size > maxQuestionMediaBytes);
    if (invalid) {
      setMediaError(`${invalid.name} must be between 1 byte and 100 MB.`);
      return;
    }
    setMediaError('');
    try {
      for (const [index, file] of selected.entries()) {
        setUploadBatch({ current: index + 1, total: selected.length });
        const uploaded = await uploadFile(file, { module: module.id, track: draft.track });
        if (!uploaded) {
          setMediaError(`Could not upload ${file.name}. ${index} of ${selected.length} files were added. Select the remaining files to retry.`);
          break;
        }
        attach(uploaded.id);
      }
    } finally {
      setUploadBatch(null);
    }
  }

  function toQuestion(status) {
    const details = { ...draft.details };
    const item = { ...draft, details, status, name: draft.name.trim(), mediaId: draft.attachmentIds[0] || null };
    delete item.attachments;
    if (objective) {
      const result = serializeQuestionGroups(groups);
      details.sections = result.sections;
      item.items = result.items;
    }
    if (format.promptList) details.prompts = prompts.map(({ editorId: _editorId, ...prompt }) => ({ ...prompt, text: prompt.text.trim() }));
    if (module.id === 'letter' || module.id === 'speaking-2') details.bullets = textLines(points);
    return item;
  }

  async function save(item) {
    setConfirmation(null);
    const success = await saveRecord('questions', item, `${item.status === 'Published' ? 'Published' : 'Saved draft'} · ${item.name}`);
    if (success) onSaved(item);
  }

  function requestSave(status) {
    const item = toQuestion(status);
    const problem = !item.name ? 'Enter a title.' : checkQuestion(item, module);
    setError(problem);
    if (problem) return;
    if (status === 'Published' || record.status === 'Published') setConfirmation(item);
    else void save(item);
  }

  return <section aria-labelledby="question-editor-title" className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-wide text-theme-primary">{format.label}</p>
        <h3 id="question-editor-title" tabIndex={-1} className="text-xl font-extrabold">{record.id ? 'Edit question' : 'Add question'}</h3>
      </div>
      <div className="flex flex-wrap gap-2">
        {!record.id && !preview && <button type="button" className="admin-button" onClick={useExample}
          disabled={locked || Boolean(draft.name || draft.body || draft.material || points || groups.some((group) => group.items.length) || prompts.some((prompt) => prompt.text))}>Use example</button>}
        <button type="button" className="admin-button" aria-pressed={preview} disabled={locked} onClick={() => setPreview(!preview)}>
          <Eye size={16} /> {preview ? 'Back to editor' : 'Preview'}
        </button>
        <button type="button" className="admin-button" aria-label="Close question editor" disabled={locked} onClick={onClose}><X size={16} /></button>
      </div>
    </header>
    {preview ? <PracticeQuestion item={{ ...toQuestion('Draft'), attachments }} skill={module.group} files={files} /> :
      <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
        <section className="admin-card space-y-4">
          <h4 className="font-extrabold">Question details</h4>
          <TextField label="Title" maxLength={150} value={draft.name} onChange={(name) => change({ name })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">Available to
              <select className="admin-field" value={draft.track} disabled={locked || module.tracks.length === 1} onChange={(event) => selectTrack(event.target.value)}>
                {moduleTracks(module).map((option) => <option key={option} value={option}>{option === 'Both' ? 'Academic and General Training' : option}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold">Difficulty
              <select className="admin-field" value={draft.difficulty} onChange={(event) => change({ difficulty: event.target.value })}>
                {difficulties.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>
          </div>
          <details className="rounded-xl border border-slate-200 px-4 py-3 dark:border-zinc-700">
            <summary className="cursor-pointer text-sm font-semibold">Reference and source</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {Object.entries(questionMetadataFields).map(([field, maxLength]) => <TextField key={field} label={field[0].toUpperCase() + field.slice(1)}
                maxLength={maxLength} value={draft[field]} onChange={(value) => change({ [field]: value })} />)}
            </div>
            {record.id?.startsWith('imp-') && <a className="admin-button mt-3" href={`/api/question-import/${record.id}/source`}>Download original JSON</a>}
          </details>
        </section>

        <section className="admin-card space-y-4">
          <h4 className="font-extrabold">{reading ? 'Passage and instructions' : listening ? 'Listening material' : writing ? 'Writing task' : format.label}</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            {objective && <NumberField label="First question number" min={1} max={40} value={draft.details.firstNumber}
              onChange={(firstNumber) => changeDetails({ firstNumber })} />}
            {(reading || listening || writing) && <NumberField label="Time limit (seconds)" max={7200} value={draft.details.timeSeconds}
              onChange={(timeSeconds) => changeDetails({ timeSeconds })} />}
            {writing && <NumberField label="Minimum words" min={1} max={2000} value={draft.details.minWords}
              onChange={(minWords) => changeDetails({ minWords })} />}
            {speaking && <NumberField label={format.promptList ? 'Default response time (seconds)' : 'Response time (seconds)'}
              min={1} max={600} value={draft.details.responseSeconds} onChange={(responseSeconds) => changeDetails({ responseSeconds })} />}
            {module.id === 'speaking-2' && <NumberField label="Preparation time (seconds)" max={300} value={draft.details.prepSeconds}
              onChange={(prepSeconds) => changeDetails({ prepSeconds })} />}
            {format.choices && <label className="text-sm font-semibold">{format.choiceLabel}
              <select className="admin-field" value={draft.details.variant || ''} onChange={(event) => changeDetails({ variant: event.target.value || undefined })}>
                <option value="">Select a type</option>
                {format.choices.map((choice) => <option key={choice}>{choice}</option>)}
              </select>
            </label>}
            {module.id === 'letter' && <TextField label="Letter recipient" value={draft.details.recipient} maxLength={200}
              onChange={(recipient) => changeDetails({ recipient })} />}
          </div>
          {module.id === 'speaking-3' && <label className="block text-sm font-semibold">Related Part 2 cue card
            <select className="admin-field" value={draft.details.relatedCueId || ''} onChange={(event) => {
              const cue = cueCards.find((entry) => entry.id === event.target.value);
              changeDetails({ relatedCueId: cue?.id, relatedCueTitle: cue?.name });
            }}>
              <option value="">{cueCards.length ? 'None selected' : 'No published cue cards in this track'}</option>
              {draft.details.relatedCueId && !cueCards.some((cue) => cue.id === draft.details.relatedCueId) &&
                <option value={draft.details.relatedCueId}>{draft.details.relatedCueTitle || 'Previously linked cue card'}</option>}
              {cueCards.map((cue) => <option key={cue.id} value={cue.id}>{cue.name}</option>)}
            </select>
          </label>}
          <TextField label={format.prompt} rows={writing ? 5 : 3} maxLength={12000} value={draft.body}
            onChange={(body) => change({ body })} />
          {(reading || listening || module.id === 'diagram') && <TextField label={materialLabel} rows={reading ? 12 : 6}
            maxLength={30000} value={draft.material} onChange={(material) => change({ material })} />}
          {(module.id === 'letter' || module.id === 'speaking-2') && <TextField
            label={module.id === 'letter' ? 'Points to cover (one per line)' : 'Cue points (one per line)'}
            rows={4} maxLength={6000} value={points} onChange={setPoints} />}
        </section>

        <section className="admin-card space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-extrabold">{listening ? 'Recording and visuals' : speaking ? 'Examiner media' : 'Task attachments'}</h4>
            <span className="text-sm text-slate-500 dark:text-zinc-400">{draft.attachmentIds.length} / {maxQuestionAttachments} files</span>
          </div>
          <QuestionMediaEditor attachments={attachments} availableFiles={availableFiles} remaining={remainingAttachments}
            targets={mediaTargets} disabled={locked} uploadDisabled={locked || !remainingAttachments || (!status.storage && !localPreview)}
            uploading={uploadBatch} error={mediaError} onUpload={upload}
            onAttach={(id) => { attach(id); setMediaError(''); }} onDetach={(id) => detach([id])} />
          {listening && <AttachmentSelect label="Main recording" value={draft.details.audioId} files={recordings} emptyLabel="Use the first recording"
            onChange={(audioId) => changeDetails({ audioId })} />}
        </section>

        {objective && <QuestionGroupsEditor groups={groups} firstNumber={draft.details.firstNumber} defaultType={format.defaultType}
          skill={module.group} attachments={attachments} onChange={setGroups} />}
        {format.promptList && <section className="admin-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-extrabold">{module.id === 'speaking-3' ? 'Follow-up questions' : 'Interview questions'}</h4>
            <button type="button" className="admin-button" disabled={prompts.length >= maxSpeakingPrompts}
              onClick={() => setPrompts([...prompts, newPrompt()])}><Plus size={15} /> Add prompt</button>
          </div>
          {prompts.map((prompt, index) => {
            const update = (fields) => setPrompts(prompts.map((entry, position) => position === index ? { ...entry, ...fields } : entry));
            return <fieldset key={prompt.editorId} className="min-w-0 space-y-3 rounded-xl border border-slate-200 p-3 sm:p-4 dark:border-zinc-700">
              <legend className="px-2 font-bold">Prompt {index + 1}</legend>
              <div className="flex justify-end">
                <OrderButtons label={`prompt ${index + 1}`} index={index} length={prompts.length}
                  onMove={(direction) => setPrompts(moveEntry(prompts, index, direction))}
                  onRemove={() => setPrompts(prompts.filter((_, position) => position !== index))} />
              </div>
              <TextField label="Spoken question" rows={2} maxLength={1500} value={prompt.text} onChange={(text) => update({ text })} />
              <div className="grid gap-3 sm:grid-cols-2">
                <AttachmentSelect label="Examiner clip" files={recordings} value={prompt.mediaId} onChange={(mediaId) => update({ mediaId })} />
                <NumberField label="Response time override (seconds)" min={1} max={600} value={prompt.seconds} onChange={(seconds) => update({ seconds })} />
              </div>
              <TextField label="Prompt transcript (optional)" rows={2} maxLength={3000} value={prompt.transcript}
                onChange={(transcript) => update({ transcript })} />
            </fieldset>;
          })}
        </section>}
        <details className="admin-card">
          <summary className="cursor-pointer font-bold">{objective ? 'Answer explanation' : 'Sample answer'}</summary>
          <div className="mt-3"><TextField label={objective ? 'Explanation (optional)' : 'Sample answer (optional)'} rows={4} maxLength={12000}
            value={draft.answer} onChange={(answer) => change({ answer })} /></div>
        </details>
        {error && <p role="alert" className="rounded-xl bg-rose-100 px-4 py-3 text-sm font-semibold text-rose-800">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="admin-primary" disabled={locked} onClick={() => requestSave('Published')}>
            {record.status === 'Published' ? 'Update published question' : 'Publish question'}
          </button>
          <button type="button" className="admin-button" disabled={locked} onClick={() => requestSave('Draft')}>
            {record.status === 'Published' ? 'Move to draft' : 'Save draft'}
          </button>
          <button type="button" className="admin-button" disabled={locked} onClick={onClose}>Cancel</button>
        </div>
      </form>}
    {confirmation && <AccountConfirmationDialog
      title={confirmation.status === 'Published' ? 'Publish this question?' : 'Move this question to draft?'}
      confirmLabel={confirmation.status === 'Published' ? 'Publish' : 'Move to draft'}
      description={confirmation.status === 'Published' ? 'This question will appear in student practice.' : 'This question will be hidden from students.'}
      onCancel={() => setConfirmation(null)} onConfirm={() => save(confirmation)} />}
  </section>;
}
