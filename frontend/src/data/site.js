import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { initialRecords, initialSite } from '../../../shared/defaults';
import { APEX_PANEL_STORAGE } from '../utils/apexPanelStorage';

export const DataContext = createContext(null);
export const useSite = () => useContext(DataContext);
export const localPreview = import.meta.env.DEV && __LOCAL_PREVIEW__;
export const activeRecords = (records, key) => (records[key] || []).filter((row) => !row.deleted);
export const published = (records, key) => activeRecords(records, key).filter((row) => row.status === 'Published');
const emptyStudy = { track: 'Academic', band: '8.0' };
const keys = {
  site: '9bandielts:site:v1', records: '9bandielts:records:v1', study: '9bandielts:study:v1',
  activity: '9bandielts:activity:v1', preferences: '9bandielts:panel:v1',
};

function readLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function oldPanel() {
  return {
    collapsed: readLocal(APEX_PANEL_STORAGE.sidebarCollapsed, false),
    darkMode: readLocal(APEX_PANEL_STORAGE.darkMode, false),
    pins: readLocal(`${APEX_PANEL_STORAGE.sidebarPins}:demo`, []),
  };
}

export async function request(route, method = 'GET', body) {
  const upload = body instanceof File;
  const multipart = body instanceof FormData;
  const response = await fetch(`/api/${route}`, {
    method, cache: 'no-store',
    headers: { 'X-9BandIELTS': '1', ...(multipart ? {} : { 'Content-Type': upload ? 'application/octet-stream' : 'application/json' }) },
    body: multipart || upload ? body : JSON.stringify(body),
  });
  if (response.status === 204) return;
  if (!response.headers.get('content-type')?.includes('application/json')) {
    if (response.status === 413) throw new Error('The upload is too large. Split the files into smaller batches.');
    throw new Error(response.status === 429 ? 'Too many requests. Please try again later.' : 'The 9BandIELTS server is unavailable.');
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result;
}

const initial = {
  site: initialSite, records: {}, study: emptyStudy, preferences: { darkMode: false, collapsed: false, pins: [] },
  activity: [], files: [], admin: false, status: {}, ready: false,
};

function previewState(admin) {
  return {
    ...initial, ready: true, admin, records: readLocal(keys.records, initialRecords),
    site: readLocal(keys.site, initialSite), study: readLocal(keys.study, emptyStudy),
    preferences: readLocal(keys.preferences, oldPanel()), activity: readLocal(keys.activity, []),
  };
}

export function useSiteState() {
  const [state, setState] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const revisions = useRef({});
  const pending = useRef({});

  useEffect(() => {
    let active = true;
    request('state').then((data) => {
      if (!active) return;
      if (localPreview) {
        setState(previewState(data.admin));
        return;
      }
      const site = data.site || initialSite;
      const study = data.study || readLocal(keys.study, emptyStudy);
      const preferences = data.preferences || initial.preferences;
      revisions.current = { study: study.revision, preferences: preferences.revision };
      setState({ ...data, site, study, preferences, ready: true });
      if (!data.study && data.status.all && study !== emptyStudy) queueSave('study', study);
    }).catch(() => {
      if (!active) return;
      setState((previous) => ({ ...previous, ready: true, offline: true }));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!localPreview || !state.ready || state.offline) return;
    try {
      for (const [key, storageKey] of Object.entries(keys)) localStorage.setItem(storageKey, JSON.stringify(state[key]));
    } catch {
      // Private browsing may only allow in-memory changes.
    }
  }, [state]);

  // Only one request per preference document is in flight. New keystrokes replace its queued snapshot.
  function queueSave(key, value) {
    if (localPreview) return;
    const queue = pending.current[key] ??= {};
    queue.value = value;
    if (queue.running) return;
    queue.running = true;
    async function drain() {
      try {
        while (queue.value) {
          const current = queue.value;
          queue.value = null;
          const result = await request(key, 'PUT', { ...current, revision: revisions.current[key] });
          revisions.current[key] = result.revision;
        }
      } catch (reason) {
        setError(reason.message);
      } finally {
        queue.running = false;
      }
    }
    void drain();
  }

  function updateStudy(changes) {
    const study = { ...state.study, ...changes };
    setState((previous) => ({ ...previous, study }));
    queueSave('study', study);
  }

  function updateSession(id, changes) {
    const { track } = state.study;
    const sessions = state.study[track] || {};
    updateStudy({ [track]: { ...sessions, [id]: { ...sessions[id], ...changes } } });
  }

  function updatePreferences(changes) {
    const preferences = { ...state.preferences, ...changes };
    setState((previous) => ({ ...previous, preferences }));
    queueSave('preferences', preferences);
  }

  async function commit(operation, message) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const changes = await operation();
      setState((previous) => ({
        ...previous, ...(typeof changes === 'function' ? changes(previous) : changes),
        activity: [{ message, time: Date.now() }, ...previous.activity].slice(0, 30),
      }));
      return true;
    } catch (reason) {
      setError(reason.message);
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function saveRecord(key, item, message) {
    return commit(async () => {
      const saved = localPreview ? item : await request(`records/${key}`, 'PUT', item);
      return (previous) => {
        const list = previous.records[key] || [];
        const next = list.some((row) => row.id === item.id)
          ? list.map((row) => row.id === item.id ? saved : row)
          : [saved, ...list];
        return { records: { ...previous.records, [key]: next } };
      };
    }, message);
  }

  function deleteRecord(key, item) {
    return commit(async () => {
      if (!localPreview) await request(`records/${key}/${item.id}`, 'DELETE', { revision: item.revision });
      return { records: { ...state.records, [key]: state.records[key].filter((row) => row.id !== item.id) } };
    }, `Deleted · ${item.name}`);
  }

  function saveSite(site) {
    return commit(async () => ({ site: localPreview ? site : await request('site', 'PUT', site) }), 'Updated website settings');
  }

  function sendMessage(inbox, fields) {
    if (localPreview) return saveRecord(inbox, { ...fields, id: crypto.randomUUID(), status: 'Open' }, 'New message');
    return commit(() => request('messages', 'POST', { inbox, ...fields }), 'Message sent');
  }

  function uploadFile(file, scope) {
    let entry;
    const query = new URLSearchParams({ name: file.name, ...scope });
    return commit(async () => {
      entry = localPreview
        ? { name: file.name, id: crypto.randomUUID(), url: URL.createObjectURL(file), mime: file.type, bytes: file.size, ...scope }
        : await request(`media?${query}`, 'POST', file);
      return (previous) => ({ files: [entry, ...previous.files] });
    }, `Uploaded · ${file.name}`).then((saved) => saved ? entry : null);
  }

  async function importQuestions(form, scope) {
    let result;
    const query = new URLSearchParams(scope);
    const saved = await commit(async () => {
      result = await request(`question-import?${query}`, 'POST', form);
      const newFiles = new Set(result.files.map(({ id }) => id));
      const newQuestions = new Set(result.imported.map(({ id }) => id));
      return (previous) => ({
        files: [...result.files, ...previous.files.filter((file) => !newFiles.has(file.id))],
        records: {
          ...previous.records,
          questions: [...result.imported, ...(previous.records.questions || []).filter((item) =>
            !newQuestions.has(item.id))],
        },
      });
    }, 'Processed question import');
    return saved ? result : null;
  }

  function removeFile(file) {
    return commit(async () => {
      if (localPreview) URL.revokeObjectURL(file.url);
      else await request(`media/${file.id}`, 'DELETE');
      return { files: state.files.filter((row) => row.id !== file.id) };
    }, `Removed · ${file.name}`);
  }

  return {
    ...state, error, setError, busy, saveRecord, deleteRecord, saveSite, sendMessage, updateStudy, updateSession,
    updatePreferences, uploadFile, importQuestions, removeFile,
  };
}

export function legacyData() {
  const records = readLocal(keys.records, {});
  const site = readLocal(keys.site, null);
  const preferences = readLocal(keys.preferences, oldPanel());
  return { records, site, preferences };
}
