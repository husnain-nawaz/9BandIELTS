import { useEffect, useId, useRef, useState } from 'react';
import { answerSlots, correctSlots, exerciseOptions, exerciseTypes, usesExercises } from '../../../shared/questionBank';
import { defaultQuestionDetails, numberedExerciseGroups } from '../../../shared/questionFormats';

const panel = 'min-w-0 rounded-xl border border-slate-200 p-3 sm:p-4 dark:border-zinc-700';
const assessment = 'grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]';

function Timer({ label, seconds }) {
  const [remaining, setRemaining] = useState(seconds);
  const [deadline, setDeadline] = useState(null);
  useEffect(() => {
    if (!deadline) return undefined;
    const interval = setInterval(() => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(next);
      if (!next) setDeadline(null);
    }, 250);
    return () => clearInterval(interval);
  }, [deadline]);
  if (!seconds) return null;
  const clock = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-theme-accent-soft p-2 text-sm">
    <span className="font-semibold">{label}</span>
    <span role="timer" aria-label={label} className="tabular-nums">{clock}</span>
    <button type="button" className="secondary !min-h-9 !px-3 !py-1" disabled={!remaining && !deadline}
      onClick={() => {
        if (deadline) {
          setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
          setDeadline(null);
        } else setDeadline(Date.now() + remaining * 1000);
      }}>{deadline ? 'Pause' : 'Start'} {label.toLowerCase()}</button>
    <button type="button" className="secondary !min-h-9 !px-3 !py-1" onClick={() => { setDeadline(null); setRemaining(seconds); }}>Reset</button>
  </div>;
}

function Attachment({ file, player }) {
  const url = file.url || `/api/media/${file.id}`;
  const type = file.mime || '';
  const name = file.name || 'Download attachment';
  const Player = type.startsWith('audio/') ? 'audio' : type.startsWith('video/') ? 'video' : null;
  if (type.startsWith('image/')) return <img className="my-3 max-h-[32rem] max-w-full rounded-lg object-contain"
    src={url} alt={name} loading="lazy" decoding="async" />;
  const download = <a className="inline-link my-2 inline-block wrap-anywhere" href={file.url || `${url}?download=1`} download={name}>{name}</a>;
  if (!Player) return download;
  return <div className="my-3 min-w-0">
    <Player ref={player} className="max-h-96 w-full rounded-lg" aria-label={name} controls preload="none" src={url} />
    {download}
  </div>;
}

function Exercise({ entry, response, onResponse, checked, onSeek, sharedChoices }) {
  const { question, first, last } = entry;
  const id = useId();
  const input = exerciseTypes[question.type]?.input;
  const number = first === last ? first : `${first}–${last}`;
  const displayOptions = exerciseOptions(question);
  const multi = question.type === 'multiple';
  const chosen = multi && Array.isArray(response) ? response : [];
  const slots = answerSlots(question);
  const blank = input === 'text' && question.prompt.match(/^(.*?)_{3,}(.*)$/s);
  const field = <input className="field !w-auto max-w-full" aria-label={`Answer ${number}`} size="20"
    value={response || ''} onChange={(event) => onResponse(event.target.value)} />;
  const correct = checked ? correctSlots(question, response) : 0;
  return <fieldset id={`practice-${id}`} className={`${panel} space-y-2`}>
    <legend className="max-w-full px-1 text-sm font-bold wrap-anywhere">
      {number}. {blank ? 'Complete the text' : question.prompt || 'Question'}
    </legend>
    {input === 'text' ? (blank ? <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 whitespace-pre-wrap">
      <span>{blank[1]}</span>{field}<span>{blank[2]}</span>
    </div> : field) : input === 'select' ? <select className="field" aria-label={`Answer ${number}`}
      value={response || ''} onChange={(event) => onResponse(event.target.value)}>
      <option value="">Choose an answer</option>
      {displayOptions.map((option, index) => <option key={index} value={option}>
        {sharedChoices ? `${String.fromCharCode(65 + index)}. ` : ''}{option}
      </option>)}
    </select> : <>
      {multi && <p className="!my-1 text-sm">Choose {slots} answers.</p>}
      {displayOptions.map((option, position) => <label key={position} className="flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-theme-accent-soft">
        <input className="mt-1 shrink-0 accent-rose-600" type={multi ? 'checkbox' : 'radio'} name={id}
          checked={multi ? chosen.includes(option) : response === option}
          disabled={multi && chosen.length >= slots && !chosen.includes(option)}
          onChange={(event) => onResponse(multi
            ? event.target.checked ? [...chosen, option] : chosen.filter((answer) => answer !== option) : option)} />
        <span className="min-w-0 wrap-anywhere">{option}</span>
      </label>)}
    </>}
    {checked && <div className="flex flex-wrap items-center gap-2 text-sm">
      <span role="status" className="wrap-anywhere">{correct === slots ? 'Correct' : `Answer key: ${question.answers.join(multi ? ', ' : ' / ')}`}</span>
      {onSeek && question.audioStart !== undefined && <button type="button" className="secondary !min-h-9 !px-3 !py-1"
        onClick={() => onSeek(question.audioStart)}>Listen from here</button>}
    </div>}
  </fieldset>;
}

