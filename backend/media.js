import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { audit, problem, transaction } from './database.js';
import { findModule, mediaFolder, moduleTracks, questionModules } from '../frontend/src/data/modules.js';
import { maxQuestionMediaBytes } from '../shared/questionBank.js';

export const mediaMaxBytes = maxQuestionMediaBytes;
const mimeByExtension = {
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf',
};

export function mediaRoot() {
  const cwd = process.cwd();
  const build = cwd.indexOf(path.sep + 'hbuilds' + path.sep);
  const root = process.env.STORAGE_ROOT || (build >= 0 ? cwd.slice(0, build) : path.join(cwd, '.storage'));
  return path.resolve(root, 'IELTS-QUESTION_BANK');
}

export function describeMedia(name) {
  const mime = mimeByExtension[path.extname(name).toLowerCase()];
  if (!mime || name.length > 240 || /[\\/\p{Cc}]/u.test(name)) throw problem(400, 'Choose a supported media file.');
  return { name, mime };
}

export function getMediaScope(moduleId, track) {
  const module = findModule(moduleId);
  if (!module || !moduleTracks(module).includes(track)) throw problem(400, 'Choose a valid question storage folder.');
  return { module: module.id, track };
}

export function mediaDirectory(scope) {
  if (!scope?.module) return mediaRoot();
  const module = findModule(scope.module);
  if (!module || !moduleTracks(module).includes(scope.track)) throw problem(404, 'File unavailable.');
  return path.join(mediaRoot(), ...mediaFolder(module, scope.track));
}

let prepared;
export async function prepareStorage() {
  prepared ??= Promise.all(questionModules.flatMap((module) => moduleTracks(module).map((track) =>
    mkdir(mediaDirectory({ module: module.id, track }), { recursive: true, mode: 0o750 })))).catch((error) => {
    prepared = undefined;
    throw error;
  });
  await prepared;
}

export async function insertMedia(conn, file) {
  await conn.execute('INSERT INTO ielts_media (id,filename,mime,bytes) VALUES (?,?,?,?)',
    [file.id, file.name, file.mime, file.bytes]);
  if (file.module) await conn.execute('INSERT INTO ielts_media_locations (media_id,module_id,track) VALUES (?,?,?)',
    [file.id, file.module, file.track]);
}

export function registerMedia(api, questions, requireAdmin) {
  api.post('/media', requireAdmin, async (req, res) => {
    const pool = await questions.ensure();
    const { name, mime } = describeMedia(String(req.query.name || '').trim());
    const scope = req.query.module === undefined ? {} : getMediaScope(req.query.module, req.query.track);
    if (Number(req.headers['content-length']) > mediaMaxBytes) throw problem(413, 'Maximum file size is 100 MB.');
    const mediaDir = mediaDirectory(scope);
    await mkdir(mediaDir, { recursive: true, mode: 0o750 });
    const id = randomUUID();
    const filePath = path.join(mediaDir, id);
    let bytes = 0;
    const limit = new Transform({
      transform(chunk, encoding, callback) {
        bytes += chunk.length;
        if (bytes > mediaMaxBytes) callback(problem(413, 'Maximum file size is 100 MB.'));
        else callback(null, chunk);
      },
    });
    try {
      await pipeline(req, limit, createWriteStream(filePath, { flags: 'wx', mode: 0o640 }));
      if (!bytes) throw problem(400, 'The file is empty.');
      await transaction(pool, async (conn) => {
        await insertMedia(conn, { id, name, mime, bytes, ...scope });
        await audit(conn, `Uploaded · ${name}`);
      });
    } catch (error) {
      if (error.code !== 'EEXIST') await unlink(filePath).catch(() => {});
      throw error;
    }
    res.status(201).json({ id, name, mime, bytes, ...scope });
  });

  api.get('/media/:id', async (req, res) => {
    const pool = await questions.ensure();
    const [[file]] = await pool.execute(`SELECT m.id,m.filename,m.mime,l.module_id AS \`module\`,l.track
      FROM ielts_media m LEFT JOIN ielts_media_locations l ON l.media_id=m.id WHERE m.id=? AND
      (? OR EXISTS (SELECT 1 FROM ielts_questions q WHERE
        (q.media_id=m.id OR EXISTS (SELECT 1 FROM ielts_question_attachments a WHERE a.question_id=q.id AND a.media_id=m.id))
        AND JSON_UNQUOTE(JSON_EXTRACT(q.payload,'$.status'))='Published'
        AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(q.payload,'$.deleted')),'false')='false'))`,
    [req.params.id, req.admin]);
    if (!file) throw problem(404, 'File unavailable.');
    if (req.query.download || file.mime === 'application/pdf') res.attachment(file.filename);
    res.set('Content-Type', file.mime);
    res.set('Content-Security-Policy', "default-src 'none'; sandbox");
    res.sendFile(file.id, { root: mediaDirectory(file), dotfiles: 'deny', cacheControl: false });
  });

  api.delete('/media/:id', requireAdmin, async (req, res) => {
    const pool = await questions.ensure();
    const id = req.params.id;
    if (!/^[a-f0-9-]{36}$/.test(id)) throw problem(404, 'File unavailable.');
    const file = await transaction(pool, async (conn) => {
      const [[location]] = await conn.execute('SELECT module_id AS `module`, track FROM ielts_media_locations WHERE media_id=?', [id]);
      const [result] = await conn.execute('DELETE FROM ielts_media WHERE id=?', [id]);
      if (!result.affectedRows) throw problem(404, 'File unavailable.');
      await audit(conn, 'Removed media file');
      return location;
    });
    await unlink(path.join(mediaDirectory(file), id)).catch((error) => {
      if (error.code !== 'ENOENT') console.error('Could not remove media file', id, error.code);
    });
    res.sendStatus(204);
  });
}
