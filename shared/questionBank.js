import { checkQuestionDetails, maxExerciseItems } from './questionFormats.js';

export const difficulties = ['Easy', 'Medium', 'Hard'];
export const maxQuestionAttachments = 20;
export const maxQuestionMediaBytes = 100 * 1024 * 1024;
export const questionMetadataFields = { reference: 80, source: 120, book: 120, category: 120 };

export const exerciseTypes = {
  short: { name: 'Short answer', input: 'text' },
  form: { name: 'Form completion', input: 'text' },
  notes: { name: 'Notes completion', input: 'text' },
  sentence: { name: 'Sentence completion', input: 'text' },
  summary: { name: 'Summary completion', input: 'text' },
  'summary-bank': { name: 'Summary completion (word bank)', input: 'select' },
  table: { name: 'Table completion', input: 'text' },
  flow: { name: 'Flow-chart completion', input: 'text' },
  diagram: { name: 'Diagram labelling', input: 'text' },
  single: { name: 'Multiple choice (one answer)' },
  multiple: { name: 'Multiple choice (multiple answers)' },
  matching: { name: 'Matching', input: 'select' },
  map: { name: 'Map or plan labelling', input: 'select' },
  headings: { name: 'Matching headings', input: 'select' },
  information: { name: 'Matching information', input: 'select' },
  features: { name: 'Matching features', input: 'select' },
  endings: { name: 'Matching sentence endings', input: 'select' },
  tfng: { name: 'True / False / Not Given', options: ['True', 'False', 'Not Given'] },
  ynng: { name: 'Yes / No / Not Given', options: ['Yes', 'No', 'Not Given'] },
};

export function exerciseOptions(item) {
  return exerciseTypes[item.type]?.options || item.options || [];
}

export function typesForSkill(skill) {
  if (skill === 'reading') return Object.keys(exerciseTypes);
  if (skill === 'listening') return ['form', 'notes', 'sentence', 'summary', 'table', 'flow', 'diagram', 'map', 'single', 'multiple', 'matching', 'short'];
  return ['short', 'sentence', 'single', 'multiple', 'matching'];
}

export function answerSlots(item) {
  return item.type === 'multiple' ? item.choiceCount || Math.max(2, item.answers.length) : 1;
}

export function usesExercises(skill) {
  return ['listening', 'reading', 'tools'].includes(skill);
}

export function checkQuestion(question, module) {
  if (!module) return 'Choose an IELTS module.';
  const tracks = module.tracks.length === 1 ? module.tracks : ['Both', ...module.tracks];
  if (question.track !== undefined && !tracks.includes(question.track)) return 'Choose a track available for this module.';
  if (question.difficulty !== undefined && !difficulties.includes(question.difficulty)) return 'Choose a difficulty.';
  for (const [field, limit] of Object.entries(questionMetadataFields)) {
    if (question[field] !== undefined && (typeof question[field] !== 'string' || question[field].length > limit)) {
      return `Check the question ${field}.`;
    }
  }
  const attachmentId = (id) => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id);
  if ((question.mediaId != null && !attachmentId(question.mediaId)) ||
      (question.attachmentIds !== undefined && (!Array.isArray(question.attachmentIds) ||
        question.attachmentIds.length > maxQuestionAttachments || question.attachmentIds.some((id) => !attachmentId(id)) ||
        new Set([question.mediaId, ...question.attachmentIds].filter(Boolean)).size > maxQuestionAttachments))) {
    return 'Check the question attachments.';
  }
  for (const [field, limit] of Object.entries({ body: 12000, answer: 12000, material: 30000 })) {
    const value = question[field];
    if (value !== undefined && (typeof value !== 'string' || value.length > limit)) return 'Check the length of the question text.';
  }
  const publishing = question.status === 'Published' && !question.deleted;
  if (publishing && !question.body?.trim() && !(question.details?.sections?.length || question.details?.prompts?.length)) {
    return 'Enter the task prompt or instructions before publishing.';
  }
  const items = question.items === undefined ? [] : question.items;
  const types = typesForSkill(module.group);
  if (!Array.isArray(items) || items.length > maxExerciseItems || (items.length && !usesExercises(module.group))) {
    return 'Check the exercises for this module. Each set supports up to 40 items.';
  }
  for (const [index, item] of items.entries()) {
    const prefix = `Item ${index + 1}`;
    if (!item || !types.includes(item.type) || typeof item.prompt !== 'string' ||
        item.prompt.length > 1500 || !Array.isArray(item.options) || !Array.isArray(item.answers) ||
        item.options.length > 12 || item.answers.length > 12 ||
        [...item.options, ...item.answers].some((entry) => typeof entry !== 'string' || entry.length > 350)) {
      return `${prefix} has an invalid question type or content.`;
    }
    if ((item.choiceCount !== undefined && (item.type !== 'multiple' || !Number.isInteger(item.choiceCount) ||
        item.choiceCount < 2 || item.choiceCount > 12)) ||
        (item.audioStart !== undefined && (module.group !== 'listening' || !Number.isFinite(item.audioStart) ||
          item.audioStart < 0 || item.audioStart > 7200))) return `${prefix} has an invalid answer count or audio timestamp.`;
    if (!publishing) continue;
    if (!item.prompt.trim() || !item.answers.length || item.answers.some((entry) => !entry.trim())) {
      return `${prefix} needs a prompt and answer key before publishing.`;
    }
    if (exerciseTypes[item.type].input === 'text') continue;
    const options = exerciseOptions(item);
    if (options.length < 2 || options.some((option) => !option.trim()) || new Set(options).size !== options.length) {
      return `${prefix} needs at least two different choices.`;
    }
    if (!item.answers.every((answer) => options.includes(answer)) ||
        new Set(item.answers).size !== item.answers.length ||
        item.answers.length !== answerSlots(item)) {
      return `${prefix} needs the correct number of answers selected.`;
    }
  }
  const detailError = checkQuestionDetails(question, module, publishing, items.reduce((total, item) => total + answerSlots(item), 0));
  if (detailError) return detailError;
  let offset = 0;
  for (const [index, section] of (question.details?.sections || []).entries()) {
    if (section.type !== undefined && (!types.includes(section.type) ||
        items.slice(offset, offset + section.count).some((item) => item.type !== section.type))) {
      return `Check the question format for group ${index + 1}.`;
    }
    offset += section.count;
  }
  return '';
}

export function checkAnswer(item, response) {
  if (exerciseTypes[item.type]?.input === 'text') {
    const normalize = (text) => text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
    return item.answers.some((answer) => normalize(answer) === normalize(response || ''));
  }
  if (item.type === 'multiple') {
    return Array.isArray(response) && response.length === item.answers.length &&
      item.answers.every((answer) => response.includes(answer));
  }
  return item.answers[0] === response;
}

export function correctSlots(item, response) {
  if (item.type !== 'multiple') return Number(checkAnswer(item, response));
  return Array.isArray(response) ? item.answers.filter((answer) => response.includes(answer)).length : 0;
}
