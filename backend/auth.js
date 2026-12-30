import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { rateLimit } from 'express-rate-limit';
import { problem } from './database.js';

const deriveKey = promisify(scrypt);
const cookieName = 'ielts_admin';
const duration = 8 * 60 * 60 * 1000;

export async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const key = await deriveKey(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
  return `scrypt-v1:${salt}:${key.toString('hex')}`;
}

async function matchesPassword(password, stored) {
  const [, salt] = (stored || '').split(':');
  const actual = Buffer.from(await hashPassword(password, salt));
  const expected = Buffer.from(stored || '');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

function cookieOptions(req) {
  return {
    httpOnly: true, sameSite: 'lax', path: '/api',
    secure: !['127.0.0.1', 'localhost', '[::1]'].includes(req.hostname),
  };
}

export function requireAdmin(req, res, next) {
  if (!req.admin) throw problem(401, 'Sign in to ApexPanel.');
  next();
}

export function registerAuth(api, all) {
  api.use(async (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    if (!['GET', 'HEAD'].includes(req.method) && req.get('X-9BandIELTS') !== '1') {
      throw problem(403, 'Invalid request.');
    }
    const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map((pair) => pair.trim().split('=')));
    const token = cookies[cookieName];
    if (/^[a-f0-9]{64}$/.test(token) && req.path !== '/health') {
      const pool = await all.ensure();
      req.sessionHash = tokenHash(token);
      const [[account]] = await pool.execute(`SELECT a.id, a.email, a.role FROM ielts_admin_sessions s
        JOIN ielts_admins a ON a.id=s.admin_id
        WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP() AND a.enabled=1 AND a.role='superadmin'`,
      [req.sessionHash]);
      req.account = account;
    }
    req.admin = Boolean(req.account);
    req.learner = cookies.ielts_study;
    if (!/^[a-f0-9]{64}$/.test(req.learner)) {
      req.learner = randomBytes(32).toString('hex');
      if (req.path === '/state') {
        res.cookie('ielts_study', req.learner, { ...cookieOptions(req), maxAge: 365 * 86400000 });
      }
    }
    next();
  });

  api.post('/login', rateLimit({ limit: 12, windowMs: 15 * 60000, skipSuccessfulRequests: true }), async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password ||
        email.length > 254 || password.length > 1024) throw problem(400, 'Enter your email and password.');
    const pool = await all.ensure();
    const [[account]] = await pool.execute(
      "SELECT id,password_hash FROM ielts_admins WHERE email=? AND enabled=1 AND role='superadmin'",
      [email.trim().toLowerCase()]
    );
    if (!await matchesPassword(password, account?.password_hash)) throw problem(401, 'Incorrect email or password.');
    const token = randomBytes(32).toString('hex');
    await pool.query('DELETE FROM ielts_admin_sessions WHERE expires_at<=UTC_TIMESTAMP()');
    await pool.execute(
      'INSERT INTO ielts_admin_sessions (token_hash,admin_id,expires_at) VALUES (?,?,TIMESTAMPADD(SECOND,?,UTC_TIMESTAMP()))',
      [tokenHash(token), account.id, duration / 1000]
    );
    res.cookie(cookieName, token, { ...cookieOptions(req), maxAge: duration });
    res.sendStatus(204);
  });

  api.post('/logout', async (req, res) => {
    if (req.sessionHash) {
      const pool = await all.ensure();
      await pool.execute('DELETE FROM ielts_admin_sessions WHERE token_hash=?', [req.sessionHash]);
    }
    res.clearCookie(cookieName, cookieOptions(req));
    res.sendStatus(204);
  });
}
