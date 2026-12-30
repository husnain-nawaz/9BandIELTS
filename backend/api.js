import express from 'express';
import { registerAuth, requireAdmin } from './auth.js';
import { openDatabase } from './database.js';
import { registerMedia, prepareStorage } from './media.js';
import { registerQuestionImport } from './questionImport.js';
import { readActivity, readBank, readSite, registerRecords } from './records.js';

export function createApi() {
  const all = openDatabase('all');
  const bank = openDatabase('QB');
  const api = express.Router();
  const setup = async () => {
    const results = await Promise.allSettled([all.ensure(), bank.ensure(), prepareStorage()]);
    return { all: all.ready, questions: bank.ready, storage: results[2].status === 'fulfilled' };
  };
  void setup();

  api.use(express.json({ limit: '2mb' }));
  registerAuth(api, all);
  api.get('/health', async (req, res) => {
    const status = await setup();
    await Promise.all([all, bank].map(async (db, i) => {
      if (db.ready) {
        try {
          await db.pool.query('SELECT 1');
        } catch {
          db.ready = false;
          status[i ? 'questions' : 'all'] = false;
        }
      }
    }));
    res.json(status);
  });

  api.get('/state', async (req, res) => {
    const status = await setup();
    const state = { status, admin: req.admin, account: req.account, records: {}, activity: [], files: [] };
    if (status.all) Object.assign(state, await readSite(all.pool, req.admin, req.learner));
    if (req.admin && status.questions) {
      const { questions, files } = await readBank(bank.pool);
      state.records.questions = questions;
      state.files = files;
    }
    if (req.admin) {
      for (const db of [all, bank]) {
        if (db.ready) state.activity.push(...await readActivity(db.pool));
      }
      state.activity.sort((a, b) => b.time - a.time);
      state.activity = state.activity.slice(0, 30);
    }
    res.json(state);
  });
  registerRecords(api, all, bank);
  registerMedia(api, bank, requireAdmin);
  registerQuestionImport(api, bank);
  api.use((req, res) => res.status(404).json({ error: 'Unknown API route.' }));
  api.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const conflicts = {
      ER_DUP_ENTRY: 'Record already exists. Refresh to see the latest version.',
      ER_ROW_IS_REFERENCED_2: 'Remove this attachment from its questions before deleting the file.',
      ER_NO_REFERENCED_ROW_2: 'The selected file no longer exists.',
    };
    if (conflicts[error.code]) return res.status(409).json({ error: conflicts[error.code] });
    if (!error.publicMessage) console.error('9BandIELTS request failed', error.code || error.status || error.name);
    res.status(error.status || 500).json({ error: error.publicMessage || 'Request failed. Try again.' });
  });
  return api;
}
