const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { getAdminByUsername } = require('./db');

const SESSION_SECRET = process.env.SESSION_SECRET;

if (!SESSION_SECRET) {
  console.warn(
    '[security] SESSION_SECRET is not set. Using a random dev secret (sessions reset on restart). Set SESSION_SECRET in production.'
  );
}

const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

function getClientKey(req) {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function isLockedOut(key) {
  const entry = loginAttempts.get(key);
  if (!entry) return false;
  if (entry.lockedUntil && Date.now() < entry.lockedUntil) return true;
  if (entry.lockedUntil && Date.now() >= entry.lockedUntil) {
    loginAttempts.delete(key);
  }
  return false;
}

function recordFailedAttempt(key) {
  const entry = loginAttempts.get(key) || { count: 0 };
  entry.count += 1;
  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = Date.now() + LOCKOUT_MS;
    entry.count = 0;
  }
  loginAttempts.set(key, entry);
}

function clearAttempts(key) {
  loginAttempts.delete(key);
}

function isAdminAuthenticated(req) {
  return req.session && req.session.admin === true;
}

function requireAdmin(req, res, next) {
  if (isAdminAuthenticated(req)) return next();

  if (req.path.startsWith('/api/')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  return res.redirect('/admin/login');
}

function getSessionSecret() {
  return SESSION_SECRET || crypto.randomBytes(32).toString('hex');
}

function validateUsername(username) {
  if (!username || typeof username !== 'string') {
    return 'Username is required.';
  }
  const trimmed = username.trim();
  if (trimmed.length < 3 || trimmed.length > 64) {
    return 'Username must be 3–64 characters.';
  }
  if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) {
    return 'Username may only contain letters, numbers, and underscores.';
  }
  return null;
}

function validatePassword(password, { required = true } = {}) {
  if (!password) {
    return required ? 'Password is required.' : null;
  }
  if (typeof password !== 'string' || password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  return null;
}

async function attemptLogin(req, username, password) {
  const key = getClientKey(req);

  if (isLockedOut(key)) {
    const entry = loginAttempts.get(key);
    const mins = Math.ceil((entry.lockedUntil - Date.now()) / 60000);
    return { ok: false, status: 429, error: `Too many failed attempts. Try again in ${mins} minute(s).` };
  }

  const admin = await getAdminByUsername(username.trim());
  const passMatch = admin && (await bcrypt.compare(password, admin.password_hash));

  if (!admin || !passMatch) {
    recordFailedAttempt(key);
    return { ok: false, status: 401, error: 'Invalid username or password.' };
  }

  clearAttempts(key);
  req.session.admin = true;
  req.session.adminId = admin.id;
  req.session.adminUser = admin.username;
  return { ok: true };
}

function logout(req) {
  return new Promise((resolve, reject) => {
    req.session.destroy((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

module.exports = {
  getSessionSecret,
  requireAdmin,
  isAdminAuthenticated,
  attemptLogin,
  logout,
  validateUsername,
  validatePassword,
};
