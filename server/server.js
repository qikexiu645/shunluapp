/* =========================================================
   顺路 · 网络后端
   - 托管学生端 / 代拿员端 / 管理端
   - 管理员注册、登录（scrypt + token）
   - 跨设备共享状态同步（JSON 文件存储）
   运行：node server/server.js
   ========================================================= */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { URL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const ADMINS_FILE = path.join(DATA_DIR, 'admins.json');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const ADMIN_INVITE = process.env.ADMIN_INVITE || 'XMCU-ADMIN-2026';

const SYNC_KEYS = new Set([
  'shunlu.student.v3',
  'shunlu.accounts.v1',
  'shunlu.support.v1',
  'shunlu.applications.v1',
  'shunlu.mail.v1',
  'shunlu.runner.data.v1'
]);

function ensureData() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STATE_FILE)) fs.writeFileSync(STATE_FILE, '{}');
  if (!fs.existsSync(ADMINS_FILE)) fs.writeFileSync(ADMINS_FILE, '{"admins":[]}');
}
ensureData();

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}
function writeJSON(file, value) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}
function readState() { return readJSON(STATE_FILE, {}); }
function readAdmins() { return readJSON(ADMINS_FILE, { admins: [] }); }
function writeAdmins(db) { writeJSON(ADMINS_FILE, db); }

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}
function makeSalt() { return crypto.randomBytes(16).toString('hex'); }
function makeToken() { return crypto.randomBytes(32).toString('hex'); }

const sessions = new Map(); // token -> { adminId, createdAt }

function adminView(a) {
  return { id: a.id, name: a.name, email: a.email, createdAt: a.createdAt };
}

function authAdmin(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  const s = sessions.get(token);
  if (!s) return null;
  const db = readAdmins();
  const a = db.admins.find(x => x.id === s.adminId);
  return a || null;
}

function send(res, status, body, type) {
  const data = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS'
  });
  res.end(data);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', c => {
      raw += c;
      if (raw.length > 2 * 1024 * 1024) req.destroy();
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(new Error('invalid json')); }
    });
    req.on('error', reject);
  });
}

async function api(req, res, pathname) {
  if (req.method === 'OPTIONS') return send(res, 204, '');
  if (pathname === '/api/health') return send(res, 200, { ok: true, service: 'shunlu', time: Date.now() });

  if (pathname === '/api/state' && req.method === 'GET') {
    return send(res, 200, readState());
  }

  if (pathname.startsWith('/api/state/') && req.method === 'PUT') {
    const key = decodeURIComponent(pathname.slice('/api/state/'.length));
    if (!SYNC_KEYS.has(key)) return send(res, 403, { ok: false, error: 'key not allowed' });
    const body = await readBody(req);
    if (!body || !Object.prototype.hasOwnProperty.call(body, 'value')) {
      return send(res, 400, { ok: false, error: 'value required' });
    }
    const state = readState();
    state[key] = body.value;
    writeJSON(STATE_FILE, state);
    return send(res, 200, { ok: true, key, updatedAt: Date.now() });
  }

  if (pathname === '/api/admin/register' && req.method === 'POST') {
    const body = await readBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const invite = String(body.invite || '').trim();
    if (!name) return send(res, 400, { ok: false, error: '请填写管理员姓名' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { ok: false, error: '请填写有效邮箱' });
    if (password.length < 8) return send(res, 400, { ok: false, error: '密码至少 8 位' });
    if (invite !== ADMIN_INVITE) return send(res, 403, { ok: false, error: '管理员邀请码不正确' });
    const db = readAdmins();
    if (db.admins.some(a => a.email === email)) return send(res, 409, { ok: false, error: '该邮箱已注册管理员' });
    const salt = makeSalt();
    const admin = {
      id: 'adm_' + crypto.randomBytes(5).toString('hex'),
      name, email, salt,
      hash: hashPassword(password, salt),
      createdAt: Date.now()
    };
    db.admins.push(admin);
    writeAdmins(db);
    const token = makeToken();
    sessions.set(token, { adminId: admin.id, createdAt: Date.now() });
    return send(res, 200, { ok: true, token, admin: adminView(admin) });
  }

  if (pathname === '/api/admin/login' && req.method === 'POST') {
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const db = readAdmins();
    const a = db.admins.find(x => x.email === email);
    if (!a) return send(res, 401, { ok: false, error: '管理员账号或密码错误' });
    const hash = hashPassword(password, a.salt);
    if (hash !== a.hash) return send(res, 401, { ok: false, error: '管理员账号或密码错误' });
    const token = makeToken();
    sessions.set(token, { adminId: a.id, createdAt: Date.now() });
    return send(res, 200, { ok: true, token, admin: adminView(a) });
  }

  if (pathname === '/api/admin/me' && req.method === 'GET') {
    const a = authAdmin(req);
    if (!a) return send(res, 401, { ok: false, error: '登录已失效' });
    return send(res, 200, { ok: true, admin: adminView(a) });
  }

  if (pathname === '/api/admin/logout' && req.method === 'POST') {
    const h = req.headers.authorization || '';
    if (h.startsWith('Bearer ')) sessions.delete(h.slice(7));
    return send(res, 200, { ok: true });
  }

  return send(res, 404, { ok: false, error: 'API not found' });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg', '.woff': 'font/woff', '.woff2': 'font/woff2'
};

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '/student' || rel === '/student/') rel = '/index.html';
  else if (rel === '/runner' || rel === '/runner/') rel = '/runner.html';
  else if (rel === '/admin' || rel === '/admin/') rel = '/admin.html';
  if (rel.startsWith('/server') || rel.startsWith('/android') || rel.includes('..')) {
    return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
  }
  const file = path.resolve(ROOT, '.' + rel);
  if (!file.startsWith(ROOT + path.sep) && file !== path.join(ROOT, 'index.html')) {
    return send(res, 403, 'Forbidden', 'text/plain; charset=utf-8');
  }
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=60',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  if (u.pathname.startsWith('/api/')) {
    api(req, res, u.pathname).catch(e => send(res, 500, { ok: false, error: e.message }));
    return;
  }
  serveStatic(req, res, u.pathname);
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  顺路 · 网络后端已启动');
  console.log('  本机:   http://localhost:' + PORT);
  const nets = os.networkInterfaces();
  Object.keys(nets).forEach(name => {
    (nets[name] || []).forEach(n => {
      if (n.family === 'IPv4' && !n.internal) console.log('  局域网: http://' + n.address + ':' + PORT);
    });
  });
  console.log('  管理员邀请码: ' + ADMIN_INVITE);
  console.log('  数据目录: ' + DATA_DIR);
  console.log('');
});
