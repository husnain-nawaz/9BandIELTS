export const difficulties = ['Easy', 'Medium', 'Hard'];
export const maxQuestionAttachments = 20;
export const questionMetadataFields = { reference: 80, source: 120, book: 120, category: 120 };

export const exerciseTypes = {
  short: { name: 'Short answer' },
  single: { name: 'Multiple choice (one answer)' },
  multiple: { name: 'Multiple choice (multiple answers)' },
  matching: { name: 'Matching' },
  tfng: { name: 'True / False / Not Given', options: ['True', 'False', 'Not Given'] },
  ynng: { name: 'Yes / No / Not Given', options: ['Yes', 'No', 'Not Given'] },
};

export function exerciseOptions(item) {
  return exerciseTypes[item.type]?.options || item.options || [];
}

export function typesForSkill(skill) {
  if (skill === 'reading') return Object.keys(exerciseTypes);
  return ['short', 'single', 'multiple', 'matching'];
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
  if (publishing && !question.body?.trim()) return 'Enter the task prompt or instructions before publishing.';
  if (question.items === undefined) return '';
  if (!Array.isArray(question.items) || question.items.length > 40 || (question.items.length && !usesExercises(module.group))) {
    return 'Check the exercises for this module. Each set supports up to 40 items.';
  }
  for (const [index, item] of question.items.entries()) {
    const prefix = `Item ${index + 1}`;
    if (!item || !typesForSkill(module.group).includes(item.type) || typeof item.prompt !== 'string' ||
        item.prompt.length > 1500 || !Array.isArray(item.options) || !Array.isArray(item.answers) ||
        item.options.length > 12 || item.answers.length > 12 ||
        [...item.options, ...item.answers].some((entry) => typeof entry !== 'string' || entry.length > 350)) {
      return `${prefix} has an invalid question type or content.`;
    }
    if (!publishing) continue;
    if (!item.prompt.trim() || !item.answers.length || item.answers.some((entry) => !entry.trim())) {
      return `${prefix} needs a prompt and answer key before publishing.`;
    }
    if (item.type === 'short') continue;
    const options = exerciseOptions(item);
    if (options.length < 2 || options.some((option) => !option.trim()) || new Set(options).size !== options.length) {
      return `${prefix} needs at least two different choices.`;
    }
    if (!item.answers.every((answer) => options.includes(answer)) ||
        new Set(item.answers).size !== item.answers.length ||
        (item.type === 'multiple' ? item.answers.length < 2 : item.answers.length !== 1)) {
      return `${prefix} needs the correct number of answers selected.`;
    }
  }
  return '';
}

export function checkAnswer(item, response) {
  if (item.type === 'short') {
    const normalize = (text) => text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
    return item.answers.some((answer) => normalize(answer) === normalize(response || ''));
  }
  if (item.type === 'multiple') {
    return Array.isArray(response) && response.length === item.answers.length &&
      item.answers.every((answer) => response.includes(answer));
  }
  return item.answers[0] === response;
}
