import { createReadStream, createWriteStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import Busboy from 'busboy';
import yauzl from 'yauzl';
import { findModule, moduleTracks } from '../frontend/src/data/modules.js';
import { checkQuestion, maxQuestionAttachments } from '../shared/questionBank.js';
import { problem } from './database.js';
import { describeMedia, mediaMaxBytes } from './media.js';

const uploadLimit = 125 * 1024 * 1024;
const expandedLimit = 300 * 1024 * 1024;
const jsonLimit = 8 * 1024 * 1024;
const batchLimit = 500;
const decoder = new TextDecoder('utf-8', { fatal: true });

function limitBytes(limit) {
  let bytes = 0;
  return new Transform({
    transform(chunk, _, callback) {
      bytes += chunk.length;
      if (bytes > limit) callback(problem(413, 'The import package exceeds its size limit.'));
      else callback(null, chunk);
    },
  });
}

function packagePath(value) {
  if (typeof value !== 'string') throw problem(400, 'Use a relative file name for each attachment or question document.');
  const name = value.trim().replaceAll('\\', '/');
  if (!name || name.length > 480 || /[:\p{Cc}]/u.test(name) ||
      name.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw problem(400, 'Use a safe relative path inside the import package.');
  }
  return name;
}

function addFile(index, file) {
  const key = file.name.toLowerCase();
  if (index.has(key)) throw problem(400, `The package contains duplicate file names: ${file.name}.`);
  index.set(key, file);
}

async function receiveFiles(req, directory) {
  if (Number(req.headers['content-length']) > uploadLimit) throw problem(413, 'Upload a package smaller than 125 MB.');
  if (!req.is('multipart/form-data')) throw problem(400, 'Upload a question package from ApexPanel.');
  let parser;
  try {
    parser = Busboy({ headers: req.headers, limits: { fileSize: uploadLimit, files: 501, fields: 0, parts: 502 } });
  } catch {
    throw problem(400, 'The upload could not be read.');
  }
  let error;
  let bundle;
  const media = new Map();
  const writes = [];
  const fail = (reason) => { error ??= reason; };
  parser.on('file', (field, stream, { filename }) => {
    const file = { name: filename, localPath: path.join(directory, randomUUID()) };
    try {
      file.name = packagePath(filename);
      if (field === 'bundle' && !bundle) bundle = file;
      else if (field === 'media') addFile(media, file);
      else throw problem(400, 'Select one ZIP or JSON question file per upload.');
    } catch (reason) {
      fail(reason);
      stream.resume();
      return;
    }
    writes.push(pipeline(stream, createWriteStream(file.localPath, { flags: 'wx', mode: 0o600 })).then(async () => {
      if (stream.truncated) throw problem(413, 'An uploaded file exceeds the size limit.');
      file.size = (await stat(file.localPath)).size;
      file.open = () => createReadStream(file.localPath);
    }).catch(fail));
  });
  parser.on('filesLimit', () => fail(problem(413, 'Upload up to 500 loose attachments per import.')));
  parser.on('partsLimit', () => fail(problem(413, 'The import contains too many upload parts.')));
  parser.on('fieldsLimit', () => fail(problem(400, 'Unexpected fields in the upload.')));
  try {
    await pipeline(req, limitBytes(uploadLimit), parser);
  } catch (reason) {
    fail(reason.publicMessage ? reason : problem(400, 'The upload ended before all files arrived.'));
  }
  await Promise.all(writes);
  if (error) throw error;
  if (!bundle) throw problem(400, 'Choose a ZIP or JSON question file.');
  return { bundle, media };
}

async function readJson(file) {
  if (file.size > jsonLimit) throw problem(413, `${file.name} exceeds the 8 MB JSON limit.`);
  try {
    let length = 0;
    const chunks = [];
    for await (const chunk of await file.open()) {
      length += chunk.length;
      if (length > jsonLimit) throw problem(413, 'The question document is too large.');
      chunks.push(chunk);
    }
    return JSON.parse(decoder.decode(Buffer.concat(chunks)));
  } catch (error) {
    throw error.publicMessage ? error : problem(400, `${file.name} must contain valid UTF-8 JSON.`);
  }
}

const routes = {
  'listening/part1': 'listening-1', 'listening/part2': 'listening-2',
  'listening/part3': 'listening-3', 'listening/part4': 'listening-4',
  'reading/academic': 'reading-academic', 'reading/general': 'reading-general',
  'writing/graph': 'diagram', 'writing/diagram': 'diagram', 'writing/letter': 'letter', 'writing/essay': 'essay',
  'speaking/introduction-interview': 'speaking-1', 'speaking/cue-cards': 'speaking-2', 'speaking/questions': 'speaking-3',
  'vocab-bank/vocab-builder': 'vocabulary',
};

function moduleFrom(value) {
  if (typeof value !== 'string') return null;
  const key = value.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  return findModule(key) || (Object.hasOwn(routes, key) ? findModule(routes[key]) : null);
}

function trackFrom(value) {
  if (typeof value !== 'string') return value;
  const key = value.trim().toLowerCase();
  return { academic: 'Academic', general: 'General Training', 'general training': 'General Training', both: 'Both', shared: 'Both' }[key] ?? value;
}

function resolveFile(index, reference, document) {
  const name = packagePath(reference);
  const ownFolder = path.posix.dirname(document.name);
  return (ownFolder === '.' ? undefined : index.get(`${ownFolder}/${name}`.toLowerCase())) || index.get(name.toLowerCase());
}

function normalizeQuestion(row, defaults, scope) {
  const module = moduleFrom(row.module ?? row.moduleId ?? defaults.module ?? scope?.module);
  if (!module) throw problem(400, 'Choose a valid IELTS module for this question.');
  const track = trackFrom(row.track ?? defaults.track ?? scope?.track) ?? moduleTracks(module)[0];
  if (!moduleTracks(module).includes(track)) throw problem(400, 'Choose a track available for this module.');
  if (scope && (scope.module !== module.id || scope.track !== track)) {
    throw problem(400, 'The question belongs to a different storage folder. Use that folder or import from All modules.');
  }
  const name = row.name ?? row.title;
  const body = row.body ?? row.prompt ?? row.instructions ?? '';
  const material = row.material ?? row.passage ?? row.transcript;
  if (typeof name !== 'string' || !name.trim() || name.length > 150 ||
      typeof body !== 'string' || (!body.trim() && !row.details?.sections?.length && !row.details?.prompts?.length)) {
    throw problem(400, 'Each question needs a title and prompt.');
  }
  const referenceValue = row.reference ?? row.sourceId ?? row.questionNumber ?? row.id;
  const reference = typeof referenceValue === 'number' ? String(referenceValue)
    : typeof referenceValue === 'string' ? referenceValue.trim() || undefined : referenceValue;
  const item = {
    module: module.id, track, name: name.trim(), body, material,
    answer: row.answer ?? row.sampleAnswer, items: row.items, details: row.details, difficulty: row.difficulty,
    reference, source: row.source ?? defaults.source, book: row.book ?? defaults.book,
    category: row.category ?? defaults.category, status: 'Draft',
  };
  const error = checkQuestion(item, module);
  if (error) throw problem(400, error);
  return item;
}

async function compile(index, root, scope, readRoots) {
  let documentBytes = 0;
  const load = async (file) => {
    documentBytes += file.size;
    if (documentBytes > 32 * 1024 * 1024) throw problem(413, 'Split the question documents into smaller imports.');
    return readJson(file);
  };
  const document = await load(root);
  const rows = Array.isArray(document) ? document : document?.questions ?? [document];
  if (!Array.isArray(rows) || !rows.length || rows.length > batchLimit) {
    throw problem(400, 'Provide between 1 and 500 question records per import.');
  }
  const defaults = !document || Array.isArray(document) ? {} : {
    module: document.module ?? document.moduleId, track: document.track, source: document.source, book: document.book, category: document.category,
  };
  const questions = [];
  const assets = new Set();
  for (const [indexInPackage, entry] of rows.entries()) {
    try {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw problem(400, 'Use a question object.');
      let recordFile = root;
      let row = entry;
      if (entry.path !== undefined) {
        recordFile = resolveFile(readRoots, entry.path, root);
        if (!recordFile || !recordFile.name.toLowerCase().endsWith('.json')) throw problem(400, 'The question JSON file is missing.');
        const embedded = await load(recordFile);
        if (!embedded || typeof embedded !== 'object' || Array.isArray(embedded)) throw problem(400, 'The question document must contain one question.');
        const { path: _path, ...manifestFields } = entry;
        row = { ...manifestFields, ...embedded };
      }
      const item = normalizeQuestion(row, defaults, scope);
      const source = JSON.stringify(row);
      if (Buffer.byteLength(source) > 1024 * 1024) throw problem(413, 'Keep each question document under 1 MB.');
      const attached = row.attachments ?? row.media ?? (row.attachment ? [row.attachment] : []);
      if (!Array.isArray(attached) || attached.length > maxQuestionAttachments) {
        throw problem(400, `Provide up to ${maxQuestionAttachments} attachments as a list of file paths.`);
      }
      const files = new Set();
      function attach(name, kind) {
        const file = resolveFile(index, name, recordFile);
        if (!file) throw problem(400, `Attachment missing from the package: ${name}.`);
        const { mime } = describeMedia(path.posix.basename(file.name));
        if (kind === 'recording' && !/^(audio|video)\//.test(mime)) throw problem(400, `Choose an audio or video file for ${name}.`);
        if (kind === 'visual' && !mime.startsWith('image/') && mime !== 'application/pdf') {
          throw problem(400, `Choose an image or PDF for ${name}.`);
        }
        if (!file.size || file.size > mediaMaxBytes) throw problem(413, `Attachment is empty or exceeds 100 MB: ${file.name}.`);
        file.mime = mime;
        assets.add(file);
        files.add(file);
        return file;
      }
      for (const entry of attached) attach(typeof entry === 'string' ? entry : entry?.path);
      const { audioPath, prompts, sections } = item.details || {};
      if (audioPath !== undefined && !item.module.startsWith('listening-')) {
        throw problem(400, 'Choose a main recording only for a Listening question.');
      }
      const mediaLinks = {
        audio: audioPath === undefined ? undefined : attach(audioPath, 'recording'),
        prompts: prompts?.map(({ mediaPath }) => mediaPath === undefined ? undefined : attach(mediaPath, 'recording')),
        sections: sections?.map(({ mediaPath }) => mediaPath === undefined ? undefined : attach(mediaPath, 'visual')),
      };
      if (files.size > maxQuestionAttachments) throw problem(400, `Provide up to ${maxQuestionAttachments} unique attachments per question.`);
      questions.push({ item, files: [...files], mediaLinks, source });
    } catch (error) {
      if (error.publicMessage) throw problem(error.status, `Question ${indexInPackage + 1}. ${error.publicMessage}`);
      throw error;
    }
  }
  const unlinked = [...index.values()].filter((file) => {
    if (assets.has(file)) return false;
    try {
      describeMedia(path.posix.basename(file.name));
      return true;
    } catch {
      return false;
    }
  }).length;
  return { questions, assets, unlinked };
}

async function readArchive(bundle, media, directory, scope) {
  let zip;
  try {
    zip = await yauzl.openPromise(bundle.localPath, { autoClose: false, validateEntrySizes: true });
  } catch {
    throw problem(400, 'Choose a valid, unencrypted ZIP package.');
  }
  const closed = new Promise((resolve) => zip.once('close', resolve));
  try {
    if (zip.entryCount > 2500) throw problem(413, 'Split ZIP files with more than 2,500 entries.');
    const entries = new Map();
    let expanded = 0;
    for await (const entry of zip.eachEntry()) {
      if (entry.fileName.endsWith('/')) continue;
      const name = packagePath(entry.fileName);
      expanded += entry.uncompressedSize;
      if (expanded > expandedLimit) throw problem(413, 'The extracted ZIP contents exceed 300 MB.');
      addFile(entries, { name, size: entry.uncompressedSize, open: () => zip.openReadStreamPromise(entry) });
    }
    const roots = [...entries.values()].filter((file) => /(?:^|\/)(?:manifest|questions)\.json$/i.test(file.name));
    roots.sort((a, b) => a.name.split('/').length - b.name.split('/').length ||
      Number(/questions\.json$/i.test(a.name)) - Number(/questions\.json$/i.test(b.name)));
    const root = roots[0];
    if (!root) throw problem(400, 'Include manifest.json or questions.json in the ZIP.');
    const peers = roots.filter((file) => file.name.split('/').length === root.name.split('/').length);
    if (peers.some((file) => path.posix.dirname(file.name) !== path.posix.dirname(root.name))) {
      throw problem(400, 'Use one root manifest per ZIP, with all modules listed inside it.');
    }
    for (const file of media.values()) addFile(entries, file);
    const plan = await compile(entries, root, scope, entries);
    for (const file of plan.assets) {
      if (file.localPath) continue;
      file.localPath = path.join(directory, randomUUID());
      await pipeline(await file.open(), limitBytes(mediaMaxBytes), createWriteStream(file.localPath, { flags: 'wx', mode: 0o600 }));
    }
    return plan;
  } catch (error) {
    throw error.publicMessage ? error : problem(400, 'The ZIP contains a damaged or unsupported file.');
  } finally {
    zip.close();
    await closed;
  }
}

export async function readQuestionPackage(req, directory, scope) {
  const { bundle, media } = await receiveFiles(req, directory);
  const extension = path.extname(bundle.name).toLowerCase();
  if (extension === '.zip') return readArchive(bundle, media, directory, scope);
  if (extension === '.json') return compile(media, bundle, scope, new Map());
  throw problem(400, 'Choose a ZIP or JSON question package.');
}
