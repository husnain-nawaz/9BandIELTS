const examples = {
  'listening-1': ['Booking a repair', 'Write the day and time for the appointment.', 'Thanks for calling. We can send someone on Thursday at half past three.', 'What day is the appointment?', 'Thursday'],
  'listening-2': ['A community garden tour', 'Listen to the introduction and complete the note.', 'The tool shed is behind the greenhouse. You can borrow gloves at the front desk.', 'What is behind the greenhouse?', 'tool shed'],
  'listening-3': ['Planning a class project', 'Listen to two students planning their work.', 'Maya: I can interview the volunteers. Ben: In that case, I’ll prepare the survey.', 'What will Ben prepare?', 'survey'],
  'listening-4': ['Keeping streets cool', 'Listen to the short talk and complete the sentence.', 'Trees cool a street in two ways. Their leaves provide shade, and water evaporates from the leaves.', 'What do the leaves provide?', 'shade'],
  'reading-academic': ['Nocturnal pollinators', 'Read the passage and answer the question.', 'Moths visit many pale flowers after sunset. These flowers often release stronger scents at night, which helps insects find them in low light.', 'When do these flowers release stronger scents?', 'at night'],
  'reading-general': ['Library room bookings', 'Read the notice and answer the question.', 'Study rooms are free to book for up to two hours. Please check in at the library desk within ten minutes of your booking time.', 'How long can you book a room for?', 'two hours'],
  diagram: ['Bike hire by season', 'A city bike scheme recorded 18,000 hires in winter, 31,000 in spring, 46,000 in summer and 28,000 in autumn. Summarise the main features and make comparisons where relevant. Write at least 150 words.'],
  letter: ['A problem with a library booking', 'You booked a study room, but it was in use when you arrived. Write to the library manager. Explain why you booked the room, describe what happened and suggest a way to prevent the problem. Write at least 150 words.'],
  essay: ['Making streets safer for pedestrians', 'Some people think cities should give more road space to pedestrians. Others believe that keeping traffic moving is more important. Discuss both views and give your own opinion. Write at least 250 words.'],
  'speaking-1': ['Going to the library', 'How often do you visit a library?\nWhat do you usually do there?\nWould you like to use a library more often? Why?'],
  'speaking-2': ['A skill you learned recently', 'Describe a skill you learned recently.\n\nYou should say:\n• what the skill is\n• why you wanted to learn it\n• how you practised it\n\nand explain how you use it now.'],
  'speaking-3': ['Learning new skills', 'What makes a skill easier to learn as an adult?\nHow can workplaces encourage people to keep learning?\nDo people learn better on their own or in groups?'],
  vocabulary: ['Describing a change', 'Complete the sentence with a word that means went up.', '', 'Library visits ___ by 12% last year.', 'increased'],
  grammar: ['Past simple', 'Use the past simple form of the verb in brackets.', '', 'We ___ (visit) the exhibition last weekend.', 'visited'],
};

const section = (type, instructions, fields = {}) => ({ type, title: '', instructions, count: 1, ...fields });

const formatExamples = {
  'listening-1': {
    details: { sections: [section('form', 'Write one word for the appointment day.', { wordLimit: 1 })] },
    items: [{ type: 'form', prompt: 'Appointment day: ___', options: [], answers: ['Thursday'] }],
  },
  'listening-2': {
    details: { sections: [section('multiple', 'Choose two places mentioned in the tour.')] },
    items: [{ type: 'multiple', prompt: 'Which two places does the guide mention?', choiceCount: 2,
      options: ['Tool shed', 'Greenhouse', 'Car park', 'Café'], answers: ['Tool shed', 'Greenhouse'] }],
  },
  'listening-3': {
    details: { sections: [section('single', 'Choose one answer.')] },
    items: [{ type: 'single', prompt: 'What will Ben prepare?', options: ['A survey', 'An interview', 'A presentation'], answers: ['A survey'] }],
  },
  'listening-4': {
    details: { sections: [section('notes', 'Complete the notes with one word.', { wordLimit: 1 })] },
    items: [{ type: 'notes', prompt: 'Leaves cool streets by providing ___.', options: [], answers: ['shade'] }],
  },
  'reading-academic': {
    details: { sections: [section('headings', 'Choose the best heading for the paragraph.',
      { choices: ['How flowers attract insects at night', 'The colours of moth wings', 'Why insects avoid daylight'] })] },
    items: [{ type: 'headings', prompt: 'Paragraph A', options: ['How flowers attract insects at night', 'The colours of moth wings',
      'Why insects avoid daylight'], answers: ['How flowers attract insects at night'] }],
  },
  'reading-general': {
    details: { sections: [section('tfng', 'Decide whether the statement agrees with the notice.')] },
    items: [{ type: 'tfng', prompt: 'A study room can be reserved for three hours.', options: [], answers: ['False'] }],
  },
  diagram: { details: { variant: 'Bar chart' } },
  letter: {
    body: 'You booked a study room, but it was in use when you arrived. Write to the library manager.',
    details: { variant: 'Formal', recipient: 'The library manager', bullets: [
      'Explain why you booked the room.', 'Describe what happened.', 'Suggest a way to prevent the problem.',
    ] },
  },
  essay: { details: { variant: 'Discuss both views' } },
  'speaking-2': {
    body: 'Describe a skill you learned recently.',
    details: { bullets: ['What the skill is', 'Why you wanted to learn it', 'How you practised it', 'How you use it now'] },
  },
};

export function questionExample(moduleId) {
  const [name, body, material = '', prompt, answer] = examples[moduleId];
  return { name, body, material, items: prompt ? [{ type: 'short', prompt, options: [], answers: [answer] }] : [], ...formatExamples[moduleId] };
}
