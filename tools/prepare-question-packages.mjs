import { createWriteStream } from 'node:fs';
import { mkdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import yazl from 'yazl';
import { findModule, mediaFolder, moduleTracks } from '../frontend/src/data/modules.js';

const megabyte = 1024 * 1024;
const maxBatchBytes = 115 * megabyte;
const maxDocumentBytes = 7 * megabyte;
const maxBatchCount = 500;

function safeRelativePath(value) {
  if (typeof value !== 'string') throw new Error('Every attachment needs a relative file path.');
  const name = value.trim().replaceAll('\\', '/');
  if (!name || name.length > 480 || /[:\p{Cc}]/u.test(name) ||
      name.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw new Error('Use relative attachment paths within the input folder.');
  }
  return name;
}

async function readAsset(root, name) {
  const resolved = await realpath(path.resolve(root, name));
  const relative = path.relative(root, resolved);
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error(`Attachment is outside the input folder: ${name}.`);
  }
  const file = await stat(resolved);
  if (!file.isFile() || !file.size || file.size > 100 * megabyte) throw new Error(`Invalid attachment size: ${name}.`);
  return { name, resolved, bytes: file.size };
}

async function writePackage(destination, rows, files) {
  const zip = new yazl.ZipFile();
  const writer = pipeline(zip.outputStream, createWriteStream(destination, { flags: 'wx' }));
  zip.addBuffer(Buffer.from(JSON.stringify({ version: 1, questions: rows })), 'questions.json');
  for (const [name, file] of files) zip.addFile(file.resolved, name, { compress: false });
  zip.end();
  await writer;
}

async function prepare(source, destination) {
  const documentPath = await realpath(source);
  const root = path.dirname(documentPath);
  const document = JSON.parse(await readFile(documentPath, 'utf8'));
  const questions = Array.isArray(document) ? document : document?.questions;
  if (!Array.isArray(questions) || !questions.length) throw new Error('Provide a JSON array or a document with a questions array.');

  const groups = new Map();
  const assets = new Map();
  for (const [index, question] of questions.entries()) {
    const row = {
      ...question,
      module: question?.module ?? question?.moduleId ?? document.module,
      source: question?.source ?? document.source,
      book: question?.book ?? document.book,
      category: question?.category ?? document.category,
    };
    const module = findModule(row.module);
    if (!module) throw new Error(`Question ${index + 1} needs a 9BandIELTS module ID.`);
    row.track = question.track ?? document.track ?? moduleTracks(module)[0];
    if (!moduleTracks(module).includes(row.track)) throw new Error(`Question ${index + 1} has an invalid track.`);
    const provided = row.attachments ?? row.media ?? (row.attachment ? [row.attachment] : []);
    if (!Array.isArray(provided) || provided.length > 20) throw new Error(`Check the attachments for question ${index + 1}.`);
    row.attachments = provided.map((value) => safeRelativePath(typeof value === 'string' ? value : value?.path));
    for (const name of row.attachments) if (!assets.has(name)) assets.set(name, await readAsset(root, name));

    const group = mediaFolder(module, row.track).join('-');
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(row);
  }

  await mkdir(destination, { recursive: true });
  for (const [group, groupRows] of groups) {
    let packNumber = 1;
    let rows = [];
    let files = new Map();
    let documentBytes = 0;
    let fileBytes = 0;
    async function flush() {
      if (!rows.length) return;
      const output = path.join(destination, `${group}-${String(packNumber++).padStart(3, '0')}.zip`);
      await writePackage(output, rows, files);
      console.log(`${output} (${rows.length} questions, ${files.size} files)`);
      rows = [];
      files = new Map();
      documentBytes = 0;
      fileBytes = 0;
    }
    for (const row of groupRows) {
      const rowBytes = Buffer.byteLength(JSON.stringify(row)) + 1;
      const attachments = [...new Set(row.attachments)].map((name) => assets.get(name));
      const singleBytes = attachments.reduce((total, file) => total + file.bytes, 0);
      if (rowBytes > megabyte || rowBytes + singleBytes > maxBatchBytes) throw new Error('A question and its attachments exceed one package.');
      let newBytes = attachments.filter((file) => !files.has(file.name)).reduce((total, file) => total + file.bytes, 0);
      if (rows.length >= maxBatchCount || documentBytes + rowBytes > maxDocumentBytes ||
          documentBytes + rowBytes + fileBytes + newBytes > maxBatchBytes) {
        await flush();
        newBytes = singleBytes;
      }
      rows.push(row);
      documentBytes += rowBytes;
      fileBytes += newBytes;
      for (const file of attachments) files.set(file.name, file);
    }
    await flush();
  }
}

const [source, destination] = process.argv.slice(2);
if (!source || !destination) {
  console.error('Usage: node tools/prepare-question-packages.mjs <questions.json> <output-directory>');
  process.exitCode = 2;
} else {
  try {
    await prepare(source, destination);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