function ObjectivePractice({ item, skill, attachments, generalFiles, recording }) {
  const [responses, setResponses] = useState({});
  const [checked, setChecked] = useState(false);
  const player = useRef(null);
  const groups = numberedExerciseGroups(item, answerSlots);
  const questions = item.items || [];
  const available = questions.reduce((total, question) => total + answerSlots(question), 0);
  const score = checked ? questions.reduce((total, question, index) => total + correctSlots(question, responses[index]), 0) : 0;

  function seek(seconds) {
    const recordingElement = player.current;
    if (!recordingElement) return;
    recordingElement.currentTime = seconds;
    void recordingElement.play().catch(() => {});
  }

  const exercises = <form className="min-w-0 space-y-4" onSubmit={(event) => { event.preventDefault(); setChecked(true); }}>
    {groups.map((section, index) => {
      const first = section.items[0]?.first;
      const last = section.items.at(-1)?.last;
      const file = attachments.find((entry) => entry.id === section.mediaId);
      const showLimit = exerciseTypes[section.type]?.input === 'text' && (section.wordLimit > 0 || section.allowNumber);
      return <section key={index} className={`${panel} space-y-3`}>
        <h3 className="font-bold">{section.title || (first ? `Question${first === last ? '' : 's'} ${first}${first === last ? '' : `–${last}`}` : 'Question group')}</h3>
        {section.title && first && <span className="block text-xs font-medium">Questions {first === last ? first : `${first}–${last}`}</span>}
        {section.instructions && <p className="whitespace-pre-wrap">{section.instructions}</p>}
        {showLimit && <p className="!my-1">
          {section.wordLimit ? `Up to ${section.wordLimit} ${section.wordLimit === 1 ? 'word' : 'words'}${section.allowNumber ? ' and/or a number' : ''} per answer.` : 'Use a number for each answer.'}
        </p>}
        {file && <Attachment file={file} />}
        {section.choices?.length > 0 && <div className="rounded-lg bg-theme-accent-soft p-3">
          <h4 className="mb-2 text-sm font-bold">Choices</h4>
          {section.choices.map((choice, position) => <div key={position} className="wrap-anywhere text-sm">{String.fromCharCode(65 + position)}. {choice}</div>)}
        </div>}
        {section.items.map((entry) => <Exercise key={entry.index} entry={entry} response={responses[entry.index]}
          sharedChoices={Boolean(section.choices?.length)} checked={checked} onSeek={recording ? seek : undefined}
          onResponse={(value) => { setResponses((previous) => ({ ...previous, [entry.index]: value })); setChecked(false); }} />)}
      </section>;
    })}
    {questions.length > 0 && <div className="flex flex-wrap items-center gap-3">
      <button className="primary">Check answers</button>
      {checked && <p role="status" className="font-bold">{score} of {available} correct</p>}
    </div>}
  </form>;
  const material = <div className={`${panel} bg-theme-accent-soft`}>
    <h3 className="font-bold">Reading passage</h3>
    <p className="whitespace-pre-wrap">{item.material}</p>
    {generalFiles.map((file) => <Attachment key={file.id} file={file} />)}
  </div>;
  if (skill === 'reading') return <div className={assessment}>{material}{exercises}</div>;
  return <>
    {recording && <Attachment file={recording} player={player} />}
    {generalFiles.map((file) => <Attachment key={file.id} file={file} />)}
    {exercises}
  </>;
}

