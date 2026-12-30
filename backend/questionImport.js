import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { copyFile, mkdir, mkdtemp, rm, unlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { requireAdmin } from './auth.js';
import { audit, problem, transaction } from './database.js';
import { getMediaScope, insertMedia, mediaDirectory } from './media.js';
import { readQuestionPackage } from './questionPackages.js';
import { addQuestionAttachments, questionPayload } from './records.js';

function importId(item) {
  const { module, track, reference, source, name, body, material, items } = item;
  const identity = reference ? [source?.trim().toLowerCase(), reference.trim()]
    : [name.toLowerCase(), body.trim(), material?.trim(), items];
  return `imp-${createHash('sha256').update(JSON.stringify([module, track, identity])).digest('hex')}`;
}

function bindQuestionMedia(details, links, savedFileIds) {
  if (!details) return undefined;
  const { audioPath: _audioPath, prompts, sections, ...settings } = details;
  function bindEntries(entries, media) {
    return entries?.map(({ mediaPath: _mediaPath, ...entry }, index) => ({
      ...entry, ...(media[index] ? { mediaId: savedFileIds.get(media[index]) } : {}),
    }));
  }
  return {
    ...settings,
    ...(links.audio ? { audioId: savedFileIds.get(links.audio) } : {}),
    prompts: bindEntries(prompts, links.prompts),
    sections: bindEntries(sections, links.sections),
  };
}

async function savePackage(pool, questions) {
  const entries = questions.map((entry) => ({ ...entry, id: importId(entry.item) }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const createdFiles = [];
  const files = new Map();
  const imported = [];
  let duplicates = 0;
  let readyToCommit = false;
  try {
    await transaction(pool, async (conn) => {
      for (const { id, item, files: attachments, mediaLinks, source } of entries) {
        try {
          await conn.execute('INSERT INTO ielts_questions (id,module_id,payload) VALUES (?,?,?)',
            [id, item.module, '{}']);
        } catch (error) {
          if (error.code !== 'ER_DUP_ENTRY') throw error;
          duplicates++;
          continue;
        }
        const scope = getMediaScope(item.module, item.track);
        const savedFileIds = new Map();
        for (const source of attachments) {
          const key = JSON.stringify([scope.module, scope.track, source.name]);
          let file = files.get(key);
          if (!file) {
            const folder = mediaDirectory(scope);
            await mkdir(folder, { recursive: true, mode: 0o750 });
            file = { id: randomUUID(), name: path.posix.basename(source.name), mime: source.mime, bytes: source.size, ...scope };
            const destination = path.join(folder, file.id);
            await copyFile(source.localPath, destination, constants.COPYFILE_EXCL);
            createdFiles.push(destination);
            await insertMedia(conn, file);
            files.set(key, file);
          }
          savedFileIds.set(source, file.id);
        }
        const payload = questionPayload({
          ...item, id, attachmentIds: [...savedFileIds.values()], details: bindQuestionMedia(item.details, mediaLinks, savedFileIds),
        });
        await conn.execute('UPDATE ielts_questions SET payload=?,media_id=? WHERE id=?',
          [JSON.stringify(payload), payload.mediaId, id]);
        await addQuestionAttachments(conn, payload);
        await conn.execute('INSERT INTO ielts_question_import_sources (question_id,source_payload) VALUES (?,?)', [id, source]);
        imported.push({ ...payload, revision: 1 });
      }
      if (imported.length) await audit(conn, `Imported ${imported.length} IELTS questions and ${files.size} files`);
      readyToCommit = true;
    });
  } catch (error) {
    // Keep the media if the database connection failed while acknowledging COMMIT.
    // The transaction may already be durable when that happens.
    if (!readyToCommit) await Promise.allSettled(createdFiles.map((file) => unlink(file)));
    throw error;
  }
  return { imported, duplicates, files: [...files.values()] };
}

export function registerQuestionImport(api, bank) {
  api.get('/question-import/:id/source', requireAdmin, async (req, res) => {
    const { id } = req.params;
    if (!/^imp-[a-f0-9]{64}$/.test(id)) throw problem(404, 'No import document for this question.');
    const [[row]] = await (await bank.ensure()).execute('SELECT source_payload FROM ielts_question_import_sources WHERE question_id=?', [id]);
    if (!row) throw problem(404, 'No import document for this question.');
    res.attachment(`${id}.json`).type('application/json').send(row.source_payload);
  });
  api.post('/question-import', requireAdmin, async (req, res) => {
    const scope = req.query.module === undefined ? null : getMediaScope(req.query.module, req.query.track);
    const pool = await bank.ensure();
    const directory = await mkdtemp(path.join(os.tmpdir(), '9bandielts-import-'));
    try {
      const { questions, unlinked } = await readQuestionPackage(req, directory, scope);
      res.status(201).json({ ...await savePackage(pool, questions), unlinked });
    } finally {
      await rm(directory, { recursive: true, force: true }).catch((error) => {
        console.error('Question import staging cleanup failed', error.code);
      });
    }
  });
}
