import { createContext, useContext, useEffect, useState } from 'react';

export const DemoContext = createContext(null);
export const useDemo = () => useContext(DemoContext);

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

export const activeRecords = (records, key) => (records[key] || []).filter((row) => !row.deleted);
export const published = (records, key) => activeRecords(records, key).filter((row) => row.status === 'Published');

export function useLocalState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // The demo stays usable in memory when browser storage is disabled.
    }
  }, [key, value]);
  return [value, setValue];
}

export function useDemoState() {
  const [site, setSite] = useLocalState('9bandielts:site:v1', initialSite);
  const [records, setRecords] = useLocalState('9bandielts:records:v1', initialRecords);
  const [study, setStudy] = useLocalState('9bandielts:study:v1', { track: 'Academic', band: '8.0' });
  const [files, setFiles] = useState([]);
  const [activity, setActivity] = useLocalState('9bandielts:activity:v1', []);

  function log(message) {
    setActivity((previous) => [{ message, time: Date.now() }, ...previous].slice(0, 30));
  }

  function saveRecord(key, item, message) {
    setRecords((previous) => {
      const list = previous[key] || [];
      const next = list.some((row) => row.id === item.id)
        ? list.map((row) => row.id === item.id ? item : row)
        : [item, ...list];
      return { ...previous, [key]: next };
    });
    log(message);
  }

  function updateStudy(changes) {
    setStudy((previous) => ({ ...previous, ...changes }));
  }

  function updateSession(id, changes) {
    setStudy((previous) => {
      const track = previous[previous.track] || {};
      const session = { ...track[id], ...changes };
      return { ...previous, [previous.track]: { ...track, [id]: session } };
    });
  }

  return { site, setSite, records, setRecords, saveRecord, study, updateStudy, updateSession, files, setFiles, activity, log };
}
