export const initialSite = {
  accent: 'Light red',
  intro: 'Build confidence in Listening, Reading, Writing and Speaking with guided practice for IELTS Academic and General Training.',
  seoTitle: '9BandIELTS | IELTS preparation',
  description: 'Prepare for IELTS Academic and General Training with a personal study plan and four focused skill sessions.',
  aiMode: 'Off',
};

export const initialRecords = {
  users: [
    { id: '1', name: 'Amina Ali', email: 'amina@example.com', role: '', status: 'Active' },
    { id: '2', name: 'Sam Khan', email: 'sam@example.com', role: '3', status: 'Active' },
  ],
  roles: [{ id: '3', name: 'Tutor', permissions: ['users', 'blog', 'support'] }],
  blog: [
    { id: '4', name: 'A simple way to review your reading', status: 'Published', body: 'After reading, close the article and write down its main idea. Reopen it and find the sentence that best supports your summary. Compare your wording with the original to spot useful paraphrases.' },
    { id: '5', name: 'Make a speaking diary', status: 'Published', body: 'Spend two minutes each evening describing one event from your day. Keep a list of words you wanted to use but couldn’t remember. Use them in your next session.' },
  ],
  support: [{ id: '6', name: 'Changing my study plan', email: 'amina@example.com', body: 'Where can I change my target band?', status: 'Open' }],
};
