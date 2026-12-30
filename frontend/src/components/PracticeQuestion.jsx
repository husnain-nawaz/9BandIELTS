import { useId, useState } from 'react';
import { checkAnswer, exerciseOptions } from '../../../shared/questionBank';

export default function PracticeQuestion({ item, skill, files = [] }) {
  const [responses, setResponses] = useState({});
  const [checked, setChecked] = useState(false);
  const [writing, setWriting] = useState('');
  const group = useId();
  const questions = item.items || [];
  const attached = item.attachments?.length ? item.attachments
    : item.mediaId ? [{ id: item.mediaId, mime: item.mediaType, name: item.mediaName }] : [];
  const correct = checked ? questions.filter((question, index) => checkAnswer(question, responses[index])).length : 0;

  function respond(index, value) {
    setResponses((previous) => ({ ...previous, [index]: value }));
    setChecked(false);
  }

  return <article className="work-card space-y-4">
    <h2>{item.name || 'Untitled question'}</h2>
    <p className="whitespace-pre-wrap">{item.body}</p>
    {skill === 'reading' && item.material && <div className="rounded-xl bg-theme-accent-soft p-4">
      <h3 className="font-bold">Reading passage</h3>
      <p className="whitespace-pre-wrap">{item.material}</p>
    </div>}
    {attached.map((file) => <Attachment key={file.id} file={{ ...file, ...files.find((entry) => entry.id === file.id) }} />)}

    {questions.length > 0 ? <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); setChecked(true); }}>
      {questions.map((question, index) => {
        const options = exerciseOptions(question);
        const response = responses[index];
        const multi = question.type === 'multiple';
        const chosen = multi && Array.isArray(response) ? response : [];
        return <fieldset key={index} className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-zinc-700">
          <legend className="px-2 font-semibold">{index + 1}. {question.prompt}</legend>
          {question.type === 'short' ? <input className="field" aria-label={`Answer ${index + 1}`}
            value={response || ''} onChange={(event) => respond(index, event.target.value)} />
            : options.map((option, position) => <label key={position} className="flex items-start gap-2">
              <input className="mt-1 accent-rose-600" type={multi ? 'checkbox' : 'radio'} name={`${group}-${index}`}
                checked={multi ? chosen.includes(option) : response === option}
                onChange={(event) => respond(index, multi
                  ? event.target.checked ? [...chosen, option] : chosen.filter((answer) => answer !== option)
                  : option)} />
              {option}
            </label>)}
          {checked && <p role="status">
            {checkAnswer(question, response) ? 'Correct' : `Answer key: ${question.answers.join(' / ')}`}
          </p>}
        </fieldset>;
      })}
      <button className="primary">Check answers</button>
      {checked && <p role="status" className="font-bold">{correct} of {questions.length} correct</p>}
    </form> : <label className="block">
      {skill === 'speaking' ? 'Speaking notes' : 'Your response'}
      <textarea className="field mt-2" rows={skill === 'writing' ? 8 : 4}
        value={writing} onChange={(event) => setWriting(event.target.value)} />
      {skill === 'writing' && <span className="mt-1 block text-sm">{writing.trim().split(/\s+/).filter(Boolean).length} words</span>}
    </label>}

    {skill === 'listening' && item.material && <details>
      <summary className="cursor-pointer font-semibold">Transcript</summary>
      <p className="whitespace-pre-wrap">{item.material}</p>
    </details>}
    {item.answer && <details>
      <summary className="cursor-pointer font-semibold">{questions.length ? 'Explanation' : 'Sample answer'}</summary>
      <p className="whitespace-pre-wrap">{item.answer}</p>
    </details>}
  </article>;
}

function Attachment({ file }) {
  const url = file.url || `/api/media/${file.id}`;
  const type = file.mime || '';
  const name = file.name || 'Download attachment';
  if (type.startsWith('audio/')) return <audio className="my-4 w-full" controls preload="metadata" src={url} />;
  if (type.startsWith('video/')) return <video className="my-4 max-h-96" controls preload="metadata" src={url} />;
  if (type.startsWith('image/')) return <img className="my-4 max-h-96" src={url} alt={name} />;
  return <a className="inline-link my-4" href={url} download={name}>{name}</a>;
}