function WritingPractice({ item, details, attachments }) {
  const [writing, setWriting] = useState('');
  const words = writing.trim().split(/\s+/).filter(Boolean).length;
  return <div className={assessment}>
    <section className={panel}>
      <h3 className="font-bold">{details.variant || 'Writing task'}</h3>
      <p className="whitespace-pre-wrap">{item.body}</p>
      {details.recipient && <p>Recipient: {details.recipient}</p>}
      {details.bullets?.length > 0 && <ul className="list-disc space-y-1 pl-5">
        {details.bullets.map((bullet, index) => <li key={index}>{bullet}</li>)}
      </ul>}
      {attachments.map((file) => <Attachment key={file.id} file={file} />)}
      {item.material && <p className="whitespace-pre-wrap">{item.material}</p>}
    </section>
    <section className={panel}>
      <label className="block font-semibold">Your response
        <textarea className="field mt-2" rows={10} value={writing} onChange={(event) => setWriting(event.target.value)} />
      </label>
      <span className="mt-2 block text-sm tabular-nums">{words} {words === 1 ? 'word' : 'words'}{details.minWords ? ` · Target at least ${details.minWords}` : ''}</span>
    </section>
  </div>;
}

function SpeakingPractice({ item, details, attachments, generalFiles }) {
  const [active, setActive] = useState(0);
  const [notes, setNotes] = useState({});
  const prompts = details.prompts || [];
  const prompt = prompts[active];
  const media = attachments.find((file) => file.id === prompt?.mediaId);
  return <div className={`${panel} space-y-3`}>
    {details.relatedCueTitle && <p><strong>Cue card</strong> {details.relatedCueTitle}</p>}
    {item.body && <p className="whitespace-pre-wrap">{item.body}</p>}
    {details.bullets?.length > 0 && <ul className="list-disc space-y-1 pl-5">
      {details.bullets.map((bullet, index) => <li key={index}>{bullet}</li>)}
    </ul>}
    {generalFiles.map((file) => <Attachment key={file.id} file={file} />)}
    {prompts.length > 0 && <div role="group" className="flex flex-wrap gap-2" aria-label="Speaking prompts">
      {prompts.map((_, index) => <button type="button" key={index} className={`${index === active ? 'primary' : 'secondary'} !min-h-10 !px-4`}
        aria-label={`Prompt ${index + 1}`} aria-pressed={index === active} onClick={() => setActive(index)}>{index + 1}</button>)}
    </div>}
    {prompt?.text && <h3 className="whitespace-pre-wrap font-bold">{prompt.text}</h3>}
    {media && <Attachment key={media.id} file={media} />}
    {prompt?.transcript && <details>
      <summary className="cursor-pointer font-semibold">Prompt transcript</summary>
      <p className="whitespace-pre-wrap">{prompt.transcript}</p>
    </details>}
    <Timer label="Preparation" seconds={details.prepSeconds} />
    <Timer key={active} label="Response timer" seconds={prompt?.seconds || details.responseSeconds} />
    <label className="block font-semibold">Speaking notes
      <textarea className="field mt-2" rows={4} value={notes[active] || ''}
        onChange={(event) => setNotes({ ...notes, [active]: event.target.value })} />
    </label>
  </div>;
}

export default function PracticeQuestion({ item, skill, files = [] }) {
  const details = { ...defaultQuestionDetails(item.module), ...item.details };
  const attached = item.attachments?.length ? item.attachments
    : item.mediaId ? [{ id: item.mediaId, mime: item.mediaType, name: item.mediaName }] : [];
  const attachments = attached.map((file) => ({ ...file, ...files.find((entry) => entry.id === file.id) }));
  const recording = skill === 'listening' && (attachments.find((file) => file.id === details.audioId) ||
    attachments.find((file) => /^(audio|video)\//.test(file.mime || '')));
  const grouped = new Set([...(details.sections || []), ...(details.prompts || [])].map((entry) => entry.mediaId));
  const generalFiles = attachments.filter((file) => file.id !== recording?.id && !grouped.has(file.id));
  const objective = usesExercises(skill);

  return <article className="work-card min-w-0 space-y-4">
    <h2 className="wrap-anywhere">{item.name || 'Untitled question'}</h2>
    {objective && item.body && <p className="whitespace-pre-wrap">{item.body}</p>}
    <Timer label="Time limit" seconds={details.timeSeconds} />
    {objective && <ObjectivePractice item={{ ...item, details }} skill={skill} attachments={attachments} generalFiles={generalFiles}
      recording={recording} />}
    {skill === 'writing' && <WritingPractice item={item} details={details} attachments={attachments} />}
    {skill === 'speaking' && <SpeakingPractice item={item} details={details} attachments={attachments} generalFiles={generalFiles} />}
    {skill === 'listening' && item.material && <details>
      <summary className="cursor-pointer font-semibold">Transcript</summary>
      <p className="whitespace-pre-wrap">{item.material}</p>
    </details>}
    {item.answer && <details>
      <summary className="cursor-pointer font-semibold">{objective ? 'Explanation' : 'Sample answer'}</summary>
      <p className="whitespace-pre-wrap">{item.answer}</p>
    </details>}
  </article>;
}
