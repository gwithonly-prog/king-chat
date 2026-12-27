'use strict';
/* KING Chat v3.0.0 — Node server; DATABASE_URL par permanent Postgres (Neon), warna local SQLite */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

// ---------- .env loader (simple, no dependency) ----------
(function loadEnv() {
  try {
    const txt = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
    for (const line of txt.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch (_) { /* no .env file is fine */ }
})();

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, 'uploads');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_UPLOAD = 15 * 1024 * 1024; // 15 MB
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---------- Google Sign-In config ----------
// Keys .env se, ya app ke andar wali setup screen se (data/google-config.json).
// Setup screen se save karte hi bina restart Google login live ho jata hai.
const GOOGLE_CONFIG_FILE = path.join(DATA_DIR, 'google-config.json');
let googleFileCfg = {};
try { googleFileCfg = JSON.parse(fs.readFileSync(GOOGLE_CONFIG_FILE, 'utf8')); } catch (_) { /* not set up yet */ }
function googleCfg() {
  return {
    id: process.env.GOOGLE_CLIENT_ID || googleFileCfg.clientId || '',
    secret: process.env.GOOGLE_CLIENT_SECRET || googleFileCfg.clientSecret || '',
    redirect: process.env.GOOGLE_REDIRECT_URI || googleFileCfg.redirectUri || '',
  };
}
const googleConfigured = () => { const g = googleCfg(); return !!(g.id && g.secret); };
function googleRedirectUri(req) {
  const saved = googleCfg().redirect;
  if (saved) return saved;
  const proto = (req && req.headers['x-forwarded-proto']) || 'http';
  const host = (req && req.headers.host) || `localhost:${PORT}`;
  return `${proto}://${host}/auth/google/callback`;
}

// ---------- Database ----------
// DATABASE_URL set hai (Render + Neon free Postgres) -> PERMANENT database,
// redeploy/restart par accounts/data nahi udega.
// DATABASE_URL nahi hai -> local node:sqlite (PC/Docker, zero setup).
// Saari queries ek hi SQL me likhi hain; neeche wala adapter Postgres ke
// liye ? -> $1,$2, INSERT OR IGNORE -> ON CONFLICT DO NOTHING,
// MAX(a,?) -> GREATEST, aur INSERT par RETURNING id khud laga deta hai.
const USE_PG = !!process.env.DATABASE_URL;
const SCHEMA_SQLITE = `
PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA wal_autocheckpoint=100; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE, display_name TEXT NOT NULL DEFAULT '',
  email TEXT UNIQUE, google_id TEXT UNIQUE, password_hash TEXT,
  avatar_emoji TEXT NOT NULL DEFAULT '👑', avatar_color TEXT NOT NULL DEFAULT '#168BFF',
  avatar_file TEXT, avatar_data TEXT, avatar_mime TEXT, avatar_updated BIGINT NOT NULL DEFAULT 0, bio TEXT NOT NULL DEFAULT '',
  profile_complete INTEGER NOT NULL DEFAULT 0,
  privacy_msg TEXT NOT NULL DEFAULT 'friends',
  avatar_privacy TEXT NOT NULL DEFAULT 'everyone',
  presence TEXT NOT NULL DEFAULT 'online',
  notif_enabled INTEGER NOT NULL DEFAULT 1,
  accent TEXT NOT NULL DEFAULT 'lime',
  theme TEXT NOT NULL DEFAULT 'dark',
  language TEXT NOT NULL DEFAULT 'en',
  role TEXT NOT NULL DEFAULT 'user', disabled INTEGER NOT NULL DEFAULT 0,
  last_seen INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS friend_requests(id INTEGER PRIMARY KEY AUTOINCREMENT, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS friendships(a INTEGER NOT NULL, b INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(a,b));
CREATE TABLE IF NOT EXISTS blocks(blocker INTEGER NOT NULL, blocked INTEGER NOT NULL, PRIMARY KEY(blocker,blocked));
CREATE TABLE IF NOT EXISTS conversations(id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'General', description TEXT NOT NULL DEFAULT '', is_public INTEGER NOT NULL DEFAULT 0, owner_id INTEGER, avatar_emoji TEXT NOT NULL DEFAULT '👑', created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS members(conv_id INTEGER NOT NULL, user_id INTEGER NOT NULL, role TEXT NOT NULL DEFAULT 'member', last_read INTEGER NOT NULL DEFAULT 0, joined_at INTEGER NOT NULL, PRIMARY KEY(conv_id,user_id));
CREATE TABLE IF NOT EXISTS attachments(id INTEGER PRIMARY KEY AUTOINCREMENT, conv_id INTEGER, uploader INTEGER NOT NULL, filename TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, stored TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT, conv_id INTEGER NOT NULL, sender_id INTEGER NOT NULL, type TEXT NOT NULL DEFAULT 'text', text TEXT NOT NULL DEFAULT '', attachment_id INTEGER, meta TEXT NOT NULL DEFAULT '{}', reply_to INTEGER, deleted INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS poll_votes(message_id INTEGER NOT NULL, user_id INTEGER NOT NULL, option_idx INTEGER NOT NULL, PRIMARY KEY(message_id,user_id));
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, type TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', is_read INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS typing(conv_id INTEGER NOT NULL, user_id INTEGER NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(conv_id,user_id));
CREATE TABLE IF NOT EXISTS password_resets(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, code_hash TEXT NOT NULL, expires INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS password_resets(id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL, code_hash TEXT NOT NULL, expires BIGINT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS calls(id INTEGER PRIMARY KEY AUTOINCREMENT, conv_id INTEGER, caller_id INTEGER NOT NULL, type TEXT NOT NULL DEFAULT 'voice', state TEXT NOT NULL DEFAULT 'ringing', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, connected_at INTEGER, ended_at INTEGER);
CREATE TABLE IF NOT EXISTS call_participants(call_id INTEGER NOT NULL, user_id INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'ringing', joined_at INTEGER, PRIMARY KEY(call_id,user_id));
CREATE TABLE IF NOT EXISTS call_signals(id INTEGER PRIMARY KEY AUTOINCREMENT, call_id INTEGER NOT NULL, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_call_part_user ON call_participants(user_id,state);
CREATE INDEX IF NOT EXISTS idx_call_signals_to ON call_signals(call_id,to_id,id);
CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conv_id,id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id,id);
`;
const SCHEMA_PG = `

CREATE TABLE IF NOT EXISTS users(
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE, display_name TEXT NOT NULL DEFAULT '',
  email TEXT UNIQUE, google_id TEXT UNIQUE, password_hash TEXT,
  avatar_emoji TEXT NOT NULL DEFAULT '👑', avatar_color TEXT NOT NULL DEFAULT '#168BFF',
  avatar_file TEXT, avatar_data TEXT, avatar_mime TEXT, avatar_updated BIGINT NOT NULL DEFAULT 0, bio TEXT NOT NULL DEFAULT '',
  profile_complete INTEGER NOT NULL DEFAULT 0,
  privacy_msg TEXT NOT NULL DEFAULT 'friends',
  avatar_privacy TEXT NOT NULL DEFAULT 'everyone',
  presence TEXT NOT NULL DEFAULT 'online',
  notif_enabled INTEGER NOT NULL DEFAULT 1,
  accent TEXT NOT NULL DEFAULT 'lime',
  theme TEXT NOT NULL DEFAULT 'dark',
  language TEXT NOT NULL DEFAULT 'en',
  role TEXT NOT NULL DEFAULT 'user', disabled INTEGER NOT NULL DEFAULT 0,
  last_seen BIGINT NOT NULL DEFAULT 0, created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS friend_requests(id SERIAL PRIMARY KEY, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS friendships(a INTEGER NOT NULL, b INTEGER NOT NULL, created_at BIGINT NOT NULL, PRIMARY KEY(a,b));
CREATE TABLE IF NOT EXISTS blocks(blocker INTEGER NOT NULL, blocked INTEGER NOT NULL, PRIMARY KEY(blocker,blocked));
CREATE TABLE IF NOT EXISTS conversations(id SERIAL PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'General', description TEXT NOT NULL DEFAULT '', is_public INTEGER NOT NULL DEFAULT 0, owner_id INTEGER, avatar_emoji TEXT NOT NULL DEFAULT '👑', created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS members(conv_id INTEGER NOT NULL, user_id INTEGER NOT NULL, role TEXT NOT NULL DEFAULT 'member', last_read INTEGER NOT NULL DEFAULT 0, joined_at BIGINT NOT NULL, PRIMARY KEY(conv_id,user_id));
CREATE TABLE IF NOT EXISTS attachments(id SERIAL PRIMARY KEY, conv_id INTEGER, uploader INTEGER NOT NULL, filename TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, stored TEXT NOT NULL, created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS messages(id SERIAL PRIMARY KEY, conv_id INTEGER NOT NULL, sender_id INTEGER NOT NULL, type TEXT NOT NULL DEFAULT 'text', text TEXT NOT NULL DEFAULT '', attachment_id INTEGER, meta TEXT NOT NULL DEFAULT '{}', reply_to INTEGER, deleted INTEGER NOT NULL DEFAULT 0, created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS poll_votes(message_id INTEGER NOT NULL, user_id INTEGER NOT NULL, option_idx INTEGER NOT NULL, PRIMARY KEY(message_id,user_id));
CREATE TABLE IF NOT EXISTS notifications(id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL, type TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', is_read INTEGER NOT NULL DEFAULT 0, created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS typing(conv_id INTEGER NOT NULL, user_id INTEGER NOT NULL, updated BIGINT NOT NULL, PRIMARY KEY(conv_id,user_id));
CREATE TABLE IF NOT EXISTS calls(id SERIAL PRIMARY KEY, conv_id INTEGER, caller_id INTEGER NOT NULL, type TEXT NOT NULL DEFAULT 'voice', state TEXT NOT NULL DEFAULT 'ringing', created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL, connected_at BIGINT, ended_at BIGINT);
CREATE TABLE IF NOT EXISTS call_participants(call_id INTEGER NOT NULL, user_id INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'ringing', joined_at BIGINT, PRIMARY KEY(call_id,user_id));
CREATE TABLE IF NOT EXISTS call_signals(id SERIAL PRIMARY KEY, call_id INTEGER NOT NULL, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL DEFAULT '', created_at BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_call_part_user ON call_participants(user_id,state);
CREATE INDEX IF NOT EXISTS idx_call_signals_to ON call_signals(call_id,to_id,id);
CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conv_id,id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id,id);
`;
let db = null;      // node:sqlite (local mode)
let pgPool = null;  // pg Pool (permanent mode)
const TABLES_WITH_ID = new Set(['users', 'password_resets', 'friend_requests', 'conversations', 'attachments', 'messages', 'notifications', 'calls', 'call_signals']);
function pgify(sql) {
  let s = sql, ignore = false;
  if (/^\s*INSERT OR IGNORE INTO/i.test(s)) { s = s.replace(/INSERT OR IGNORE INTO/i, 'INSERT INTO'); ignore = true; }
  s = s.replace(/MAX\((\w+),\?\)/g, 'GREATEST($1,?)');
  let i = 0;
  s = s.replace(/\?/g, () => '$' + (++i));
  if (ignore) s += ' ON CONFLICT DO NOTHING';
  return s;
}
const q = async (sql, ...p) => USE_PG ? (await pgPool.query(pgify(sql), p)).rows[0] : db.prepare(sql).get(...p);
const qa = async (sql, ...p) => USE_PG ? (await pgPool.query(pgify(sql), p)).rows : db.prepare(sql).all(...p);
const run = async (sql, ...p) => {
  if (!USE_PG) { const r = db.prepare(sql).run(...p); return { lastInsertRowid: Number(r.lastInsertRowid), changes: r.changes }; }
  let s = pgify(sql);
  const m = sql.match(/^\s*INSERT(?: OR IGNORE)? INTO (\w+)/i);
  if (m && TABLES_WITH_ID.has(m[1].toLowerCase()) && !/RETURNING/i.test(s)) s += ' RETURNING id';
  const r = await pgPool.query(s, p);
  return { lastInsertRowid: r.rows[0] ? Number(r.rows[0].id) : 0, changes: r.rowCount };
};
const now = () => Date.now();
// SQLite WAL flush (sirf local mode; Postgres me data pehle se permanent hai)
const checkpointDb = () => { if (!USE_PG && db) { try { db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch (_) {} } };
process.on('SIGTERM', () => { checkpointDb(); process.exit(0); });
// ---------- Owner/Admin ----------
// OWNER_EMAIL set ho to Owner Panel sirf usi verified Google account ke liye
// locked hai: wahi owner, baaki sab (DB role kuch bhi ho) admin API se blocked.
// OWNER_EMAIL na ho to purana behaviour (pehla user owner / OWNER_USERNAME).
const OWNER_USERNAME = String(process.env.OWNER_USERNAME || '').trim().toLowerCase();
const OWNER_EMAIL = String(process.env.OWNER_EMAIL || '').trim().toLowerCase();
const ownerLocked = () => !!OWNER_EMAIL;
// Sirf Google-linked account hi owner ban sakta hai — email Google se verified
// hona chahiye, password register me likha email kaafi nahi hai.
const isOwnerEmailUser = (u) => !!u && !!OWNER_EMAIL && !!u.google_id &&
  String(u.email || '').trim().toLowerCase() === OWNER_EMAIL;
const isAdminUser = (u) => {
  if (!u) return false;
  if (OWNER_EMAIL) return isOwnerEmailUser(u);
  return !!(u.role === 'owner' || u.role === 'admin' ||
    (OWNER_USERNAME && String(u.username || '').toLowerCase() === OWNER_USERNAME));
};
// Locked mode me DB role bhi saaf rakho: owner-email wala 'owner', baaki 'user'.
async function syncOwnerRoles() {
  if (!OWNER_EMAIL) return;
  await run(`UPDATE users SET role='user' WHERE role IN ('owner','admin')
    AND NOT (google_id IS NOT NULL AND lower(email)=?)`, OWNER_EMAIL);
  await run("UPDATE users SET role='owner' WHERE google_id IS NOT NULL AND lower(email)=?", OWNER_EMAIL);
}
async function ensureOwner() {
  try {
    if (OWNER_EMAIL) { await syncOwnerRoles(); return; } // pehla-user-owner band
    if (OWNER_USERNAME) await run("UPDATE users SET role='owner' WHERE lower(username)=?", OWNER_USERNAME);
    const has = await q("SELECT 1 x FROM users WHERE role='owner'");
    if (!has) { const first = await q('SELECT id FROM users ORDER BY id ASC LIMIT 1'); if (first) await run("UPDATE users SET role='owner' WHERE id=?", first.id); }
  } catch (_) {}
}
const firstUserRole = async () =>
  (!OWNER_EMAIL && (await q('SELECT COUNT(*) c FROM users')).c === 0) ? 'owner' : 'user';
async function initDb() {
  if (USE_PG) {
    const { Pool, types } = require('pg');
    types.setTypeParser(20, (v) => parseInt(v, 10)); // int8 (COUNT/SUM/BIGINT epoch) -> JS number
    let url = process.env.DATABASE_URL;
    const local = /@(localhost|127\.0\.0\.1)/.test(url);
    try { const u = new URL(url); u.searchParams.delete('sslmode'); u.searchParams.delete('channel_binding'); url = u.toString(); } catch (_) {}
    pgPool = new Pool({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false }, max: 5 });
    await pgPool.query(SCHEMA_PG);
    try { await pgPool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'en'"); } catch (_) {}
    for (const col of ["avatar_data TEXT", "avatar_mime TEXT", "avatar_updated BIGINT NOT NULL DEFAULT 0",
      "avatar_privacy TEXT NOT NULL DEFAULT 'everyone'", "presence TEXT NOT NULL DEFAULT 'online'"])
      try { await pgPool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ${col}`); } catch (_) {}
    try { await pgPool.query("UPDATE users SET avatar_privacy='everyone' WHERE avatar_privacy IS NULL OR avatar_privacy NOT IN ('everyone','friends','nobody')"); } catch (_) {}
    try { await pgPool.query("UPDATE users SET presence='online' WHERE presence IS NULL OR presence NOT IN ('online','busy','away','dnd')"); } catch (_) {}
    console.log('[db] Postgres permanent database connected ✅');
  } else {
    db = new DatabaseSync(path.join(DATA_DIR, 'kingchat.db'));
    db.exec(SCHEMA_SQLITE);
    // purane database ke liye column migrations
    try { db.exec("ALTER TABLE users ADD COLUMN theme TEXT NOT NULL DEFAULT 'dark'"); } catch (_) {}
    try { db.exec("ALTER TABLE users ADD COLUMN language TEXT NOT NULL DEFAULT 'en'"); } catch (_) {}
    try { db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'"); } catch (_) {}
    try { db.exec("ALTER TABLE users ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0"); } catch (_) {}
    for (const col of ["avatar_data TEXT", "avatar_mime TEXT", "avatar_updated INTEGER NOT NULL DEFAULT 0",
      "avatar_privacy TEXT NOT NULL DEFAULT 'everyone'", "presence TEXT NOT NULL DEFAULT 'online'"])
      try { db.exec(`ALTER TABLE users ADD COLUMN ${col}`); } catch (_) {}
    try { db.exec("UPDATE users SET avatar_privacy='everyone' WHERE avatar_privacy IS NULL OR avatar_privacy NOT IN ('everyone','friends','nobody')"); } catch (_) {}
    try { db.exec("UPDATE users SET presence='online' WHERE presence IS NULL OR presence NOT IN ('online','busy','away','dnd')"); } catch (_) {}
    setInterval(checkpointDb, 60000).unref();
    console.log('[db] Local SQLite database (DATABASE_URL set karne par permanent Postgres chalega)');
  }
  await ensureOwner();
}

// ---------- Helpers ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}
function verifyPassword(pw, stored) {
  if (!stored) return false;
  const [, salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const calc = crypto.scryptSync(pw, salt, 64);
  return crypto.timingSafeEqual(calc, Buffer.from(hash, 'hex'));
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const SESSION_DAYS = 180; // ek baar login = 180 din, jab tak khud logout na kare
function sessionCookie(req, token, maxAge) {
  const https = req.headers['x-forwarded-proto'] === 'https' || (req.socket && req.socket.encrypted);
  return `kc_session=${token}; HttpOnly; Path=/; Max-Age=${maxAge}; Expires=${new Date(now() + maxAge * 1000).toUTCString()}; SameSite=Lax${https ? '; Secure' : ''}`;
}
async function createSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  await run('INSERT INTO sessions(token_hash,user_id,expires) VALUES(?,?,?)', sha(token), userId, now() + SESSION_DAYS * 864e5);
  res.setHeader('Set-Cookie', sessionCookie(req, token, SESSION_DAYS * 86400));
  return token;
}
async function clearSession(req, res) {
  const t = cookie(req, 'kc_session');
  if (t) await run('DELETE FROM sessions WHERE token_hash=?', sha(t));
  res.setHeader('Set-Cookie', 'kc_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax');
}
function cookie(req, name) {
  const c = req.headers.cookie || '';
  for (const part of c.split(';')) { const [k, ...v] = part.trim().split('='); if (k === name) return v.join('='); }
  return null;
}
async function authUser(req) {
  const t = cookie(req, 'kc_session');
  if (!t) return null;
  const s = await q('SELECT * FROM sessions WHERE token_hash=? AND expires>?', sha(t), now());
  if (!s) return null;
  const u = await q('SELECT * FROM users WHERE id=?', s.user_id);
  if (!u || u.disabled) return null;
  await run('UPDATE users SET last_seen=? WHERE id=?', now(), u.id);
  return u || null;
}
// Avatar privacy + presence (V3)
const AVATAR_PRIVACY_VALUES = ['everyone', 'friends', 'nobody'];
const PRESENCE_VALUES = ['online', 'busy', 'away', 'dnd'];
const avatarPrivacyOf = (u) => AVATAR_PRIVACY_VALUES.includes(u && u.avatar_privacy) ? u.avatar_privacy : 'everyone';
const presenceOf = (u) => PRESENCE_VALUES.includes(u && u.presence) ? u.presence : 'online';
// Viewer target ka avatar dekh sakta hai? self hamesha; everyone = koi bhi
// logged-in; friends = sirf accepted friends; nobody = sirf self.
// Blocked (either direction) = kabhi nahi (self chhod kar).
// areFriends/isBlockedEither neeche defined hain, par ye sirf runtime par
// call hota hai (module load ke baad), isliye const order safe hai.
async function canViewAvatar(viewerId, target) {
  if (!target || viewerId == null) return false;
  const vid = Number(viewerId);
  if (!vid) return false;
  if (vid === Number(target.id)) return true;
  if (await isBlockedEither(vid, target.id)) return false;
  const privacy = avatarPrivacyOf(target);
  if (privacy === 'everyone') return true;
  if (privacy === 'nobody') return false;
  return await areFriends(vid, target.id); // friends
}
// pubUser(u, viewerId, avatarAllowed):
// - viewerId = dekhne wale ka id (self ho to avatarPrivacy bhi milta hai).
// - avatarAllowed explicit ho to wahi final hai (pubUserFor DB check karke
//   deta hai: friendship + block). Na diya ho to sync-safe default: self ya
//   'everyone' par hi avatarUrl, friends/nobody par null (leak nahi hoga).
// - Purana pubUser(u) call bhi chalta hai, bas avatarUrl conservative rahega.
// Dhyaan: rows.map(pubUser) mat karo — map index ko viewerId bana dega.
function pubUser(u, viewerId, avatarAllowed) {
  if (!u) return null;
  const isSelf = viewerId != null && Number(viewerId) === Number(u.id);
  const canSeeAvatar = avatarAllowed !== undefined ? !!avatarAllowed
    : (isSelf || (viewerId != null && avatarPrivacyOf(u) === 'everyone'));
  const out = {
    id: u.id, username: u.username, displayName: u.display_name, email: u.email || null,
    avatarEmoji: u.avatar_emoji, avatarColor: u.avatar_color,
    avatarUrl: (canSeeAvatar && (u.avatar_data || u.avatar_file)) ? `/api/users/${u.id}/avatar?v=${u.avatar_updated || 0}` : null,
    bio: u.bio, profileComplete: !!u.profile_complete,
    privacyMsg: u.privacy_msg, notifEnabled: !!u.notif_enabled, accent: u.accent, theme: u.theme || 'dark', language: u.language || 'en',
    presence: presenceOf(u),
    online: now() - u.last_seen < 45000, lastSeen: u.last_seen, lastActive: u.last_seen, createdAt: u.created_at,
    isGoogle: !!u.google_id,
    role: OWNER_EMAIL ? (isOwnerEmailUser(u) ? 'owner' : 'user') : (u.role || 'user'),
    isAdmin: isAdminUser(u), verified: isAdminUser(u), ownerLocked: ownerLocked(), disabled: !!u.disabled,
  };
  if (isSelf) out.avatarPrivacy = avatarPrivacyOf(u); // sirf khud ko dikhta hai
  return out;
}
// Viewer-aware version: friendship/block DB se check karke avatarUrl decide.
async function pubUserFor(u, viewerId) {
  if (!u) return null;
  return pubUser(u, viewerId, await canViewAvatar(viewerId, u));
}
async function notify(userId, type, title, body = '') {
  title = String(title).replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, '').replace(/\s+/g, ' ').trim();
  const u = await q('SELECT notif_enabled FROM users WHERE id=?', userId);
  if (u && !u.notif_enabled && type === 'message') return;
  await run('INSERT INTO notifications(user_id,type,title,body,created_at) VALUES(?,?,?,?,?)', userId, type, title, body, now());
}
const areFriends = async (a, b) => !!await q('SELECT 1 x FROM friendships WHERE a=? AND b=?', Math.min(a, b), Math.max(a, b));
const isBlockedEither = async (a, b) => !!await q('SELECT 1 x FROM blocks WHERE (blocker=? AND blocked=?) OR (blocker=? AND blocked=?)', a, b, b, a);
const isMember = async (convId, userId) => !!await q('SELECT 1 x FROM members WHERE conv_id=? AND user_id=?', convId, userId);
const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}
const err = (res, code, message) => sendJson(res, code, { error: message });
function readBody(req, limit = 22 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('Body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (_) { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}



// ---------- Email (password reset) ----------
// SMTP env: SMTP_HOST, SMTP_PORT (587 default), SMTP_USER, SMTP_PASS,
// SMTP_FROM (default SMTP_USER), SMTP_SECURE=1 for port 465.
// SMTP_MOCK_FILE (dev/test only): email JSON us file me likhta hai, bhejta nahi.
const smtpConfigured = () => !!(process.env.SMTP_MOCK_FILE || (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS));
async function sendEmail(to, subject, html, text) {
  if (process.env.SMTP_MOCK_FILE) {
    fs.appendFileSync(process.env.SMTP_MOCK_FILE, JSON.stringify({ to, subject, html, text, at: now() }) + '\n');
    return;
  }
  if (!smtpConfigured()) throw new Error('SMTP not configured');
  const nodemailer = require('nodemailer');
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port,
    secure: process.env.SMTP_SECURE === '1' || port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transport.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject, html, text });
}
function resetEmailHtml(name, code) {
  return `<!doctype html><html><body style="margin:0;background:#05070d;font-family:Arial,Helvetica,sans-serif;color:#ffffff">
  <div style="max-width:520px;margin:0 auto;padding:36px 24px">
    <div style="text-align:center"><div style="font-size:34px;font-weight:900;letter-spacing:1px">KING <span style="color:#a5ff00;font-style:italic">Chat</span></div>
    <div style="color:#9aa7bd;letter-spacing:2px;font-size:12px;margin-top:4px">CONNECT • CHAT • SHARE</div></div>
    <div style="background:#0b1122;border:1px solid rgba(255,255,255,.12);border-radius:20px;padding:30px;margin-top:28px">
      <h1 style="font-size:22px;margin:0 0 12px">Reset your password</h1>
      <p style="color:#c7d2e4;line-height:1.65;margin:0">Hello ${name},</p>
      <p style="color:#c7d2e4;line-height:1.65">We received a request to reset your KING Chat password. Enter the verification code below in the app:</p>
      <div style="text-align:center;margin:26px 0"><span style="display:inline-block;background:linear-gradient(90deg,#a5ff00,#00e5ff,#168bff);color:#04140a;font-size:36px;font-weight:900;letter-spacing:10px;padding:16px 26px 16px 36px;border-radius:16px">${code}</span></div>
      <p style="color:#c7d2e4;line-height:1.65">This code expires in <b>10 minutes</b>. If you did not request a password reset, you can safely ignore this email — your password will not change.</p>
      <p style="color:#9aa7bd;font-size:13px;line-height:1.6">Never share this code with anyone. KING Chat will never ask for it outside the app.</p>
    </div>
    <p style="text-align:center;color:#66738a;font-size:12px;margin-top:22px">KING Chat — Connect • Chat • Share</p>
  </div></body></html>`;
}
const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// simple in-memory rate limit: key -> [timestamps]
const rateBuckets = new Map();
function rateLimited(key, max, windowMs) {
  const t = now();
  const arr = (rateBuckets.get(key) || []).filter((x) => t - x < windowMs);
  if (arr.length >= max) { rateBuckets.set(key, arr); return true; }
  arr.push(t); rateBuckets.set(key, arr);
  return false;
}
const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

// ---------- Domain helpers ----------
async function convSummary(conv, meId) {
  let title = conv.name, emoji = conv.avatar_emoji, other = null;
  if (conv.type === 'direct') {
    const o = await q(`SELECT u.* FROM members m JOIN users u ON u.id=m.user_id WHERE m.conv_id=? AND m.user_id!=?`, conv.id, meId);
    other = o ? await pubUserFor(o, meId) : null;
    title = other ? (other.displayName || other.username) : 'Chat';
    emoji = other ? other.avatarEmoji : '💬';
  }
  const last = await q('SELECT * FROM messages WHERE conv_id=? AND deleted=0 ORDER BY id DESC LIMIT 1', conv.id);
  const mem = await q('SELECT last_read FROM members WHERE conv_id=? AND user_id=?', conv.id, meId);
  const unread = (await q('SELECT COUNT(*) c FROM messages WHERE conv_id=? AND id>? AND sender_id!=? AND deleted=0', conv.id, mem ? mem.last_read : 0, meId)).c;
  const memberCount = (await q('SELECT COUNT(*) c FROM members WHERE conv_id=?', conv.id)).c;
  return {
    id: conv.id, type: conv.type, title, name: conv.name, category: conv.category,
    description: conv.description, isPublic: !!conv.is_public, ownerId: conv.owner_id,
    avatarEmoji: emoji, other, memberCount, unread,
    lastMessage: last ? { id: last.id, type: last.type, text: last.deleted ? '' : last.text, senderId: last.sender_id, createdAt: last.created_at } : null,
    createdAt: conv.created_at,
  };
}
async function messageOut(m, meId) {
  const sender = await q('SELECT * FROM users WHERE id=?', m.sender_id);
  let attachment = null;
  if (m.attachment_id) {
    const a = await q('SELECT * FROM attachments WHERE id=?', m.attachment_id);
    if (a) attachment = { id: a.id, filename: a.filename, mime: a.mime, size: a.size, url: `/api/files/${a.id}` };
  }
  let meta = {}; try { meta = JSON.parse(m.meta || '{}'); } catch (_) {}
  if (m.type === 'poll' && Array.isArray(meta.options)) {
    const votes = await qa('SELECT option_idx, COUNT(*) c FROM poll_votes WHERE message_id=? GROUP BY option_idx', m.id);
    meta.counts = meta.options.map((_, i) => { const v = votes.find((x) => x.option_idx === i); return v ? v.c : 0; });
    const mine = await q('SELECT option_idx FROM poll_votes WHERE message_id=? AND user_id=?', m.id, meId);
    meta.myVote = mine ? mine.option_idx : null;
    meta.totalVotes = meta.counts.reduce((a, b) => a + b, 0);
  }
  // read receipts: read if any other member last_read >= id (direct) / count for group
  const readers = (await q('SELECT COUNT(*) c FROM members WHERE conv_id=? AND user_id!=? AND last_read>=?', m.conv_id, m.sender_id, m.id)).c;
  let reply = null;
  if (m.reply_to) {
    const r = await q('SELECT * FROM messages WHERE id=?', m.reply_to);
    if (r) { const rs = await q('SELECT display_name,username FROM users WHERE id=?', r.sender_id); reply = { id: r.id, text: r.deleted ? 'Deleted message' : (r.text || r.type), senderName: rs ? (rs.display_name || rs.username) : '' }; }
  }
  return {
    id: m.id, convId: m.conv_id, senderId: m.sender_id,
    sender: sender ? await pubUserFor(sender, meId) : null,
    type: m.type, text: m.deleted ? '' : m.text, deleted: !!m.deleted,
    attachment, meta, reply, readers, createdAt: m.created_at,
  };
}
async function getOrCreateDirect(meId, otherId) {
  const existing = await q(`SELECT c.* FROM conversations c
    JOIN members m1 ON m1.conv_id=c.id AND m1.user_id=?
    JOIN members m2 ON m2.conv_id=c.id AND m2.user_id=?
    WHERE c.type='direct' LIMIT 1`, meId, otherId);
  if (existing) return existing;
  const r = await run("INSERT INTO conversations(type,created_at) VALUES('direct',?)", now());
  const cid = Number(r.lastInsertRowid);
  await run('INSERT INTO members(conv_id,user_id,joined_at) VALUES(?,?,?)', cid, meId, now());
  await run('INSERT INTO members(conv_id,user_id,joined_at) VALUES(?,?,?)', cid, otherId, now());
  return await q('SELECT * FROM conversations WHERE id=?', cid);
}
const ALLOWED_MIME_PREFIX = ['image/', 'video/', 'audio/'];
const ALLOWED_MIME = new Set(['application/pdf', 'application/zip', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain', 'text/csv', 'application/json', 'application/octet-stream']);
async function saveAttachment(convId, uploaderId, file) {
  // file: {filename, mime, dataBase64}
  const filename = String(file.filename || 'file').slice(0, 180).replace(/[\\/]/g, '_');
  const mime = String(file.mime || 'application/octet-stream').toLowerCase();
  if (!ALLOWED_MIME_PREFIX.some((p) => mime.startsWith(p)) && !ALLOWED_MIME.has(mime)) throw new Error('Ye file type allowed nahi hai');
  const buf = Buffer.from(String(file.dataBase64 || ''), 'base64');
  if (!buf.length) throw new Error('File empty hai');
  if (buf.length > MAX_UPLOAD) throw new Error('File 15MB se badi hai');
  const ext = (path.extname(filename).match(/^\.[a-zA-Z0-9]{1,8}$/) || [''])[0];
  const stored = crypto.randomBytes(16).toString('hex') + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, stored), buf);
  const r = await run('INSERT INTO attachments(conv_id,uploader,filename,mime,size,stored,created_at) VALUES(?,?,?,?,?,?,?)',
    convId, uploaderId, filename, mime, buf.length, stored, now());
  return Number(r.lastInsertRowid);
}

// ---------- Calls (WebRTC signaling) ----------
// Media browser-to-browser (WebRTC) chalta hai; server sirf signaling
// store/relay karta hai: call state, participants, offer/answer/ICE/bye.
// Clients polling se lete hain: GET /api/calls/incoming (ring) aur
// GET /api/calls/:id/signals?after=N (SDP/ICE), jaise messages polling.
const CALL_RING_TIMEOUT_MS = 60 * 1000; // 60s ring, phir missed
const CALL_ACTIVE_STATES = ['ringing', 'connecting', 'connected'];
const fmtCallDuration = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(sec).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};
// viewerId = payload dekhne wala; usi ke hisaab se avatarUrl privacy +
// dnd flag (viewer DND ho to frontend ringtone silence kar sakta hai,
// call phir bhi deliver hoti hai, auto-decline nahi).
async function callOut(call, viewerId) {
  if (!call) return null;
  const caller = await q('SELECT * FROM users WHERE id=?', call.caller_id);
  const rows = await qa(`SELECT cp.state AS p_state, cp.joined_at AS p_joined, u.*
    FROM call_participants cp JOIN users u ON u.id=cp.user_id WHERE cp.call_id=?
    ORDER BY CASE WHEN cp.user_id=? THEN 0 ELSE 1 END, cp.user_id`, call.id, call.caller_id);
  const viewerRow = viewerId == null ? null : rows.find((r) => Number(r.id) === Number(viewerId));
  const viewerPresence = viewerRow ? presenceOf(viewerRow) : null;
  return {
    id: call.id, type: call.type, state: call.state, convId: call.conv_id || null,
    callerId: call.caller_id, caller: caller ? await pubUserFor(caller, viewerId) : null,
    participants: await Promise.all(rows.map(async (r) => ({
      user: await pubUserFor(r, viewerId), state: r.p_state, joinedAt: r.p_joined || null,
      presence: presenceOf(r), dnd: presenceOf(r) === 'dnd',
    }))),
    viewerPresence, dnd: viewerPresence === 'dnd',
    createdAt: call.created_at, updatedAt: call.updated_at,
    connectedAt: call.connected_at || null, endedAt: call.ended_at || null,
  };
}
// Terminal transition (ek hi baar) + conv me call-history system message.
async function finishCall(call, finalState) {
  if (!call || !CALL_ACTIVE_STATES.includes(call.state)) return false;
  const t = now();
  await run('UPDATE calls SET state=?, ended_at=?, updated_at=? WHERE id=?', finalState, t, t, call.id);
  if (call.conv_id) {
    const label = call.type === 'video' ? 'Video call' : 'Voice call';
    let text, durationSec = null;
    if (finalState === 'missed') text = `Missed ${call.type} call`;
    else if (finalState === 'declined') text = `${label} declined`;
    else if (finalState === 'failed') text = `${label} failed`;
    else if (call.connected_at) {
      durationSec = Math.max(0, Math.floor((t - call.connected_at) / 1000));
      text = `${label} ended • ${fmtCallDuration(t - call.connected_at)}`;
    } else text = `Missed ${call.type} call`; // connect hone se pehle cut = missed
    try {
      await run('INSERT INTO messages(conv_id,sender_id,type,text,meta,created_at) VALUES(?,?,?,?,?,?)',
        call.conv_id, call.caller_id, 'system', text,
        JSON.stringify({ callId: call.id, callType: call.type, callState: finalState, durationSec }), t);
    } catch (_) { /* history message fail ho to call end phir bhi pakka */ }
  }
  return true;
}
// Ringing call 60s se purani -> missed (read/create/busy-check par lazy expire).
async function expireStaleCalls() {
  const rows = await qa("SELECT * FROM calls WHERE state='ringing' AND created_at<?", now() - CALL_RING_TIMEOUT_MS);
  for (const c of rows) await finishCall(c, 'missed');
}
async function freshCall(callId) {
  await expireStaleCalls();
  return await q('SELECT * FROM calls WHERE id=?', callId);
}
// Busy = active (ringing/connecting/connected) call me accepted/ringing
// participant (caller accepted hota hai, isliye wo bhi cover hai).
async function userBusyInCall(userId) {
  await expireStaleCalls();
  return !!await q(`SELECT c.id FROM calls c JOIN call_participants cp ON cp.call_id=c.id
    WHERE cp.user_id=? AND cp.state IN ('accepted','ringing')
    AND c.state IN ('ringing','connecting','connected') LIMIT 1`, userId);
}
const callParticipant = async (callId, userId) =>
  await q('SELECT * FROM call_participants WHERE call_id=? AND user_id=?', callId, userId);
// Decline/ringing-leave ke baad: koi ringing/accepted callee bacha hi nahi
// (caller akela) -> call declined band karo. Group me baaki chalte rehte hain.
async function maybeFinishAfterDecline(call) {
  const others = await qa('SELECT state FROM call_participants WHERE call_id=? AND user_id!=?', call.id, call.caller_id);
  if (others.length && others.every((o) => !['ringing', 'accepted'].includes(o.state)))
    return await finishCall(call, 'declined');
  return false;
}

// ---------- API ----------
async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method;
  const body = (method === 'POST' || method === 'PUT' || method === 'PATCH') ? await readBody(req) : {};
  const me = await authUser(req);
  const needAuth = () => { if (!me) { err(res, 401, 'Login karo pehle'); return true; } return false; };

  if (p === '/api/health') return sendJson(res, 200, { ok: true, app: 'KING Chat', version: '3.0.0', googleConfigured: googleConfigured(), database: USE_PG ? 'postgres' : 'sqlite', ownerLocked: ownerLocked(), smtpConfigured: smtpConfigured() });
  if (p === '/api/config') return sendJson(res, 200, { googleConfigured: googleConfigured(), redirectUri: googleRedirectUri(req), maxUploadMB: 15, ownerLocked: ownerLocked(), smtpConfigured: smtpConfigured() });

  // --- Google setup: King apni Client ID/Secret ek baar yahan paste karta hai ---
  if (p === '/api/setup/google' && method === 'POST') {
    if (googleConfigured() && !me) return err(res, 403, 'Google login already set hai. Change karne ke liye pehle login karo.');
    const clientId = String(body.clientId || '').trim();
    const clientSecret = String(body.clientSecret || '').trim();
    const redirectUri = String(body.redirectUri || '').trim();
    if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId))
      return err(res, 400, 'Client ID sahi nahi lag rahi — wo .apps.googleusercontent.com par khatam honi chahiye');
    if (clientSecret.length < 10) return err(res, 400, 'Client Secret sahi nahi lag rahi — Google Console se pura copy karo');
    if (redirectUri && !/^https?:\/\/[^\s]+\/auth\/google\/callback$/.test(redirectUri))
      return err(res, 400, 'Redirect URI /auth/google/callback par khatam honi chahiye');
    googleFileCfg = { clientId, clientSecret, redirectUri: redirectUri || googleRedirectUri(req) };
    fs.writeFileSync(GOOGLE_CONFIG_FILE, JSON.stringify(googleFileCfg, null, 2), { mode: 0o600 });
    try { fs.chmodSync(GOOGLE_CONFIG_FILE, 0o600); } catch (_) {}
    console.log('[google] Google Sign-In configured via setup screen');
    return sendJson(res, 200, { ok: true, googleConfigured: true });
  }

  // --- Auth: username/password ---
  if (p === '/api/auth/register' && method === 'POST') {
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    const displayName = String(body.displayName || username).trim().slice(0, 40);
    const email = String(body.email || '').trim().toLowerCase() || null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(res, 400, 'Email sahi nahi lag rahi');
    if (email && await q('SELECT 1 x FROM users WHERE lower(email)=lower(?)', email)) return err(res, 409, 'Ye email pehle se registered hai — Google se login karo ya username se sign in karo');
    if (!USERNAME_RE.test(username)) return err(res, 400, 'Username 3-20 characters, sirf letters/numbers/_ allowed');
    if (password.length < 6) return err(res, 400, 'Password kam se kam 6 characters ka rakho');
    if (await q('SELECT 1 x FROM users WHERE lower(username)=lower(?)', username)) return err(res, 409, 'Ye username already taken hai');
    const role = OWNER_EMAIL ? 'user' : ((OWNER_USERNAME && username.toLowerCase() === OWNER_USERNAME) ? 'owner' : await firstUserRole());
    const r = await run(`INSERT INTO users(username,display_name,email,password_hash,profile_complete,role,last_seen,created_at) VALUES(?,?,?,?,?,?,?,?)`,
      username, displayName, email, hashPassword(password), 0, role, now(), now());
    const sessionToken = await createSession(req, res, Number(r.lastInsertRowid));
    return sendJson(res, 201, { sessionToken, user: pubUser(await q('SELECT * FROM users WHERE id=?', Number(r.lastInsertRowid)), Number(r.lastInsertRowid)) });
  }
  if (p === '/api/auth/login' && method === 'POST') {
    const username = String(body.username || '').trim();
    const u = await q('SELECT * FROM users WHERE lower(username)=lower(?)', username);
    if (!u || !verifyPassword(String(body.password || ''), u.password_hash)) return err(res, 401, 'Username ya password galat hai');
    if (u.disabled) return err(res, 403, 'Ye account owner ne disable kar diya hai');
    if (!OWNER_EMAIL && OWNER_USERNAME && String(u.username).toLowerCase() === OWNER_USERNAME && u.role !== 'owner') { await run("UPDATE users SET role='owner' WHERE id=?", u.id); u.role = 'owner'; }
    await run('UPDATE users SET last_seen=? WHERE id=?', now(), u.id);
    const sessionToken = await createSession(req, res, u.id);
    return sendJson(res, 200, { sessionToken, user: pubUser(u, u.id) });
  }
  if (p === '/api/auth/logout' && method === 'POST') { await clearSession(req, res); return sendJson(res, 200, { ok: true }); }
  if (p === '/api/auth/me') { if (needAuth()) return; return sendJson(res, 200, { user: pubUser(me, me.id), sessionToken: cookie(req, 'kc_session') }); }
  if (p === '/api/auth/username-available') {
    const username = String(url.searchParams.get('username') || '').trim();
    if (!USERNAME_RE.test(username)) return sendJson(res, 200, { available: false, reason: '3-20 chars, letters/numbers/_' });
    const taken = await q('SELECT id FROM users WHERE lower(username)=lower(?)', username);
    return sendJson(res, 200, { available: !taken || (me && taken.id === me.id) });
  }



  // --- Forgot / reset / change password ---
  if (p === '/api/auth/forgot-password' && method === 'POST') {
    if (!smtpConfigured()) return err(res, 503, 'Password reset by email is not configured on this server yet. Please contact the app owner.');
    const email = String(body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(res, 400, 'Please enter a valid email address.');
    if (rateLimited('forgot:' + clientIp(req) + ':' + email, 5, 3600e3))
      return err(res, 429, 'Too many reset requests. Please try again later.');
    const generic = { ok: true, message: 'If an account exists for this email, a verification code has been sent to it.' };
    const u = await q('SELECT * FROM users WHERE lower(email)=lower(?)', email);
    if (!u || u.disabled) return sendJson(res, 200, generic); // email exists hai ya nahi, reveal nahi
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    await run('DELETE FROM password_resets WHERE user_id=?', u.id);
    await run('INSERT INTO password_resets(user_id,code_hash,expires,attempts,created_at) VALUES(?,?,?,0,?)',
      u.id, sha(code + ':' + u.id), now() + 10 * 60e3, now());
    try {
      await sendEmail(email, 'Your KING Chat password reset code',
        resetEmailHtml(escHtml(u.display_name || u.username || 'there'), code),
        `Hello ${u.display_name || u.username || 'there'},\n\nYour KING Chat password reset code is: ${code}\nIt expires in 10 minutes. If you did not request this, ignore this email.\n\nKING Chat — Connect • Chat • Share`);
    } catch (e) {
      console.error('[email] reset code send fail:', e.message);
      await run('DELETE FROM password_resets WHERE user_id=?', u.id);
      return err(res, 502, 'We could not send the email right now. Please try again in a few minutes.');
    }
    return sendJson(res, 200, generic);
  }
  if (p === '/api/auth/reset-password' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const code = String(body.code || '').trim();
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 6) return err(res, 400, 'Password must be at least 6 characters.');
    if (rateLimited('reset:' + clientIp(req) + ':' + email, 10, 3600e3))
      return err(res, 429, 'Too many attempts. Please try again later.');
    const u = await q('SELECT * FROM users WHERE lower(email)=lower(?)', email);
    const bad = () => err(res, 400, 'The code is incorrect or has expired. Please request a new code.');
    if (!u) return bad();
    const r = await q('SELECT * FROM password_resets WHERE user_id=? ORDER BY id DESC LIMIT 1', u.id);
    if (!r || r.expires < now() || r.attempts >= 5) { if (r) await run('DELETE FROM password_resets WHERE id=?', r.id); return bad(); }
    const okCode = /^[0-9]{6}$/.test(code) &&
      crypto.timingSafeEqual(Buffer.from(sha(code + ':' + u.id)), Buffer.from(r.code_hash));
    if (!okCode) { await run('UPDATE password_resets SET attempts=attempts+1 WHERE id=?', r.id); return bad(); }
    await run('UPDATE users SET password_hash=? WHERE id=?', hashPassword(newPassword), u.id);
    await run('DELETE FROM password_resets WHERE user_id=?', u.id);
    await run('DELETE FROM sessions WHERE user_id=?', u.id); // sab devices logout, naya password se login
    return sendJson(res, 200, { ok: true, message: 'Your password has been reset. Please sign in with your new password.' });
  }
  if (p === '/api/auth/change-password' && method === 'POST') {
    if (needAuth()) return;
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 6) return err(res, 400, 'Password must be at least 6 characters.');
    if (me.password_hash && !verifyPassword(String(body.currentPassword || ''), me.password_hash))
      return err(res, 401, 'Your current password is incorrect.');
    await run('UPDATE users SET password_hash=? WHERE id=?', hashPassword(newPassword), me.id);
    const t = cookie(req, 'kc_session');
    if (t) await run('DELETE FROM sessions WHERE user_id=? AND token_hash!=?', me.id, sha(t));
    return sendJson(res, 200, { ok: true, message: 'Your password has been changed.' });
  }

  // --- Google native sign-in (Android app ke andar, browser nahi) ---
  if (p === '/api/auth/google/native' && method === 'POST') {
    const idToken = String(body.idToken || '');
    if (!idToken) return err(res, 400, 'Google ID token nahi mila');
    const cfg = googleCfg();
    if (!cfg.id) return err(res, 400, 'Google login set nahi hai');
    let info;
    try {
      const vRes = await fetch((process.env.GOOGLE_TOKENINFO_URL || 'https://oauth2.googleapis.com/tokeninfo') + '?id_token=' + encodeURIComponent(idToken));
      info = await vRes.json();
      if (!vRes.ok || !info.sub) throw new Error('invalid');
    } catch (_) { return err(res, 401, 'Google token verify nahi hua, dobara try karo'); }
    if (info.aud !== cfg.id) return err(res, 401, 'Google token is app ke liye nahi hai');
    if (!['accounts.google.com', 'https://accounts.google.com'].includes(info.iss)) return err(res, 401, 'Google token issuer galat hai');
    if (info.exp && Number(info.exp) * 1000 < now()) return err(res, 401, 'Google token expire ho gaya, dobara login karo');
    try {
      const user = await googleUserFromInfo(info);
      const sessionToken = await createSession(req, res, user.id);
      return sendJson(res, 200, { sessionToken, user: pubUser(user, user.id) });
    } catch (e) { return err(res, 403, e.message); }
  }

  // --- Owner/Admin panel ---
  if (p.startsWith('/api/admin/')) {
    if (needAuth()) return;
    await syncOwnerRoles();
    if (!isAdminUser(me)) return err(res, 403, OWNER_EMAIL ? 'Access denied. The Owner Panel is restricted to the owner account.' : 'Sirf owner/admin ke liye hai');
    const dayStart = new Date(); dayStart.setHours(0,0,0,0);
    if (p === '/api/admin/stats') {
      const c = async (sql, ...a) => (await q(sql, ...a)).c;
      return sendJson(res, 200, {
        totalUsers: await c('SELECT COUNT(*) c FROM users'),
        joinedToday: await c('SELECT COUNT(*) c FROM users WHERE created_at>=?', dayStart.getTime()),
        joined7d: await c('SELECT COUNT(*) c FROM users WHERE created_at>=?', now() - 7*864e5),
        onlineNow: await c('SELECT COUNT(*) c FROM users WHERE last_seen>? AND disabled=0', now() - 45000),
        totalGroups: await c("SELECT COUNT(*) c FROM conversations WHERE type='group'"),
        totalMessages: await c('SELECT COUNT(*) c FROM messages WHERE deleted=0'),
        recentJoins: await Promise.all((await qa('SELECT * FROM users ORDER BY created_at DESC LIMIT 10')).map((u) => pubUserFor(u, me.id))),
      });
    }
    if (p === '/api/admin/users') {
      return sendJson(res, 200, { users: await Promise.all((await qa('SELECT * FROM users ORDER BY created_at DESC')).map((u) => pubUserFor(u, me.id))) });
    }
    const m = p.match(/^\/api\/admin\/users\/(\d+)\/(role|disable|delete)$/);
    if (m && method === 'POST') {
      const target = await q('SELECT * FROM users WHERE id=?', +m[1]);
      if (!target) return err(res, 404, 'User nahi mila');
      if (target.id === me.id) return err(res, 400, 'Apne aap par ye action nahi kar sakte');
      if (target.role === 'owner' || isOwnerEmailUser(target)) return err(res, 403, 'Owner ko change nahi kar sakte');
      if (m[2] === 'role') {
        if (OWNER_EMAIL) return err(res, 403, 'Owner Panel locked hai — koi aur admin nahi ban sakta');
        const role = body.role === 'admin' ? 'admin' : 'user';
        await run('UPDATE users SET role=? WHERE id=?', role, target.id);
        return sendJson(res, 200, { ok: true, user: await pubUserFor(await q('SELECT * FROM users WHERE id=?', target.id), me.id) });
      }
      if (m[2] === 'disable') {
        const dis = body.disabled ? 1 : 0;
        await run('UPDATE users SET disabled=? WHERE id=?', dis, target.id);
        if (dis) await run('DELETE FROM sessions WHERE user_id=?', target.id);
        return sendJson(res, 200, { ok: true, user: await pubUserFor(await q('SELECT * FROM users WHERE id=?', target.id), me.id) });
      }
      // delete user + related rows
      for (const sql of [
        'DELETE FROM sessions WHERE user_id=?','DELETE FROM members WHERE user_id=?',
        'DELETE FROM friend_requests WHERE from_id=? OR to_id=?','DELETE FROM friendships WHERE a=? OR b=?',
        'DELETE FROM blocks WHERE blocker=? OR blocked=?','DELETE FROM notifications WHERE user_id=?',
        'DELETE FROM typing WHERE user_id=?','DELETE FROM poll_votes WHERE user_id=?']) {
        try { sql.includes('OR') ? await run(sql, target.id, target.id) : await run(sql, target.id); } catch (_) {}
      }
      await run('DELETE FROM users WHERE id=?', target.id);
      return sendJson(res, 200, { ok: true });
    }
    return err(res, 404, 'Admin endpoint nahi mila');
  }

  // --- Profile ---
  if (p === '/api/profile' && method === 'POST') {
    if (needAuth()) return;
    const username = String(body.username || me.username || '').trim();
    if (!USERNAME_RE.test(username)) return err(res, 400, 'Username 3-20 characters, sirf letters/numbers/_');
    const taken = await q('SELECT id FROM users WHERE lower(username)=lower(?) AND id!=?', username, me.id);
    if (taken) return err(res, 409, 'Ye username already taken hai');
    // Avatar DATABASE me save hota hai (base64) — disk ephemeral hai,
    // isliye file wala avatar dusro ko nahi dikhta tha / redeploy par ud jata tha.
    let avatarData = me.avatar_data || null, avatarMime = me.avatar_mime || null, avatarUpdated = me.avatar_updated || 0;
    if (body.removeAvatar) { avatarData = null; avatarMime = null; avatarUpdated = now(); }
    if (body.avatarImage && body.avatarImage.dataBase64) {
      const mime = String(body.avatarImage.mime || '').toLowerCase();
      if (!/^image\/(png|jpe?g|webp|gif)$/.test(mime)) return err(res, 400, 'Profile photo must be a PNG, JPG, WebP or GIF image.');
      const buf = Buffer.from(body.avatarImage.dataBase64, 'base64');
      if (!buf.length) return err(res, 400, 'Profile photo is empty.');
      if (buf.length > 3 * 1024 * 1024) return err(res, 400, 'Profile photo must be smaller than 3 MB.');
      avatarData = buf.toString('base64'); avatarMime = mime; avatarUpdated = now();
    }
    await run(`UPDATE users SET username=?,display_name=?,bio=?,avatar_emoji=?,avatar_color=?,avatar_data=?,avatar_mime=?,avatar_updated=?,avatar_file=NULL,profile_complete=1 WHERE id=?`,
      username, String(body.displayName || username).slice(0, 40), String(body.bio || '').slice(0, 160),
      String(body.avatarEmoji || '👑').slice(0, 8), String(body.avatarColor || '#168BFF').slice(0, 16),
      avatarData, avatarMime, avatarUpdated, me.id);
    checkpointDb(); // profile_complete=1 pakka disk par save
    return sendJson(res, 200, { user: pubUser(await q('SELECT * FROM users WHERE id=?', me.id), me.id) });
  }
  if (p === '/api/settings' && method === 'POST') {
    if (needAuth()) return;
    if (body.privacyMsg && !['friends', 'everyone'].includes(body.privacyMsg)) return err(res, 400, 'Invalid privacy');
    if (body.theme && !['dark', 'light'].includes(body.theme)) return err(res, 400, 'Invalid theme');
    if (body.language && !/^[a-z]{2,3}$/.test(body.language)) return err(res, 400, 'Invalid language');
    if (body.avatarPrivacy !== undefined && !AVATAR_PRIVACY_VALUES.includes(body.avatarPrivacy)) return err(res, 400, 'Invalid avatar privacy');
    if (body.presence !== undefined && !PRESENCE_VALUES.includes(body.presence)) return err(res, 400, 'Invalid presence');
    await run('UPDATE users SET privacy_msg=COALESCE(?,privacy_msg), notif_enabled=COALESCE(?,notif_enabled), accent=COALESCE(?,accent), theme=COALESCE(?,theme), language=COALESCE(?,language), avatar_privacy=COALESCE(?,avatar_privacy), presence=COALESCE(?,presence) WHERE id=?',
      body.privacyMsg || null, body.notifEnabled === undefined ? null : (body.notifEnabled ? 1 : 0),
      body.accent ? String(body.accent).slice(0, 16) : null, body.theme || null, body.language || null,
      body.avatarPrivacy || null, body.presence || null, me.id);
    return sendJson(res, 200, { user: pubUser(await q('SELECT * FROM users WHERE id=?', me.id), me.id) });
  }
  if (p === '/api/account/delete' && method === 'POST') {
    if (needAuth()) return;
    await run('DELETE FROM sessions WHERE user_id=?', me.id);
    await run('DELETE FROM members WHERE user_id=?', me.id);
    await run('DELETE FROM friendships WHERE a=? OR b=?', me.id, me.id);
    await run('DELETE FROM friend_requests WHERE from_id=? OR to_id=?', me.id, me.id);
    await run('DELETE FROM notifications WHERE user_id=?', me.id);
    await run('UPDATE users SET username=NULL,email=NULL,google_id=NULL,password_hash=NULL,display_name=?,bio=?,avatar_data=NULL,avatar_mime=NULL,avatar_file=NULL WHERE id=?', 'Deleted User', '', me.id);
    await clearSession(req, res);
    return sendJson(res, 200, { ok: true });
  }
  const avatarMatch = p.match(/^\/api\/(?:users\/)?(\d+)\/avatar$/) || p.match(/^\/api\/avatar\/(\d+)$/);
  if (avatarMatch) {
    // Avatar privacy: self hamesha; everyone = koi bhi logged-in;
    // friends = sirf accepted friends; nobody = sirf self; blocked = 403.
    if (needAuth()) return;
    const u = await q('SELECT id,avatar_data,avatar_mime,avatar_file,avatar_updated,avatar_privacy FROM users WHERE id=?', +avatarMatch[1]);
    if (!u) return err(res, 404, 'No avatar');
    if (!await canViewAvatar(me.id, u)) return err(res, 403, 'Avatar private hai');
    if (u.avatar_data) {
      const buf = Buffer.from(u.avatar_data, 'base64');
      // private/no-store: privacy badalte hi purani cached photo na dikhe
      res.writeHead(200, { 'Content-Type': u.avatar_mime || 'image/jpeg', 'Content-Length': buf.length, 'Cache-Control': 'private, no-store' });
      return res.end(buf);
    }
    if (!u.avatar_file) return err(res, 404, 'No avatar');
    const fp = path.join(UPLOAD_DIR, path.basename(u.avatar_file));
    if (!fs.existsSync(fp)) return err(res, 404, 'No avatar');
    res.writeHead(200, { 'Content-Type': fp.endsWith('.png') ? 'image/png' : 'image/jpeg', 'Cache-Control': 'private, no-store' });
    return fs.createReadStream(fp).pipe(res);
  }

  // --- Users / search / friends ---
  if (p === '/api/users/search') {
    if (needAuth()) return;
    const term = '%' + String(url.searchParams.get('q') || '').replace(/[%_]/g, '') + '%';
    const rows = await qa(`SELECT * FROM users WHERE id!=? AND profile_complete=1 AND username IS NOT NULL
      AND (lower(username) LIKE lower(?) OR lower(display_name) LIKE lower(?)) ORDER BY username LIMIT 30`, me.id, term, term);
    return sendJson(res, 200, { users: await Promise.all(rows.map(async (u) => ({ ...await pubUserFor(u, me.id), relation: await relation(me.id, u.id) }))) });
  }
  async function relation(a, b) {
    if (await areFriends(a, b)) return 'friends';
    if (await q("SELECT 1 x FROM friend_requests WHERE from_id=? AND to_id=? AND status='pending'", a, b)) return 'sent';
    if (await q("SELECT 1 x FROM friend_requests WHERE from_id=? AND to_id=? AND status='pending'", b, a)) return 'incoming';
    if (await q('SELECT 1 x FROM blocks WHERE blocker=? AND blocked=?', a, b)) return 'blocked';
    return 'none';
  }
  if (p === '/api/friends') {
    if (needAuth()) return;
    const rows = await qa(`SELECT u.* FROM friendships f JOIN users u ON u.id=(CASE WHEN f.a=? THEN f.b ELSE f.a END)
      WHERE f.a=? OR f.b=? ORDER BY u.display_name`, me.id, me.id, me.id);
    return sendJson(res, 200, { friends: await Promise.all(rows.map((u) => pubUserFor(u, me.id))) });
  }
  if (p === '/api/friends/requests') {
    if (needAuth()) return;
    const incoming = await qa(`SELECT r.id AS "reqId", r.created_at AS req_created_at, u.* FROM friend_requests r JOIN users u ON u.id=r.from_id
      WHERE r.to_id=? AND r.status='pending' ORDER BY r.id DESC`, me.id);
    const sent = await qa(`SELECT r.id AS "reqId", r.created_at AS req_created_at, u.* FROM friend_requests r JOIN users u ON u.id=r.to_id
      WHERE r.from_id=? AND r.status='pending' ORDER BY r.id DESC`, me.id);
    const map = async (r) => ({ requestId: r.reqId, createdAt: r.req_created_at, user: await pubUserFor(r, me.id) });
    return sendJson(res, 200, { incoming: await Promise.all(incoming.map(map)), sent: await Promise.all(sent.map(map)) });
  }
  if (p === '/api/friends/request' && method === 'POST') {
    if (needAuth()) return;
    const toId = +body.userId;
    if (!toId || toId === me.id) return err(res, 400, 'Invalid user');
    const target = await q('SELECT * FROM users WHERE id=?', toId);
    if (!target) return err(res, 404, 'User nahi mila');
    if (await isBlockedEither(me.id, toId)) return err(res, 403, 'Block hai, request nahi bhej sakte');
    if (await areFriends(me.id, toId)) return err(res, 409, 'Already friends ho');
    if (await q("SELECT 1 x FROM friend_requests WHERE from_id=? AND to_id=? AND status='pending'", me.id, toId)) return err(res, 409, 'Request already bheji hui hai');
    // if they already requested me, auto-accept
    const reverse = await q("SELECT * FROM friend_requests WHERE from_id=? AND to_id=? AND status='pending'", toId, me.id);
    if (reverse) {
      await run("UPDATE friend_requests SET status='accepted' WHERE id=?", reverse.id);
      await run('INSERT OR IGNORE INTO friendships(a,b,created_at) VALUES(?,?,?)', Math.min(me.id, toId), Math.max(me.id, toId), now());
      await notify(toId, 'friend_accepted', 'Friend request accepted 🎉', `${me.display_name || me.username} ne tumhari request accept ki`);
      return sendJson(res, 200, { ok: true, relation: 'friends' });
    }
    await run('INSERT INTO friend_requests(from_id,to_id,status,created_at) VALUES(?,?,?,?)', me.id, toId, 'pending', now());
    await notify(toId, 'friend_request', 'New friend request 👑', `${me.display_name || me.username} (@${me.username}) ne friend request bheji`);
    return sendJson(res, 201, { ok: true, relation: 'sent' });
  }
  const reqAction = p.match(/^\/api\/friends\/request\/(\d+)\/(accept|decline|cancel)$/);
  if (reqAction && method === 'POST') {
    if (needAuth()) return;
    const r = await q('SELECT * FROM friend_requests WHERE id=?', +reqAction[1]);
    if (!r || r.status !== 'pending') return err(res, 404, 'Request nahi mili');
    const action = reqAction[2];
    if (action === 'accept') {
      if (r.to_id !== me.id) return err(res, 403, 'Not allowed');
      await run("UPDATE friend_requests SET status='accepted' WHERE id=?", r.id);
      await run('INSERT OR IGNORE INTO friendships(a,b,created_at) VALUES(?,?,?)', Math.min(r.from_id, r.to_id), Math.max(r.from_id, r.to_id), now());
      await notify(r.from_id, 'friend_accepted', 'Friend request accepted 🎉', `${me.display_name || me.username} ne tumhari request accept ki`);
    } else if (action === 'decline') {
      if (r.to_id !== me.id) return err(res, 403, 'Not allowed');
      await run("UPDATE friend_requests SET status='declined' WHERE id=?", r.id);
    } else {
      if (r.from_id !== me.id) return err(res, 403, 'Not allowed');
      await run("UPDATE friend_requests SET status='cancelled' WHERE id=?", r.id);
    }
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/friends/remove' && method === 'POST') {
    if (needAuth()) return;
    await run('DELETE FROM friendships WHERE a=? AND b=?', Math.min(me.id, +body.userId), Math.max(me.id, +body.userId));
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/friends/block' && method === 'POST') {
    if (needAuth()) return;
    const other = +body.userId;
    if (body.unblock) await run('DELETE FROM blocks WHERE blocker=? AND blocked=?', me.id, other);
    else {
      await run('INSERT OR IGNORE INTO blocks(blocker,blocked) VALUES(?,?)', me.id, other);
      await run('DELETE FROM friendships WHERE a=? AND b=?', Math.min(me.id, other), Math.max(me.id, other));
    }
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/discover/people') {
    if (needAuth()) return;
    const rows = await qa(`SELECT * FROM users WHERE id!=? AND profile_complete=1 AND username IS NOT NULL ORDER BY created_at DESC LIMIT 30`, me.id);
    return sendJson(res, 200, { users: await Promise.all(rows.map(async (u) => ({ ...await pubUserFor(u, me.id), relation: await relation(me.id, u.id) }))) });
  }

  // --- Conversations / groups ---
  if (p === '/api/conversations') {
    if (needAuth()) return;
    const rows = await qa(`SELECT c.* FROM conversations c JOIN members m ON m.conv_id=c.id WHERE m.user_id=?`, me.id);
    const list = (await Promise.all(rows.map((c) => convSummary(c, me.id))))
      .sort((a, b) => ((b.lastMessage?.createdAt || b.createdAt) - (a.lastMessage?.createdAt || a.createdAt)));
    return sendJson(res, 200, { conversations: list });
  }
  if (p === '/api/conversations/direct' && method === 'POST') {
    if (needAuth()) return;
    const otherId = +body.userId;
    const other = await q('SELECT * FROM users WHERE id=?', otherId);
    if (!other || otherId === me.id) return err(res, 400, 'Invalid user');
    if (await isBlockedEither(me.id, otherId)) return err(res, 403, 'Block hai, chat nahi ho sakti');
    if (!await areFriends(me.id, otherId) && other.privacy_msg !== 'everyone')
      return err(res, 403, 'Pehle friend bano, phir chat karo (user ki privacy: friends only)');
    const conv = await getOrCreateDirect(me.id, otherId);
    return sendJson(res, 200, { conversation: await convSummary(conv, me.id) });
  }
  if (p === '/api/groups' && method === 'GET') {
    if (needAuth()) return;
    const cat = url.searchParams.get('category');
    let rows = await qa(`SELECT c.* FROM conversations c WHERE c.type='group' AND c.is_public=1 ORDER BY c.id DESC LIMIT 60`);
    if (cat && cat !== 'All') rows = rows.filter((r) => r.category === cat);
    return sendJson(res, 200, {
      groups: await Promise.all(rows.map(async (c) => ({ ...await convSummary(c, me.id), joined: await isMember(c.id, me.id) }))),
    });
  }
  if (p === '/api/groups' && method === 'POST') {
    if (needAuth()) return;
    const name = String(body.name || '').trim().slice(0, 60);
    if (name.length < 2) return err(res, 400, 'Group name kam se kam 2 characters');
    const cats = ['Gaming', 'Minecraft', 'Anime', 'Tech', 'General', 'Study', 'Music', 'Sports'];
    const category = cats.includes(body.category) ? body.category : 'General';
    const r = await run(`INSERT INTO conversations(type,name,category,description,is_public,owner_id,avatar_emoji,created_at) VALUES('group',?,?,?,?,?,?,?)`,
      name, category, String(body.description || '').slice(0, 200), body.isPublic === false ? 0 : 1, me.id,
      String(body.avatarEmoji || '👑').slice(0, 8), now());
    const cid = Number(r.lastInsertRowid);
    await run("INSERT INTO members(conv_id,user_id,role,joined_at) VALUES(?,?,'admin',?)", cid, me.id, now());
    if (Array.isArray(body.memberIds)) {
      for (const uid of body.memberIds.slice(0, 50)) {
        if (+uid !== me.id && await q('SELECT 1 x FROM users WHERE id=?', +uid)) {
          await run("INSERT OR IGNORE INTO members(conv_id,user_id,role,joined_at) VALUES(?,?,'member',?)", cid, +uid, now());
          await notify(+uid, 'group', 'Group me add kiya gaya 👑', `Tumhe "${name}" group me add kiya gaya`);
        }
      }
    }
    await run('INSERT INTO messages(conv_id,sender_id,type,text,created_at) VALUES(?,?,?,?,?)', cid, me.id, 'system', `${me.display_name || me.username} ne group banaya 👑`, now());
    return sendJson(res, 201, { conversation: await convSummary(await q('SELECT * FROM conversations WHERE id=?', cid), me.id) });
  }
  const groupAction = p.match(/^\/api\/groups\/(\d+)\/(join|leave|members)$/);
  if (groupAction) {
    if (needAuth()) return;
    const cid = +groupAction[1]; const conv = await q('SELECT * FROM conversations WHERE id=? AND type=?', cid, 'group');
    if (!conv) return err(res, 404, 'Group nahi mila');
    if (groupAction[2] === 'members') {
      if (!await isMember(cid, me.id) && !conv.is_public) return err(res, 403, 'Private group hai');
      const rows = await qa(`SELECT u.*, m.role AS member_role FROM members m JOIN users u ON u.id=m.user_id WHERE m.conv_id=? ORDER BY m.joined_at`, cid);
      return sendJson(res, 200, { members: await Promise.all(rows.map(async (u) => ({ ...await pubUserFor(u, me.id), role: u.member_role }))) });
    }
    if (groupAction[2] === 'join' && method === 'POST') {
      if (!conv.is_public && !await isMember(cid, me.id)) return err(res, 403, 'Ye private group hai, invite chahiye');
      if (!await isMember(cid, me.id)) {
        await run("INSERT INTO members(conv_id,user_id,role,joined_at) VALUES(?,?,'member',?)", cid, me.id, now());
        await run('INSERT INTO messages(conv_id,sender_id,type,text,created_at) VALUES(?,?,?,?,?)', cid, me.id, 'system', `${me.display_name || me.username} group me join hua 👋`, now());
        if (conv.owner_id && conv.owner_id !== me.id) await notify(conv.owner_id, 'group', 'New group member', `${me.display_name || me.username} "${conv.name}" me join hua`);
      }
      return sendJson(res, 200, { conversation: await convSummary(conv, me.id) });
    }
    if (groupAction[2] === 'leave' && method === 'POST') {
      await run('DELETE FROM members WHERE conv_id=? AND user_id=?', cid, me.id);
      return sendJson(res, 200, { ok: true });
    }
  }

  // --- Messages ---
  const msgList = p.match(/^\/api\/conversations\/(\d+)\/messages$/);
  if (msgList && method === 'GET') {
    if (needAuth()) return;
    const cid = +msgList[1];
    if (!await isMember(cid, me.id)) return err(res, 403, 'Tum is chat ke member nahi ho');
    const after = +url.searchParams.get('after') || 0;
    const rows = after
      ? await qa('SELECT * FROM messages WHERE conv_id=? AND id>? ORDER BY id ASC LIMIT 200', cid, after)
      : await qa('SELECT * FROM (SELECT * FROM messages WHERE conv_id=? ORDER BY id DESC LIMIT 100) sub ORDER BY id ASC', cid);
    const maxId = rows.length ? rows[rows.length - 1].id : 0;
    if (maxId) await run('UPDATE members SET last_read=MAX(last_read,?) WHERE conv_id=? AND user_id=?', maxId, cid, me.id);
    const typingRows = await qa(`SELECT u.display_name,u.username FROM typing t JOIN users u ON u.id=t.user_id
      WHERE t.conv_id=? AND t.user_id!=? AND t.updated>?`, cid, me.id, now() - 4000);
    return sendJson(res, 200, {
      messages: await Promise.all(rows.map((m) => messageOut(m, me.id))),
      typing: typingRows.map((t) => t.display_name || t.username),
    });
  }
  if (msgList && method === 'POST') {
    if (needAuth()) return;
    const cid = +msgList[1];
    const conv = await q('SELECT * FROM conversations WHERE id=?', cid);
    if (!conv || !await isMember(cid, me.id)) return err(res, 403, 'Tum is chat ke member nahi ho');
    if (conv.type === 'direct') {
      const other = await q('SELECT user_id FROM members WHERE conv_id=? AND user_id!=?', cid, me.id);
      if (other && await isBlockedEither(me.id, other.user_id)) return err(res, 403, 'Block hai, message nahi ja sakta');
    }
    const type = ['text', 'image', 'video', 'audio', 'file', 'gif', 'sticker', 'location', 'contact', 'poll'].includes(body.type) ? body.type : 'text';
    const text = String(body.text || '').slice(0, 4000);
    let meta = (body.meta && typeof body.meta === 'object') ? body.meta : {};
    let attachmentId = null;
    if (body.file && body.file.dataBase64) {
      try { attachmentId = await saveAttachment(cid, me.id, body.file); }
      catch (e) { return err(res, 400, e.message); }
    }
    if (type === 'text' && !text.trim() && !attachmentId) return err(res, 400, 'Message khali hai');
    if (type === 'poll') {
      const options = (Array.isArray(meta.options) ? meta.options : []).map((o) => String(o).slice(0, 80)).filter(Boolean).slice(0, 6);
      if (!text.trim() || options.length < 2) return err(res, 400, 'Poll ke liye question + kam se kam 2 options chahiye');
      meta = { options };
    }
    if (type === 'location') {
      const lat = parseFloat(meta.lat), lng = parseFloat(meta.lng);
      if (!isFinite(lat) || !isFinite(lng)) return err(res, 400, 'Location invalid hai');
      meta = { lat, lng, label: String(meta.label || 'My Location').slice(0, 80) };
    }
    if (type === 'contact') {
      meta = { name: String(meta.name || '').slice(0, 60), phone: String(meta.phone || '').slice(0, 30) };
      if (!meta.name || !meta.phone) return err(res, 400, 'Contact name + phone chahiye');
    }
    const r = await run('INSERT INTO messages(conv_id,sender_id,type,text,attachment_id,meta,reply_to,created_at) VALUES(?,?,?,?,?,?,?,?)',
      cid, me.id, type, text, attachmentId, JSON.stringify(meta), body.replyTo ? +body.replyTo : null, now());
    const mid = Number(r.lastInsertRowid);
    await run('UPDATE members SET last_read=MAX(last_read,?) WHERE conv_id=? AND user_id=?', mid, cid, me.id);
    await run('DELETE FROM typing WHERE conv_id=? AND user_id=?', cid, me.id);
    // notify other members (in-app)
    const others = await qa('SELECT user_id FROM members WHERE conv_id=? AND user_id!=?', cid, me.id);
    const preview = type === 'text' ? text.slice(0, 80) : `📎 ${type} bheja`;
    for (const o of others) await notify(o.user_id, 'message', `${me.display_name || me.username}`, preview);
    return sendJson(res, 201, { message: await messageOut(await q('SELECT * FROM messages WHERE id=?', mid), me.id) });
  }
  const typingRoute = p.match(/^\/api\/conversations\/(\d+)\/typing$/);
  if (typingRoute && method === 'POST') {
    if (needAuth()) return;
    if (!await isMember(+typingRoute[1], me.id)) return err(res, 403, 'Not member');
    await run('INSERT INTO typing(conv_id,user_id,updated) VALUES(?,?,?) ON CONFLICT(conv_id,user_id) DO UPDATE SET updated=excluded.updated',
      +typingRoute[1], me.id, now());
    return sendJson(res, 200, { ok: true });
  }
  const delMsg = p.match(/^\/api\/messages\/(\d+)\/delete$/);
  if (delMsg && method === 'POST') {
    if (needAuth()) return;
    const m = await q('SELECT * FROM messages WHERE id=?', +delMsg[1]);
    if (!m || m.sender_id !== me.id) return err(res, 403, 'Sirf apna message delete kar sakte ho');
    await run('UPDATE messages SET deleted=1, text=? WHERE id=?', '', m.id);
    return sendJson(res, 200, { ok: true });
  }
  const voteRoute = p.match(/^\/api\/messages\/(\d+)\/vote$/);
  if (voteRoute && method === 'POST') {
    if (needAuth()) return;
    const m = await q('SELECT * FROM messages WHERE id=? AND type=?', +voteRoute[1], 'poll');
    if (!m || !await isMember(m.conv_id, me.id)) return err(res, 404, 'Poll nahi mila');
    const idx = +body.optionIdx;
    const meta = JSON.parse(m.meta || '{}');
    if (!Array.isArray(meta.options) || idx < 0 || idx >= meta.options.length) return err(res, 400, 'Invalid option');
    await run('INSERT INTO poll_votes(message_id,user_id,option_idx) VALUES(?,?,?) ON CONFLICT(message_id,user_id) DO UPDATE SET option_idx=excluded.option_idx',
      m.id, me.id, idx);
    return sendJson(res, 200, { message: await messageOut(m, me.id) });
  }
  const fileRoute = p.match(/^\/api\/files\/(\d+)$/);
  if (fileRoute) {
    if (needAuth()) return;
    const a = await q('SELECT * FROM attachments WHERE id=?', +fileRoute[1]);
    if (!a) return err(res, 404, 'File nahi mili');
    if (a.conv_id && !await isMember(a.conv_id, me.id)) return err(res, 403, 'Is file ka access nahi hai');
    const fp = path.join(UPLOAD_DIR, path.basename(a.stored));
    if (!fs.existsSync(fp)) return err(res, 404, 'File missing hai');
    const inline = /^(image|video|audio)\//.test(a.mime);
    res.writeHead(200, {
      'Content-Type': a.mime, 'Content-Length': fs.statSync(fp).size,
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${encodeURIComponent(a.filename)}"`,
      'Cache-Control': 'private, max-age=3600',
    });
    return fs.createReadStream(fp).pipe(res);
  }

  // --- Calls: WebRTC signaling (voice/video, 1-to-1 + group) ---
  if (p === '/api/calls' && method === 'POST') {
    if (needAuth()) return;
    const type = body.type === undefined ? 'voice' : String(body.type);
    if (!['voice', 'video'].includes(type)) return err(res, 400, 'Call type voice ya video hona chahiye');
    if (await userBusyInCall(me.id)) return sendJson(res, 409, { error: 'busy', busy: true });
    let convId = null, calleeIds = [];
    if (body.convId) {
      convId = +body.convId;
      const conv = await q('SELECT * FROM conversations WHERE id=?', convId);
      if (!conv) return err(res, 404, 'Chat nahi mili');
      if (!await isMember(convId, me.id)) return err(res, 403, 'Tum is chat ke member nahi ho');
      calleeIds = (await qa('SELECT user_id FROM members WHERE conv_id=? AND user_id!=?', convId, me.id)).map((r) => r.user_id);
      if (!calleeIds.length) return err(res, 400, 'Call karne ke liye koi aur member nahi hai');
    } else if (body.userId) {
      const otherId = +body.userId;
      if (!otherId || otherId === me.id) return err(res, 400, 'Invalid user');
      const other = await q('SELECT * FROM users WHERE id=?', otherId);
      if (!other || other.disabled) return err(res, 404, 'User nahi mila');
      calleeIds = [otherId];
    } else return err(res, 400, 'userId ya convId chahiye');
    // Blocked: 1-to-1 me 403, group me blocked members exclude.
    const reachable = [];
    for (const uid of calleeIds) {
      if (await isBlockedEither(me.id, uid)) {
        if (calleeIds.length === 1) return err(res, 403, 'Block hai, call nahi ho sakti');
        continue;
      }
      reachable.push(uid);
    }
    if (!reachable.length) return err(res, 403, 'Block hai, call nahi ho sakti');
    // Busy: 1-to-1 me 409; group me busy member 'busy' state me rehta hai,
    // baaki ring hote hain. Sab busy hon to 409.
    const ringingIds = [], busyIds = [];
    for (const uid of reachable) (await userBusyInCall(uid) ? busyIds : ringingIds).push(uid);
    if (!ringingIds.length) return sendJson(res, 409, { error: 'busy', busy: true });
    const t = now();
    const r = await run('INSERT INTO calls(conv_id,caller_id,type,state,created_at,updated_at) VALUES(?,?,?,?,?,?)',
      convId, me.id, type, 'ringing', t, t);
    const callId = Number(r.lastInsertRowid);
    await run("INSERT INTO call_participants(call_id,user_id,state,joined_at) VALUES(?,?,'accepted',?)", callId, me.id, t);
    for (const uid of ringingIds)
      await run("INSERT INTO call_participants(call_id,user_id,state) VALUES(?,?,'ringing')", callId, uid);
    for (const uid of busyIds)
      await run("INSERT INTO call_participants(call_id,user_id,state) VALUES(?,?,'busy')", callId, uid);
    const callerName = me.display_name || me.username || 'Someone';
    for (const uid of ringingIds)
      await notify(uid, 'call', `Incoming ${type} call`, `${callerName} is calling you`);
    return sendJson(res, 201, { call: await callOut(await q('SELECT * FROM calls WHERE id=?', callId), me.id) });
  }
  if (p === '/api/calls/incoming' && method === 'GET') {
    if (needAuth()) return;
    await expireStaleCalls(); // 60s se zyada ring = missed, list me nahi
    const rows = await qa(`SELECT c.* FROM calls c JOIN call_participants cp ON cp.call_id=c.id
      WHERE cp.user_id=? AND cp.state='ringing' AND c.state='ringing' ORDER BY c.id DESC`, me.id);
    return sendJson(res, 200, { calls: await Promise.all(rows.map((c) => callOut(c, me.id))) });
  }
  const callRoute = p.match(/^\/api\/calls\/(\d+)(?:\/(accept|decline|end|leave|signal|signals))?$/);
  if (callRoute) {
    if (needAuth()) return;
    const callId = +callRoute[1], action = callRoute[2] || null;
    const call = await freshCall(callId);
    if (!call) return err(res, 404, 'Call nahi mili');
    const mine = await callParticipant(callId, me.id);
    if (!mine) return err(res, 403, 'Tum is call ke participant nahi ho');
    const out = async () => ({ call: await callOut(await q('SELECT * FROM calls WHERE id=?', callId), me.id) });

    if (!action && method === 'GET') return sendJson(res, 200, await out());

    if (action === 'accept' && method === 'POST') {
      if (!CALL_ACTIVE_STATES.includes(call.state)) return sendJson(res, 409, { error: 'Call khatam ho chuki hai', ...(await out()) });
      if (['declined', 'left', 'busy'].includes(mine.state)) return sendJson(res, 409, { error: 'Tum ye call accept nahi kar sakte', ...(await out()) });
      if (mine.state !== 'accepted') {
        const t = now();
        await run("UPDATE call_participants SET state='accepted', joined_at=COALESCE(joined_at,?) WHERE call_id=? AND user_id=?", t, callId, me.id);
        // Pehla accept: ringing -> connecting; connected_at answer signal par
        // pakka hota hai, yahan set karne se duration answer-na-aaye tab bhi sahi.
        await run(`UPDATE calls SET state=CASE WHEN state='ringing' THEN 'connecting' ELSE state END,
          connected_at=COALESCE(connected_at,?), updated_at=? WHERE id=?`, t, t, callId);
      }
      return sendJson(res, 200, await out());
    }
    if (action === 'decline' && method === 'POST') {
      if (CALL_ACTIVE_STATES.includes(call.state)) {
        if (me.id === call.caller_id) {
          await run("UPDATE call_participants SET state='left' WHERE call_id=? AND user_id=?", callId, me.id);
          await finishCall(call, 'ended'); // caller ka decline = call cancel
        } else {
          await run("UPDATE call_participants SET state='declined' WHERE call_id=? AND user_id=?", callId, me.id);
          await run('UPDATE calls SET updated_at=? WHERE id=?', now(), callId);
          // 1-to-1 (akela callee) ya group me sab decline -> declined band.
          await maybeFinishAfterDecline(await q('SELECT * FROM calls WHERE id=?', callId));
        }
      }
      return sendJson(res, 200, await out());
    }
    if (action === 'end' && method === 'POST') {
      if (CALL_ACTIVE_STATES.includes(call.state)) {
        await run("UPDATE call_participants SET state='left' WHERE call_id=? AND user_id=? AND state IN ('accepted','ringing')", callId, me.id);
        await finishCall(call, 'ended');
      }
      return sendJson(res, 200, await out());
    }
    if (action === 'leave' && method === 'POST') {
      if (CALL_ACTIVE_STATES.includes(call.state) && mine.state !== 'left') {
        const wasAccepted = mine.state === 'accepted';
        await run("UPDATE call_participants SET state='left' WHERE call_id=? AND user_id=?", callId, me.id);
        await run('UPDATE calls SET updated_at=? WHERE id=?', now(), callId);
        const fresh = await q('SELECT * FROM calls WHERE id=?', callId);
        if (wasAccepted) {
          const active = (await q("SELECT COUNT(*) c FROM call_participants WHERE call_id=? AND state='accepted'", callId)).c;
          if (active < 2) await finishCall(fresh, 'ended');
        } else {
          // Ringing participant ka leave = decline jaisa (group chalta rahe).
          await maybeFinishAfterDecline(fresh);
        }
      }
      return sendJson(res, 200, await out());
    }
    if (action === 'signal' && method === 'POST') {
      const toId = +body.toId, kind = String(body.kind || '');
      if (!['offer', 'answer', 'ice', 'bye'].includes(kind)) return err(res, 400, 'Signal kind offer/answer/ice/bye hona chahiye');
      if (!toId || toId === me.id) return err(res, 400, 'Invalid toId');
      if (!await callParticipant(callId, toId)) return err(res, 403, 'Receiver is call ka participant nahi hai');
      if (!CALL_ACTIVE_STATES.includes(call.state) && kind !== 'bye')
        return sendJson(res, 409, { error: 'Call khatam ho chuki hai', ...(await out()) });
      if (body.payload === undefined) return err(res, 400, 'payload chahiye');
      const payload = typeof body.payload === 'string' ? body.payload : JSON.stringify(body.payload);
      if (Buffer.byteLength(payload, 'utf8') > 64 * 1024) return err(res, 413, 'Signal payload 64KB se bada hai');
      const r = await run('INSERT INTO call_signals(call_id,from_id,to_id,kind,payload,created_at) VALUES(?,?,?,?,?,?)',
        callId, me.id, toId, kind, payload, now());
      if (kind === 'answer' && call.state === 'connecting')
        await run("UPDATE calls SET state='connected', connected_at=COALESCE(connected_at,?), updated_at=? WHERE id=?", now(), now(), callId);
      return sendJson(res, 201, { ok: true, id: Number(r.lastInsertRowid) });
    }
    if (action === 'signals' && method === 'GET') {
      const after = Math.max(0, +url.searchParams.get('after') || 0);
      const rows = await qa(`SELECT * FROM call_signals WHERE call_id=? AND to_id=? AND id>?
        ORDER BY id ASC LIMIT 500`, callId, me.id, after);
      const signals = rows.map((s) => {
        let payload = s.payload;
        try { payload = JSON.parse(s.payload); } catch (_) { /* raw string payload */ }
        return { id: s.id, fromId: s.from_id, toId: s.to_id, kind: s.kind, payload, createdAt: s.created_at };
      });
      const summary = await callOut(await q('SELECT * FROM calls WHERE id=?', callId), me.id);
      return sendJson(res, 200, { signals, call: summary, state: summary.state });
    }
    return err(res, 404, 'Call route nahi mila');
  }

  // --- Notifications / stats ---
  if (p === '/api/notifications') {
    if (needAuth()) return;
    const rows = await qa('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50', me.id);
    return sendJson(res, 200, {
      notifications: rows.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, isRead: !!n.is_read, createdAt: n.created_at })),
      unread: rows.filter((n) => !n.is_read).length,
    });
  }
  if (p === '/api/notifications/read' && method === 'POST') {
    if (needAuth()) return;
    await run('UPDATE notifications SET is_read=1 WHERE user_id=?', me.id);
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/stats') {
    if (needAuth()) return;
    return sendJson(res, 200, {
      friends: (await q('SELECT COUNT(*) c FROM friendships WHERE a=? OR b=?', me.id, me.id)).c,
      groups: (await q(`SELECT COUNT(*) c FROM members m JOIN conversations c ON c.id=m.conv_id WHERE m.user_id=? AND c.type='group'`, me.id)).c,
      chats: (await q('SELECT COUNT(*) c FROM members WHERE user_id=?', me.id)).c,
      unreadChats: await (async () => { let sum = 0; for (const c of await qa(`SELECT c.* FROM conversations c JOIN members m ON m.conv_id=c.id WHERE m.user_id=?`, me.id)) sum += (await convSummary(c, me.id)).unread; return sum; })(),
      unreadNotifs: (await q('SELECT COUNT(*) c FROM notifications WHERE user_id=? AND is_read=0', me.id)).c,
      pendingRequests: (await q("SELECT COUNT(*) c FROM friend_requests WHERE to_id=? AND status='pending'", me.id)).c,
      storageBytes: (await q('SELECT COALESCE(SUM(size),0) s FROM attachments WHERE uploader=?', me.id)).s,
    });
  }
  return err(res, 404, 'Route nahi mila: ' + p);
}


