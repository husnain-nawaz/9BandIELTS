import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { audit, problem, transaction } from './database.js';

const maxBytes = 100 * 1024 * 1024;
const mimeByExtension = {
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf',
};

function mediaRoot() {
  const cwd = process.cwd();
  const build = cwd.indexOf(path.sep + 'hbuilds' + path.sep);
  const root = process.env.STORAGE_ROOT || (build >= 0 ? cwd.slice(0, build) : path.join(cwd, '.storage'));
  return path.resolve(root, 'IELTS-QUESTION_BANK');
}

export async function prepareStorage() {
  await mkdir(mediaRoot(), { recursive: true, mode: 0o750 });
}

export function registerMedia(api, questions, requireAdmin) {
  const mediaDir = mediaRoot();
  api.post('/media', requireAdmin, async (req, res) => {
    const pool = await questions.ensure();
    const name = String(req.query.name || '').trim();
    const mime = mimeByExtension[path.extname(name).toLowerCase()];
    if (!mime || name.length > 240 || /[\\/\p{Cc}]/u.test(name)) throw problem(400, 'Choose a supported media file.');
    if (Number(req.headers['content-length']) > maxBytes) throw problem(413, 'Maximum file size is 100 MB.');
    await prepareStorage();
    const id = randomUUID();
    const filePath = path.join(mediaDir, id);
    let bytes = 0;
    const limit = new Transform({
      transform(chunk, encoding, callback) {
        bytes += chunk.length;
        if (bytes > maxBytes) callback(problem(413, 'Maximum file size is 100 MB.'));
        else callback(null, chunk);
      },
    });
    try {
      await pipeline(req, limit, createWriteStream(filePath, { flags: 'wx', mode: 0o640 }));
      if (!bytes) throw problem(400, 'The file is empty.');
      await transaction(pool, async (conn) => {
        await conn.execute('INSERT INTO ielts_media (id,filename,mime,bytes) VALUES (?,?,?,?)', [id, name, mime, bytes]);
        await audit(conn, `Uploaded · ${name}`);
      });
    } catch (error) {
      if (error.code !== 'EEXIST') await unlink(filePath).catch(() => {});
      throw error;
    }
    res.status(201).json({ id, name, mime, bytes });
  });

  api.get('/media/:id', async (req, res) => {
    const pool = await questions.ensure();
    const [[file]] = await pool.execute(`SELECT id,filename,mime FROM ielts_media WHERE id=? AND
      (? OR EXISTS (SELECT 1 FROM ielts_questions WHERE media_id=ielts_media.id
      AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.status'))='Published'
      AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload,'$.deleted')),'false')='false'))`,
    [req.params.id, req.admin]);
    if (!file) throw problem(404, 'File unavailable.');
    if (req.query.download || file.mime === 'application/pdf') res.attachment(file.filename);
    res.set('Content-Type', file.mime);
    res.set('Content-Security-Policy', "default-src 'none'; sandbox");
    res.sendFile(file.id, { root: mediaDir, dotfiles: 'deny', cacheControl: false });
  });

  api.delete('/media/:id', requireAdmin, async (req, res) => {
    const pool = await questions.ensure();
    const id = req.params.id;
    if (!/^[a-f0-9-]{36}$/.test(id)) throw problem(404, 'File unavailable.');
    await transaction(pool, async (conn) => {
      const [result] = await conn.execute('DELETE FROM ielts_media WHERE id=?', [id]);
      if (!result.affectedRows) throw problem(404, 'File unavailable.');
      await audit(conn, 'Removed media file');
    });
    await unlink(path.join(mediaDir, id)).catch((error) => {
      if (error.code !== 'ENOENT') console.error('Could not remove media file', id, error.code);
    });
    res.sendStatus(204);
  });
}
