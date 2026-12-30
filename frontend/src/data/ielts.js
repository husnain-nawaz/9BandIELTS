import { BookOpen, Headphones, Mic, PenLine } from 'lucide-react';

export const tracks = ['Academic', 'General Training'];

export const skills = [
  {
    id: 'listening',
    name: 'Listening',
    Icon: Headphones,
    summary: 'Follow conversations and pick out the details that matter.',
    title: 'Listen for details',
    minutes: 10,
    steps: [
      'Choose a short English podcast or interview you already have.',
      'Listen once without pausing. Note the topic and two details such as dates or places.',
      'Play it again and check the exact words. Mark any detail you missed.',
    ],
  },
  {
    id: 'reading',
    name: 'Reading',
    Icon: BookOpen,
    summary: 'Find key ideas and build your reading speed.',
    title: 'Skim, then scan',
    minutes: 15,
    steps: [
      'Pick a short article about science, society or the environment.',
      'Skim the headings and opening sentences. Summarise the main idea in a sentence.',
      'Scan for three facts and underline the words that helped you find them.',
    ],
    general: [
      'Find a public notice, timetable or workplace guide.',
      'Skim it to identify its purpose and intended audience.',
      'Scan for deadlines, costs and exceptions. Note where each appears.',
    ],
  },
  {
    id: 'writing',
    name: 'Writing',
    Icon: PenLine,
    summary: 'Organise your ideas and write with clarity.',
    title: 'Plan a Task 1 response',
    minutes: 20,
    steps: [
      'Choose a chart or table you already have and identify what it compares.',
      'Write a one-sentence overview of the most important trends.',
      'Group similar figures into two paragraphs. Check units and verb tenses.',
    ],
    general: [
      'Choose a situation where you would need to write a letter.',
      'Decide who will read it and select a suitable greeting and tone.',
      'State your purpose, cover three details and end with a clear next step.',
    ],
  },
  {
    id: 'speaking',
    name: 'Speaking',
    Icon: Mic,
    summary: 'Speak more fluently and express your ideas with confidence.',
    title: 'Build a longer answer',
    minutes: 10,
    steps: [
      'Choose a familiar person, place or experience. Take one minute to jot down keywords.',
      'Speak for up to two minutes. Use one specific example to develop your idea.',
      'Repeat the exercise, replacing long pauses with natural transitions.',
    ],
  },
];

export const faq = [
  { question: 'Which IELTS track should I choose?', answer: 'Academic is often used for higher education and professional registration. General Training is often used for work and migration. Check which track your institution or programme requires.' },
  { question: 'How do I start a practice session?', answer: 'Choose your track, open a skill and start the timer. Follow the study steps with your own materials. You can take notes and mark the session complete when you finish.' },
  { question: 'Where is my progress saved?', answer: 'This preview keeps your target band, notes and completed sessions in this browser on this device. Each track has its own progress.' },
  { question: 'Will I receive an IELTS band score?', answer: 'The band on your dashboard is your personal target. This preview offers self-guided study and tracks completed sessions.' },
];