// Google profile (web OAuth ya native ID token) -> KING Chat user.
// Wahi Google account (sub) hamesha wahi account khole; verified email
// match ho to purane username/password account se link, naya mat banao.
async function googleUserFromInfo(info) {
  const gEmail = info.email ? String(info.email).trim().toLowerCase() : null;
  const emailVerified = info.email_verified === true || info.email_verified === 'true';
  let user = await q('SELECT * FROM users WHERE google_id=?', String(info.sub));
  if (!user && gEmail && emailVerified) user = await q('SELECT * FROM users WHERE lower(email)=lower(?)', gEmail);
  if (!user) {
    const base = (gEmail || 'king').split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 16) || 'king';
    let username = base.length >= 3 ? base : base + '_king';
    let n = 1;
    while (await q('SELECT 1 x FROM users WHERE lower(username)=lower(?)', username)) username = base.slice(0, 14) + '_' + (++n);
    try {
      const gRole = (OWNER_EMAIL && emailVerified && gEmail === OWNER_EMAIL) ? 'owner' : await firstUserRole();
      const r = await run(`INSERT INTO users(username,display_name,email,google_id,profile_complete,role,last_seen,created_at) VALUES(?,?,?,?,0,?,?,?)`,
        username, info.name || username, emailVerified ? gEmail : null, String(info.sub), gRole, now(), now());
      user = await q('SELECT * FROM users WHERE id=?', Number(r.lastInsertRowid));
    } catch (e) {
      user = await q('SELECT * FROM users WHERE google_id=?', String(info.sub));
      if (!user) throw e;
    }
    checkpointDb();
  }
  await run(`UPDATE users SET google_id=COALESCE(google_id,?), email=COALESCE(email,?),
       display_name=CASE WHEN display_name='' THEN ? ELSE display_name END, last_seen=? WHERE id=?`,
    String(info.sub), emailVerified ? gEmail : null, info.name || user.display_name || '', now(), user.id);
  if (OWNER_EMAIL) {
    // Verified Google email owner se match kare to auto-owner; warna admin/owner role hatao
    if (emailVerified && gEmail === OWNER_EMAIL) {
      await run("UPDATE users SET role='owner', email=? WHERE id=?", gEmail, user.id);
      await syncOwnerRoles();
    } else if (user.role === 'owner' || user.role === 'admin') {
      await run("UPDATE users SET role='user' WHERE id=?", user.id);
    }
  }
  user = await q('SELECT * FROM users WHERE id=?', user.id);
  if (user.disabled) throw new Error('Ye account owner ne disable kar diya hai');
  return user;
}

