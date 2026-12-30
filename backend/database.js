import mysql from 'mysql2/promise';
import { initialRecords, initialSite } from '../shared/defaults.js';

function parseConnection(value) {
  const url = new URL(value);
  const database = decodeURIComponent(url.pathname.slice(1));
  if (url.protocol !== 'mysql:' || !/^[a-zA-Z0-9]+_9BandIELTS_(all|QB)$/.test(database)) {
    throw new Error('Expected a 9BandIELTS MySQL URL.');
  }
  return {
    database, host: url.hostname, port: Number(url.port || 3306),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
  };
}

// hPanel changes DATABASE_URL when a second database is attached.
export function connectionConfig(kind, env = process.env) {
  const direct = kind === 'all' ? env.ALL_DATABASE_URL : env.QB_DATABASE_URL;
  const url = direct || env.DATABASE_URL;
  if (!url) return null;
  const config = parseConnection(url);
  if (!config.database.endsWith(`_${kind}`)) {
    if (direct) throw new Error('Incorrect database for this connection.');
    const password = kind === 'all' ? env.ALL_DB_PASSWORD : env.QB_DB_PASSWORD;
    if (!password) return null;
    const database = config.database.replace(/_(all|QB)$/, `_${kind}`);
    Object.assign(config, { database, user: database, password });
  }
  if (!config.password || !config.user) return null;
  if (['127.0.0.1', 'localhost'].includes(config.host)) {
    config.allowPublicKeyRetrieval = true;
  } else {
    config.ssl = { rejectUnauthorized: true, verifyIdentity: true };
  }
  return config;
}

export async function transaction(pool, operation) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await operation(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

async function prepareSite(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS ielts_admins (
    id CHAR(36) PRIMARY KEY,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.query(`CREATE TABLE IF NOT EXISTS ielts_admin_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    admin_id CHAR(36) NOT NULL,
    expires_at DATETIME NOT NULL,
    INDEX (expires_at),
    FOREIGN KEY (admin_id) REFERENCES ielts_admins(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.query(`CREATE TABLE IF NOT EXISTS ielts_data (
    category VARCHAR(40) NOT NULL,
    id VARCHAR(80) NOT NULL,
    payload MEDIUMTEXT NOT NULL,
    revision INT UNSIGNED NOT NULL DEFAULT 1,
    updated TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (category, id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Seed once, including across restarts and concurrent worker startup.
  await transaction(pool, async (conn) => {
    const [created] = await conn.execute(
      "INSERT IGNORE INTO ielts_data (category,id,payload) VALUES ('settings','site',?)",
      [JSON.stringify(initialSite)]
    );
    if (!created.affectedRows) return;
    for (const [category, rows] of Object.entries(initialRecords)) {
      for (const item of rows) {
        await conn.execute('INSERT IGNORE INTO ielts_data (category,id,payload) VALUES (?,?,?)',
          [category, item.id, JSON.stringify(item)]);
      }
    }
  });
}

async function prepareQuestions(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS ielts_media (
    id CHAR(36) PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    mime VARCHAR(100) NOT NULL,
    bytes BIGINT UNSIGNED NOT NULL,
    created TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.query(`CREATE TABLE IF NOT EXISTS ielts_questions (
    id VARCHAR(80) PRIMARY KEY,
    module_id VARCHAR(60) NOT NULL,
    payload MEDIUMTEXT NOT NULL,
    media_id CHAR(36),
    revision INT UNSIGNED NOT NULL DEFAULT 1,
    updated TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    INDEX (module_id),
    FOREIGN KEY (media_id) REFERENCES ielts_media(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.query(`CREATE TABLE IF NOT EXISTS ielts_media_locations (
    media_id CHAR(36) PRIMARY KEY,
    module_id VARCHAR(60) NOT NULL,
    track VARCHAR(24) NOT NULL,
    INDEX (module_id, track),
    FOREIGN KEY (media_id) REFERENCES ielts_media(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.query(`CREATE TABLE IF NOT EXISTS ielts_question_attachments (
    question_id VARCHAR(80) NOT NULL,
    media_id CHAR(36) NOT NULL,
    position SMALLINT UNSIGNED NOT NULL,
    PRIMARY KEY (question_id, media_id),
    INDEX (media_id),
    FOREIGN KEY (question_id) REFERENCES ielts_questions(id) ON DELETE CASCADE,
    FOREIGN KEY (media_id) REFERENCES ielts_media(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.query(`CREATE TABLE IF NOT EXISTS ielts_question_import_sources (
    question_id VARCHAR(80) PRIMARY KEY,
    source_payload MEDIUMTEXT NOT NULL,
    FOREIGN KEY (question_id) REFERENCES ielts_questions(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

export function openDatabase(kind) {
  const db = { pool: null, ready: false };
  let pending;
  async function connect() {
    try {
      const config = connectionConfig(kind);
      if (!config) return;
      db.pool ??= mysql.createPool({
        ...config, charset: 'utf8mb4', connectionLimit: 5, queueLimit: 50, connectTimeout: 7000,
      });
      if (kind === 'all') await prepareSite(db.pool);
      else await prepareQuestions(db.pool);
      await db.pool.query(`CREATE TABLE IF NOT EXISTS ielts_activity (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        message VARCHAR(320) NOT NULL,
        logged_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
      db.ready = true;
    } catch (error) {
      console.error('9BandIELTS database setup', kind, error.code || 'invalid configuration');
    }
  }
  db.ensure = async () => {
    if (!db.ready) {
      pending ??= connect().finally(() => { pending = null; });
      await pending;
    }
    if (!db.ready) throw problem(503, `The ${kind === 'all' ? 'site' : 'question bank'} database is unavailable.`);
    return db.pool;
  };
  return db;
}

export function problem(status, message) {
  return Object.assign(new Error(message), { status, publicMessage: message });
}

export async function audit(conn, message) {
  await conn.execute('INSERT INTO ielts_activity (message,logged_at) VALUES (?,?)', [message, Date.now()]);
}

export async function getData(pool, category, id) {
  const [[row]] = await pool.execute('SELECT payload, revision FROM ielts_data WHERE category=? AND id=?', [category, id]);
  return row && { ...JSON.parse(row.payload), revision: row.revision };
}

export async function writeData(pool, category, id, data, message) {
  const { revision, ...payload } = data;
  const json = JSON.stringify(payload);
  return transaction(pool, async (conn) => {
    if (revision) {
      const [result] = await conn.execute(
        'UPDATE ielts_data SET payload=?, revision=revision+1 WHERE category=? AND id=? AND revision=?',
        [json, category, id, revision]
      );
      if (!result.affectedRows) throw problem(409, 'Data changed. Reload before saving again.');
    } else {
      await conn.execute('INSERT INTO ielts_data (category,id,payload) VALUES (?,?,?)', [category, id, json]);
    }
    if (message) await audit(conn, message);
    return { ...payload, revision: (revision || 0) + 1 };
  });
}
