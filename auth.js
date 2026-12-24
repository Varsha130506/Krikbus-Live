import { scryptSync, randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { get, run } from './db.js';
const SECRET = process.env.JWT_SECRET || randomBytes(32).toString('hex');
const sign = s => createHmac('sha256', SECRET).update(s).digest('base64url');
const hashPw = (p, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(p, salt, 32).toString('hex')}`;
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const session = u => {
  const body = Buffer.from(JSON.stringify({ id: u.id, exp: Date.now() + 864e5 })).toString('base64url');
  return { token: `${body}.${sign(body)}`, user: { id: u.id, email: u.email, name: u.name, role: u.role } };
};
export function signup({ email, password, name } = {}, role = 'fan') {
  if (![email, password, name].every(v => typeof v === 'string' && v.trim()) || !email.includes('@') || password.length < 6)
    throw [400, 'Enter a name, a valid email and a password of 6+ characters'];
  const e = email.trim().toLowerCase();
  if (get('SELECT 1 FROM users WHERE email=?', e)) throw [409, 'Email already registered'];
  run('INSERT INTO users(email,name,hash,role) VALUES(?,?,?,?)', e, name.trim().slice(0, 30), hashPw(password), role);
  return session(get('SELECT * FROM users WHERE email=?', e));
}
export function login({ email, password } = {}) {
  const u = get('SELECT * FROM users WHERE email=?', String(email).trim().toLowerCase());
  if (!u || !same(hashPw(String(password), u.hash.split(':')[0]), u.hash)) throw [401, 'Wrong email or password'];
  return session(u);
}
export const requireRole = (...roles) => (req, res, next) => {
  const [body = '', sig = ''] = (req.headers.authorization || '').replace('Bearer ', '').split('.');
  if (!body || !same(sig, sign(body))) return res.status(401).json({ error: 'Log in first' });
  const { id, exp } = JSON.parse(Buffer.from(body, 'base64url'));
  req.user = get('SELECT id,name,role FROM users WHERE id=?', id);
  if (!req.user || exp < Date.now()) return res.status(401).json({ error: 'Session expired' });
  if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Not allowed' });
  next();
};
