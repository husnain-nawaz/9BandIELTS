import { useId } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { answerSlots, exerciseTypes, maxQuestionAttachments, typesForSkill } from '../../shared/questionBank';
import { maxExerciseItems, maxExerciseSections, numberedExerciseGroups } from '../../shared/questionFormats';

const emptyItem = (type) => ({
  editorId: crypto.randomUUID(), type, prompt: '', options: exerciseTypes[type].input === 'text' || exerciseTypes[type].options
    ? [] : ['', '', ''], answers: [], ...(type === 'multiple' ? { choiceCount: 2 } : {}),
});

export function createGroup(type, fields = {}) {
  return { title: '', instructions: '', choices: [], ...fields, type, editorId: crypto.randomUUID() };
}

export function loadQuestionGroups(record, defaultType) {
  const items = (record.items || []).map((item) => ({ ...item, editorId: crypto.randomUUID() }));
  if (record.details?.sections?.length) {
    let offset = 0;
    return record.details.sections.map(({ count, ...section }) => {
      const entries = items.slice(offset, offset + count);
      offset += count;
      return createGroup(section.type || entries[0]?.type || defaultType, { ...section, items: entries });
    });
  }
  const groups = [];
  for (const item of items) {
    if (groups.at(-1)?.type !== item.type) groups.push(createGroup(item.type, { items: [] }));
    groups.at(-1).items.push(item);
  }
  return groups.length ? groups : [createGroup(defaultType, { items: [] })];
}

export function serializeQuestionGroups(groups) {
  const cleaned = (entries) => entries.map((entry) => entry.trim()).filter(Boolean);
  return {
    sections: groups.map(({ type, title, instructions, items, choices, mediaId, wordLimit, allowNumber }) => ({
      type, title: title.trim(), instructions: instructions.trim(), count: items.length,
      choices: cleaned(choices), mediaId, wordLimit, allowNumber,
    })),
    items: groups.flatMap((group) => group.items.map(({ editorId: _editorId, ...item }) => ({
      ...item, prompt: item.prompt.trim(),
      options: cleaned(exerciseTypes[item.type].input === 'select' && group.choices.some((choice) => choice.trim()) ? group.choices : item.options),
      answers: cleaned(item.answers),
    }))),
  };
}

export function moveEntry(entries, index, direction) {
  const next = [...entries];
  [next[index], next[index + direction]] = [next[index + direction], next[index]];
  return next;
}

export function OrderButtons({ index, length, label, onMove, onRemove }) {
  return <div className="flex shrink-0 gap-1">
    <button type="button" className="admin-button" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp size={15} /></button>
    <button type="button" className="admin-button" aria-label={`Move ${label} down`} disabled={index === length - 1} onClick={() => onMove(1)}><ArrowDown size={15} /></button>
    <button type="button" className="admin-button" aria-label={`Remove ${label}`} onClick={onRemove}><Trash2 size={15} /></button>
  </div>;
}

