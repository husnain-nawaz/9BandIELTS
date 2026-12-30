import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { problem } from './database.js';

const cookieName = 'ielts_admin';
const duration = 8 * 60 * 60 * 1000;

function equal(input, expected) {
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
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

export function registerAuth(api) {
  const password = process.env.APEX_ADMIN_PASSWORD;
  function signature(expiry) {
    return createHmac('sha256', password).update(`9BandIELTS:admin:${expiry}`).digest('base64url');
  }
  api.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    if (!['GET', 'HEAD'].includes(req.method) && req.get('X-9BandIELTS') !== '1') {
      throw problem(403, 'Invalid request.');
    }
    const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map((pair) => pair.trim().split('=')));
    const [expiry, mac] = (cookies[cookieName] || '').split('.');
    req.admin = Boolean(password && Number(expiry) > Date.now() && mac && equal(mac, signature(expiry)));
    req.learner = cookies.ielts_study;
    if (!/^[a-f0-9]{64}$/.test(req.learner)) {
      req.learner = randomBytes(32).toString('hex');
      if (req.path === '/state') {
        res.cookie('ielts_study', req.learner, { ...cookieOptions(req), maxAge: 365 * 86400000 });
      }
    }
    next();
  });
  api.post('/login', rateLimit({ limit: 12, windowMs: 15 * 60000, skipSuccessfulRequests: true }), (req, res) => {
    if (!password) throw problem(503, 'Set APEX_ADMIN_PASSWORD in the server environment to enable sign-in.');
    if (typeof req.body?.password !== 'string' || !equal(req.body.password, password)) {
      throw problem(401, 'Incorrect password.');
    }
    const expiry = Date.now() + duration;
    res.cookie(cookieName, `${expiry}.${signature(expiry)}`, { ...cookieOptions(req), maxAge: duration, sameSite: 'strict' });
    res.sendStatus(204);
  });
  api.post('/logout', (req, res) => {
    res.clearCookie(cookieName, cookieOptions(req));
    res.sendStatus(204);
  });
}
