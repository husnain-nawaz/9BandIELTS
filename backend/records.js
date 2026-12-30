import { randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { recordTypes } from '../ApexPanel/recordTypes.js';
import { findModule, isForTrack, matchesMediaScope, questionTrack } from '../frontend/src/data/modules.js';
import { tracks } from '../frontend/src/data/ielts.js';
import { checkQuestion, questionMetadataFields } from '../shared/questionBank.js';
import { audit, getData, problem, transaction, writeData } from './database.js';
import { requireAdmin } from './auth.js';

const publicTypes = ['blog', 'pages', 'jobs', 'promotions', 'sidebar-banners', 'dashboard-content', 'mock-tests'];

function published(item) {
  return item.status === 'Published' && !item.deleted;
}

function validateItem(type, item) {
  if (!Object.hasOwn(recordTypes, type) || !/^[a-zA-Z0-9-]{1,80}$/.test(item?.id || '') ||
      typeof item?.name !== 'string' || !item.name.trim() || item.name.length > 150) {
    throw problem(400, 'Invalid record.');
  }
  const schema = recordTypes[type];
  if (schema.statuses && !schema.statuses.includes(item.status)) throw problem(400, 'Invalid status.');
  if (item.revision !== undefined && (!Number.isSafeInteger(item.revision) || item.revision < 1)) {
    throw problem(400, 'Invalid revision.');
  }
  if (type === 'questions') {
    const error = checkQuestion(item, findModule(item.module));
    if (error) throw problem(400, error);
  }
  if (type === 'roles' && !Array.isArray(item.permissions)) throw problem(400, 'Choose role permissions.');
}

async function readQuestions(pool, moduleId) {
  const params = moduleId ? [moduleId] : [];
  const [rows] = await pool.execute(`SELECT q.payload, q.revision, m.mime, m.filename
    FROM ielts_questions q LEFT JOIN ielts_media m ON q.media_id=m.id
    ${moduleId ? 'WHERE q.module_id=?' : ''} ORDER BY q.updated DESC`, params);
  const [mediaRows] = await pool.execute(`SELECT a.question_id, m.id, m.filename AS name, m.mime
    FROM ielts_question_attachments a
    JOIN ielts_questions q ON q.id=a.question_id JOIN ielts_media m ON m.id=a.media_id
    ${moduleId ? 'WHERE q.module_id=?' : ''} ORDER BY a.position`, params);
  const attachments = new Map();
  for (const { question_id, ...file } of mediaRows) {
    if (!attachments.has(question_id)) attachments.set(question_id, []);
    attachments.get(question_id).push(file);
  }
  return rows.map((row) => ({
    ...JSON.parse(row.payload), revision: row.revision, mediaType: row.mime, mediaName: row.filename,
  })).map((row) => ({
    ...row, attachments: attachments.get(row.id) || (row.mediaId ? [{ id: row.mediaId, mime: row.mediaType, name: row.mediaName }] : []),
  })).filter((row) => !moduleId || published(row));
}

export function questionPayload(item) {
  const {
    id, module, name, status, answer, material, items, details,
    body = '', difficulty = 'Medium', deleted = false,
  } = item;
  const attachmentIds = [...new Set([item.mediaId, ...(item.attachmentIds || [])].filter(Boolean))];
  const mediaId = attachmentIds[0] || null;
  const metadata = Object.fromEntries(Object.keys(questionMetadataFields).filter((field) => item[field]).map((field) => [field, item[field]]));
  return {
    id, module, name, body, answer, status, deleted, mediaId, material, items, details, difficulty, track: questionTrack(item),
    attachmentIds, ...metadata,
  };
}

export async function addQuestionAttachments(conn, payload) {
  if (!payload.attachmentIds.length) return;
  await conn.query('INSERT INTO ielts_question_attachments (question_id,media_id,position) VALUES ?',
    [payload.attachmentIds.map((mediaId, position) => [payload.id, mediaId, position])]);
}

async function writeQuestion(pool, item, message) {
  const payload = questionPayload(item);
  const { id, module, mediaId, attachmentIds, track } = payload;
  const { revision } = item;
  return transaction(pool, async (conn) => {
    if (attachmentIds.length) {
      const [files] = await conn.query(`SELECT m.id,l.module_id AS \`module\`,l.track FROM ielts_media m
        LEFT JOIN ielts_media_locations l ON l.media_id=m.id WHERE m.id IN (?)`, [attachmentIds]);
      if (files.length !== attachmentIds.length || files.some((file) => !matchesMediaScope(file, module, track))) {
        throw problem(400, 'Use attachments from this question’s module and track.');
      }
    }
    if (revision) {
      const [result] = await conn.execute(
        'UPDATE ielts_questions SET payload=?,media_id=?,revision=revision+1 WHERE id=? AND revision=? AND module_id=?',
        [JSON.stringify(payload), mediaId, id, revision, module]
      );
      if (!result.affectedRows) throw problem(409, 'Question changed. Reload before saving again.');
      await conn.execute('DELETE FROM ielts_question_attachments WHERE question_id=?', [id]);
    } else {
      await conn.execute('INSERT INTO ielts_questions (id,module_id,payload,media_id) VALUES (?,?,?,?)',
        [id, module, JSON.stringify(payload), mediaId]);
    }
    await addQuestionAttachments(conn, payload);
    await audit(conn, message);
    return { ...payload, revision: (revision || 0) + 1 };
  });
}

export async function readSite(pool, admin, learner) {
  const site = await getData(pool, 'settings', 'site');
  const study = await getData(pool, 'study', learner);
  const preferences = admin ? await getData(pool, 'settings', 'panel') : null;
  const categories = admin ? Object.keys(recordTypes).filter((key) => key !== 'questions') : publicTypes;
  const [rows] = await pool.query(
    'SELECT category,payload,revision FROM ielts_data WHERE category IN (?) ORDER BY updated DESC', [categories]
  );
  const records = {};
  for (const row of rows) {
    const item = { ...JSON.parse(row.payload), revision: row.revision };
    if (admin || published(item)) (records[row.category] ??= []).push(item);
  }
  return { site, study, preferences, records };
}

export async function readBank(pool) {
  const questions = await readQuestions(pool);
  const [files] = await pool.query(`SELECT m.id,m.filename AS name,m.mime,m.bytes,l.module_id AS \`module\`,l.track
    FROM ielts_media m LEFT JOIN ielts_media_locations l ON l.media_id=m.id ORDER BY m.created DESC`);
  return { questions, files };
}

export async function readActivity(pool) {
  const [rows] = await pool.query('SELECT message, logged_at AS time FROM ielts_activity ORDER BY id DESC LIMIT 30');
  return rows;
}

export function registerRecords(api, all, bank) {
  api.get('/questions/:module', async (req, res) => {
    const module = findModule(req.params.module);
    if (!module) throw problem(404, 'Unknown module.');
    const { track } = req.query;
    if (track !== undefined && !module.tracks.includes(track)) throw problem(400, 'Choose a track available for this module.');
    const questions = await readQuestions(await bank.ensure(), module.id);
    res.json(track ? questions.filter((question) => isForTrack(question, track)) : questions);
  });

  api.put('/records/:type', requireAdmin, async (req, res) => {
    const { type } = req.params;
    const item = req.body;
    validateItem(type, item);
    const message = `Saved ${recordTypes[type].item} · ${item.name}`;
    if (type === 'questions') res.json(await writeQuestion(await bank.ensure(), item, message));
    else res.json(await writeData(await all.ensure(), type, item.id, item, message));
  });

  api.delete('/records/:type/:id', requireAdmin, async (req, res) => {
    const { type, id } = req.params;
    if (!Object.hasOwn(recordTypes, type)) throw problem(400, 'Unknown collection.');
    const question = type === 'questions';
    const pool = await (question ? bank : all).ensure();
    await transaction(pool, async (conn) => {
      const where = "id=? AND revision=? AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.deleted'))='true'";
      const [result] = question
        ? await conn.execute(`DELETE FROM ielts_questions WHERE ${where}`, [id, req.body.revision])
        : await conn.execute(`DELETE FROM ielts_data WHERE category=? AND ${where}`, [type, id, req.body.revision]);
      if (!result.affectedRows) throw problem(409, 'Check the recycle bin and reload.');
      await audit(conn, `Deleted ${recordTypes[type].item}`);
    });
    res.sendStatus(204);
  });

  api.post('/messages', rateLimit({ windowMs: 60000, limit: 10 }), async (req, res) => {
    const { inbox, name, email, body } = req.body || {};
    if (!['support', 'contact-us'].includes(inbox) || typeof email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
        typeof body !== 'string' || !body.trim() || body.length > 2500) throw problem(400, 'Check your message and email.');
    const item = { id: randomUUID(), name, email, body, status: 'Open' };
    validateItem(inbox, item);
    await writeData(await all.ensure(), inbox, item.id, item, 'New message received');
    res.sendStatus(204);
  });

  api.put('/site', requireAdmin, async (req, res) => {
    const { accent, intro, seoTitle, description, aiMode, revision } = req.body;
    if (![intro, seoTitle, description, aiMode].every((value) => typeof value === 'string' && value.length <= 500)
        || !['Light red', 'Ocean', 'Violet'].includes(accent)) throw problem(400, 'Check website settings.');
    res.json(await writeData(await all.ensure(), 'settings', 'site',
      { accent, intro, seoTitle, description, aiMode, revision }, 'Updated website settings'));
  });

  api.put('/preferences', requireAdmin, async (req, res) => {
    const { pins, collapsed, darkMode, revision } = req.body;
    if (!Array.isArray(pins) || pins.length > 40 || !pins.every((pin) => typeof pin === 'string')) {
      throw problem(400, 'Invalid navigation preferences.');
    }
    res.json(await writeData(await all.ensure(), 'settings', 'panel', { pins, collapsed, darkMode, revision }));
  });

  api.put('/study', async (req, res) => {
    const { track, band, Academic, revision } = req.body;
    if (!tracks.includes(track) || typeof band !== 'string' || JSON.stringify(req.body).length > 150000) {
      throw problem(400, 'Check study preferences.');
    }
    res.json(await writeData(await all.ensure(), 'study', req.learner,
      { track, band, Academic, 'General Training': req.body['General Training'], revision }));
  });
}