export function AttachmentSelect({ label, value, onChange, files, emptyLabel = 'None selected' }) {
  const id = useId();
  return <div className="min-w-0">
    <label className="block text-sm font-semibold" htmlFor={id}>{label}</label>
    <select id={id} className="admin-field mt-2" value={value || ''} onChange={(event) => onChange(event.target.value || undefined)}>
      <option value="">{files.length ? emptyLabel : 'Attach a compatible file first'}</option>
      {files.slice(0, maxQuestionAttachments).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </select>
  </div>;
}

function ExerciseEditor({ item, number, onChange, sharedChoices, listening, controls }) {
  const format = exerciseTypes[item.type];
  const multi = item.type === 'multiple';
  const choices = format.options || (sharedChoices.length ? sharedChoices : item.options);
  const custom = !format.options && !sharedChoices.length;

  function updateChoice(position, value) {
    const previous = item.options[position];
    onChange({
      options: item.options.map((choice, index) => index === position ? value : choice),
      answers: item.answers.map((answer) => answer === previous ? value : answer),
    });
  }

  return <section aria-label={`Question ${number}`} className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4 dark:border-zinc-700 dark:bg-zinc-900">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h5 className="font-bold">Question {number}</h5>{controls}
    </div>
    <label className="block text-sm font-semibold">Question text
      <textarea className="admin-field" rows={2} maxLength={1500} value={item.prompt}
        placeholder={format.input === 'text' && item.type !== 'short' ? 'Write ___ where the answer goes' : undefined}
        onChange={(event) => onChange({ prompt: event.target.value })} />
    </label>
    {format.input === 'text' ? <label className="block text-sm font-semibold">Accepted answers (one per line)
      <textarea className="admin-field" rows={2} maxLength={4200} value={item.answers.join('\n')}
        onChange={(event) => onChange({ answers: event.target.value.split('\n') })} />
    </label> : <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold">{multi ? 'Mark the correct choices' : 'Mark the correct choice'}</legend>
      {multi && <label className="mb-2 block w-fit text-sm">Number of answers to select
        <select className="admin-field" value={answerSlots(item)} onChange={(event) => onChange({ choiceCount: Number(event.target.value) })}>
          {Array.from({ length: 11 }, (_, index) => <option key={index + 2}>{index + 2}</option>)}
        </select>
      </label>}
      {choices.map((choice, index) => <div key={index} className="flex min-w-0 items-center gap-2">
        <input className="shrink-0 accent-rose-600" type={multi ? 'checkbox' : 'radio'} name={`answer-${item.editorId}`}
          aria-label={`Mark choice ${index + 1} correct`} disabled={!choice.trim()} checked={Boolean(choice && item.answers.includes(choice))}
          onChange={(event) => onChange({ answers: !multi ? [choice] : event.target.checked ? [...item.answers, choice] : item.answers.filter((answer) => answer !== choice) })} />
        {custom ? <>
          <input className="admin-field min-w-0" aria-label={`Choice ${index + 1}`} placeholder={`Choice ${index + 1}`} maxLength={350}
            value={choice} onChange={(event) => updateChoice(index, event.target.value)} />
          <button type="button" className="admin-button shrink-0" disabled={item.options.length <= 2} aria-label={`Remove choice ${index + 1}`}
            onClick={() => onChange({ options: item.options.filter((_, position) => position !== index), answers: item.answers.filter((answer) => answer !== choice) })}><Trash2 size={15} /></button>
        </> : <span className="wrap-anywhere text-sm">{choice}</span>}
      </div>)}
      {custom && <button type="button" className="admin-button" disabled={item.options.length >= 12}
        onClick={() => onChange({ options: [...item.options, ''] })}><Plus size={15} /> Add choice</button>}
    </fieldset>}
    {listening && <label className="block max-w-56 text-sm font-semibold">Review audio position (seconds)
      <input type="number" min="0" max="7200" step="0.1" className="admin-field" placeholder="Optional" value={item.audioStart ?? ''}
        onChange={(event) => onChange({ audioStart: event.target.value === '' ? undefined : Number(event.target.value) })} />
    </label>}
  </section>;
}

export default function QuestionGroupsEditor({ groups, firstNumber, defaultType, skill, attachments, onChange }) {
  const items = groups.flatMap((group) => group.items);
  const ranges = numberedExerciseGroups({ items, details: {
    firstNumber, sections: groups.map((group) => ({ count: group.items.length })),
  } }, answerSlots);
  return <section className="admin-card space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="font-extrabold">Question groups and answer keys</h3>
      <button type="button" className="admin-button" disabled={groups.length >= maxExerciseSections}
        onClick={() => onChange([...groups, createGroup(defaultType, { items: [] })])}><Plus size={16} /> Add group</button>
    </div>
    {groups.map((group, index) => {
      const format = exerciseTypes[group.type];
      const choiceBank = format.input === 'select';
      const sharedChoices = choiceBank ? group.choices.filter((choice) => choice.trim()) : [];
      const label = `group ${index + 1}`;
      function update(fields) {
        onChange(groups.map((entry, position) => position === index ? { ...entry, ...fields } : entry));
      }
      return <fieldset key={group.editorId} className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-5 dark:border-zinc-700 dark:bg-zinc-800/40">
        <legend className="px-2 font-bold">Group {index + 1}</legend>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <label className="min-w-0 flex-1 text-sm font-semibold">Question format
            <select className="admin-field" value={group.type}
              onChange={(event) => update({ type: event.target.value, choices: [], items: group.items.map((item) => ({
                ...emptyItem(event.target.value), editorId: item.editorId, prompt: item.prompt, audioStart: item.audioStart,
              })) })}>
              {typesForSkill(skill).map((type) => <option key={type} value={type}>{exerciseTypes[type].name}</option>)}
            </select>
          </label>
          <OrderButtons index={index} length={groups.length} label={label} onMove={(direction) => onChange(moveEntry(groups, index, direction))}
            onRemove={() => onChange(groups.filter((_, position) => position !== index))} />
        </div>
        <label className="block text-sm font-semibold">Group title
          <input className="admin-field" maxLength={150} value={group.title} onChange={(event) => update({ title: event.target.value })} />
        </label>
        <label className="block text-sm font-semibold">Group instructions
          <textarea className="admin-field" rows={2} maxLength={4000} value={group.instructions} onChange={(event) => update({ instructions: event.target.value })} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <AttachmentSelect label="Group visual or document" value={group.mediaId} onChange={(mediaId) => update({ mediaId })}
            files={attachments.filter(({ mime }) => mime?.startsWith('image/') || mime === 'application/pdf')} />
          {format.input === 'text' && <div className="space-y-2">
            <label className="block text-sm font-semibold">Word limit per answer
              <input className="admin-field" type="number" min="0" max="12" value={group.wordLimit ?? ''} placeholder="Optional"
                onChange={(event) => update({ wordLimit: event.target.value === '' ? undefined : Number(event.target.value) })} />
            </label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(group.allowNumber)}
              onChange={(event) => update({ allowNumber: event.target.checked })} /> Allow a number</label>
          </div>}
        </div>
        {choiceBank && <label className="block text-sm font-semibold">Shared choices (one per line)
          <textarea className="admin-field" rows={3} maxLength={4200} value={group.choices.join('\n')}
            placeholder="Add a shared list or enter choices on each question"
            onChange={(event) => update({ choices: event.target.value.split('\n') })} />
        </label>}
        {group.items.map((item, position) => {
          const { first, last } = ranges[index].items[position];
          const range = first === last ? first : `${first}–${last}`;
          return <ExerciseEditor key={item.editorId} item={item} number={range} listening={skill === 'listening'} sharedChoices={sharedChoices}
            onChange={(fields) => update({ items: group.items.map((entry, cursor) => position === cursor ? { ...entry, ...fields } : entry) })}
            controls={<OrderButtons index={position} length={group.items.length} label={`question ${range}`}
              onMove={(direction) => update({ items: moveEntry(group.items, position, direction) })}
              onRemove={() => update({ items: group.items.filter((_, cursor) => position !== cursor) })} />} />;
        })}
        <button type="button" className="admin-button" disabled={items.length >= maxExerciseItems}
          onClick={() => update({ items: [...group.items, emptyItem(group.type)] })}><Plus size={16} /> Add item</button>
      </fieldset>;
    })}
  </section>;
}
