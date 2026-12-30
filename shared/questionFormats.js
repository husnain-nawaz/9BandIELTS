const diagramTypes = ['Bar chart', 'Line graph', 'Pie chart', 'Table', 'Process diagram', 'Map', 'Mixed charts'];
const letterTones = ['Formal', 'Semi-formal', 'Informal'];
const essayTypes = ['Opinion', 'Discuss both views', 'Advantages and disadvantages', 'Problems and solutions', 'Two-part question'];
const listening = (part, label, type) => ({
  label, prompt: 'Set instructions', firstNumber: (part - 1) * 10 + 1, defaultType: type,
});
const reading = (label, type) => ({
  label, prompt: 'Set instructions', firstNumber: 1, timeSeconds: 1200, defaultType: type,
});

const formats = {
  'listening-1': listening(1, 'Everyday conversation', 'form'),
  'listening-2': listening(2, 'Everyday monologue', 'map'),
  'listening-3': listening(3, 'Academic discussion', 'single'),
  'listening-4': listening(4, 'Academic monologue', 'notes'),
  'reading-academic': reading('Academic passage', 'headings'),
  'reading-general': reading('General Training text', 'tfng'),
  diagram: { label: 'Visual report', prompt: 'Writing instructions', timeSeconds: 1200, minWords: 150, choices: diagramTypes, choiceLabel: 'Visual type' },
  letter: { label: 'Letter', prompt: 'Letter scenario', timeSeconds: 1200, minWords: 150, choices: letterTones, choiceLabel: 'Letter tone' },
  essay: { label: 'Essay', prompt: 'Essay question', timeSeconds: 2400, minWords: 250, choices: essayTypes, choiceLabel: 'Essay type' },
  'speaking-1': { label: 'Interview', prompt: 'Topic introduction', responseSeconds: 45, promptList: true },
  'speaking-2': { label: 'Cue card', prompt: 'Cue card topic', prepSeconds: 60, responseSeconds: 120 },
  'speaking-3': { label: 'Follow-up discussion', prompt: 'Discussion introduction', responseSeconds: 45, promptList: true },
  vocabulary: { label: 'Vocabulary exercise', prompt: 'Instructions', firstNumber: 1, defaultType: 'sentence' },
  grammar: { label: 'Grammar exercise', prompt: 'Instructions', firstNumber: 1, defaultType: 'sentence' },
};

export const maxExerciseItems = 40;
export const maxExerciseSections = 20;
export const maxSpeakingPrompts = 20;

export function questionFormat(moduleId) {
  return Object.hasOwn(formats, moduleId) ? formats[moduleId] : undefined;
}

export function defaultQuestionDetails(moduleId) {
  const format = questionFormat(moduleId);
  if (!format) return {};
  const { firstNumber, timeSeconds, minWords, prepSeconds, responseSeconds } = format;
  return Object.fromEntries(Object.entries({ firstNumber, timeSeconds, minWords, prepSeconds, responseSeconds })
    .filter(([, value]) => value !== undefined));
}

function isText(value, max) {
  return typeof value === 'string' && value.length <= max;
}

function isNumber(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function checkQuestionDetails(question, module, publishing, slots) {
  const { details } = question;
  if (details === undefined) return '';
  const format = questionFormat(module.id);
  if (!details || typeof details !== 'object' || Array.isArray(details) || !format) {
    return 'Check the settings for this question format.';
  }

  const numberFields = { firstNumber: [1, 40], timeSeconds: [0, 7200], minWords: [1, 2000], prepSeconds: [0, 300], responseSeconds: [1, 600] };
  if (Object.entries(numberFields).some(([key, range]) => details[key] !== undefined && !isNumber(details[key], ...range))) {
    return 'Check the question numbering, time limits and word target.';
  }
  if (details.variant && !format.choices?.includes(details.variant)) return 'Choose a format for this writing task.';
  if (details.recipient !== undefined && !isText(details.recipient, 200)) return 'Check the letter recipient.';
  if (details.bullets !== undefined && (!Array.isArray(details.bullets) || details.bullets.length > 12 ||
      details.bullets.some((bullet) => !isText(bullet, 500)))) return 'Use up to 12 short bullet points.';
  if (details.relatedCueId !== undefined && !/^[a-zA-Z0-9-]{1,80}$/.test(details.relatedCueId)) return 'Choose a valid related cue card.';
  if (details.relatedCueTitle !== undefined && !isText(details.relatedCueTitle, 150)) return 'Check the related cue card title.';
  if (details.audioId && (module.group !== 'listening' || !question.attachmentIds?.includes(details.audioId))) return 'Choose an attached recording.';
  if (publishing && module.group === 'reading' && !question.material?.trim()) return 'Enter the reading passage before publishing.';

  if (details.prompts !== undefined) {
    if (!format.promptList || !Array.isArray(details.prompts) || details.prompts.length > maxSpeakingPrompts) {
      return 'Use up to 20 prompts for an interview or discussion.';
    }
    for (const [index, prompt] of details.prompts.entries()) {
      if (!prompt || !isText(prompt.text, 1500) || (publishing && !prompt.text.trim())) {
        return `Enter the spoken question for prompt ${index + 1}.`;
      }
      if ((prompt.transcript !== undefined && !isText(prompt.transcript, 3000)) ||
          (prompt.seconds !== undefined && !isNumber(prompt.seconds, 1, 600)) ||
          (prompt.mediaId && !question.attachmentIds?.includes(prompt.mediaId))) {
        return `Check the response time and media for prompt ${index + 1}.`;
      }
    }
    if (publishing && !details.prompts.length) return 'Add at least one speaking prompt before publishing.';
  }

  if (details.sections !== undefined) {
    if (!format.firstNumber || !Array.isArray(details.sections) || details.sections.length > maxExerciseSections) {
      return 'Use up to 20 question groups for this module.';
    }
    let total = 0;
    for (const [index, section] of details.sections.entries()) {
      if (!section || !isText(section.title, 150) || !isText(section.instructions, 4000) ||
          !isNumber(section.count, 0, maxExerciseItems) ||
          (section.wordLimit !== undefined && !isNumber(section.wordLimit, 0, 12)) ||
          (section.allowNumber !== undefined && typeof section.allowNumber !== 'boolean') ||
          (section.mediaId && !question.attachmentIds?.includes(section.mediaId)) ||
          (section.choices !== undefined && (!Array.isArray(section.choices) || section.choices.length > 12 ||
            section.choices.some((choice) => !isText(choice, 350))))) {
        return `Check the instructions, choices and media for group ${index + 1}.`;
      }
      if (publishing && !section.count) return `Add at least one question to group ${index + 1} or remove the group.`;
      total += section.count;
    }
    if (total !== (question.items?.length || 0)) return 'The groups must contain all the questions in the set.';
    if (publishing && !total) return 'Add at least one question before publishing.';
    if (publishing && (details.firstNumber || 1) + slots - 1 > 40) return 'The final answer number must be 40 or lower.';
  }
  return '';
}

export function numberedExerciseGroups(item, slots) {
  const questions = item.items || [];
  const sections = item.details?.sections || (questions.length ? [{ count: questions.length }] : []);
  let offset = 0;
  let number = item.details?.firstNumber || 1;
  return sections.map((section) => ({
    ...section,
    items: questions.slice(offset, offset + section.count).map((question) => {
      const first = number;
      number += slots(question);
      return { question, index: offset++, first, last: number - 1 };
    }),
  }));
}