// ---------- Google OAuth ----------
function handleGoogle(req, res, url) {
  const GOOGLE = googleCfg();
  if (!GOOGLE.id || !GOOGLE.secret) {
    // Keys set nahi hain -> app ke andar wali setup screen kholo
    res.writeHead(302, { Location: '/?google_setup=1' });
    return res.end();
  }
  GOOGLE.redirect = googleRedirectUri(req);
  if (url.pathname === '/auth/google') {
    const state = crypto.randomBytes(16).toString('hex') + (url.searchParams.get('app') === '1' ? '.app' : '');
    res.setHeader('Set-Cookie', `kc_oauth_state=${state}; HttpOnly; Path=/; Max-Age=600; SameSite=Lax`);
    const params = new URLSearchParams({
      client_id: GOOGLE.id, redirect_uri: GOOGLE.redirect, response_type: 'code',
      scope: 'openid email profile', state, access_type: 'online', prompt: 'select_account',
    });
    res.writeHead(302, { Location: 'https://accounts.google.com/o/oauth2/v2/auth?' + params });
    return res.end();
  }
  if (url.pathname === '/auth/google/callback') {
    (async () => {
      try {
        const code = url.searchParams.get('code');
        const state = url.searchParams.get('state');
        if (!code || !state || state !== cookie(req, 'kc_oauth_state')) throw new Error('Invalid OAuth state');
        const tokenRes = await fetch(process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token', {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ code, client_id: GOOGLE.id, client_secret: GOOGLE.secret, redirect_uri: GOOGLE.redirect, grant_type: 'authorization_code' }),
        });
        const tokens = await tokenRes.json();
        if (!tokens.access_token) throw new Error('Google token exchange fail: ' + JSON.stringify(tokens).slice(0, 200));
        const infoRes = await fetch(process.env.GOOGLE_USERINFO_URL || 'https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + tokens.access_token } });
        const info = await infoRes.json();
        if (!info.sub) throw new Error('Google userinfo fail');
        const user = await googleUserFromInfo(info);
        const sessionToken = await createSession(req, res, user.id);
        if (state.endsWith('.app')) {
          // Backup flow: browser se app me wapas. Chrome kabhi-kabhi auto
          // deep-link rok deta hai, isliye bada button bhi dikhao.
          const deep = 'kingchat://auth?token=' + sessionToken;
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          return res.end(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KING Chat</title></head>
<body style="margin:0;background:#05070d;color:#fff;font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center">
<div style="padding:24px"><div style="font-size:64px">👑</div>
<h1 style="margin:12px 0 6px">Login ho gaya!</h1>
<p style="color:#9aa7bd;margin:0 0 28px">KING Chat app me wapas ja rahe ho…</p>
<a href="${deep}" style="display:inline-block;background:linear-gradient(90deg,#a5ff00,#168bff);color:#04140a;font-weight:800;font-size:19px;text-decoration:none;padding:17px 34px;border-radius:16px">👑 KING Chat App Kholo</a>
<p style="color:#66738a;font-size:13px;margin-top:22px">App apne aap na khule to upar wala button dabao</p></div>
<script>setTimeout(function(){location.href=${JSON.stringify(deep)};},350);</script>
</body></html>`);
        }
        res.writeHead(302, { Location: '/' });
        res.end();
      } catch (e) {
        res.writeHead(302, { Location: '/?google_error=' + encodeURIComponent(e.message) });
        res.end();
      }
    })();
    return;
  }
  res.writeHead(404); res.end('Not found');
}

// ---------- Static + server ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (url.pathname.startsWith('/auth/google')) return handleGoogle(req, res, url);
    let fp = path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
    if (!fp.startsWith(PUBLIC_DIR) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) fp = path.join(PUBLIC_DIR, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(fp).pipe(res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) err(res, 500, e.message || 'Server error');
  }
});
(async () => {
  for (let attempt = 1; ; attempt++) {
    try { await initDb(); break; }
    catch (e) {
      console.error(`[db] connect fail (try ${attempt}):`, e.message);
      if (attempt >= 6) { console.error('[db] DATABASE_URL check karo — server band ho raha hai'); process.exit(1); }
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  server.listen(PORT, HOST, () => console.log(`👑 KING Chat v3.0.0 running: http://localhost:${PORT}  (Google Sign-In: ${googleConfigured() ? 'configured ✅' : 'setup screen se keys daalo — Continue with Google dabao'})`));
})();
