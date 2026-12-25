#!/usr/bin/env node
/* Dual Face server: phục vụ trang tĩnh + API bảng xếp hạng online.
 * Không phụ thuộc gói ngoài. Chạy: node server/index.js  (PORT, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN)
 *
 *   GET  /api/health                                   -> { ok, store }
 *   GET  /api/scores?board=<màn|total>&period=<all|week>&pid=<máy>
 *                                                      -> { board, period, week, resetsAt, top: [{name, score, emoji, at, me}] }
 *        (tham số cũ `level=` vẫn nhận, coi như board)
 *   GET  /api/bests?pid=<máy>                          -> { bests: { <màn>: {name, score, me} } }
 *   POST /api/round {level, players}                   -> { token }  (vé của một vòng, xin lúc vòng bắt đầu)
 *   POST /api/scores {level, pid, name, score, emoji, token} -> { improved, best, weekImproved, weekBest, top, topWeek }
 *   POST /api/stats {level, players, deaths:[{at, reason}]} -> ghi thống kê ẩn danh
 *   GET  /api/stats                                    -> thống kê của mọi màn
 *
 * pid = mã ngẫu nhiên mỗi trình duyệt tự tạo. Kỷ lục lưu theo pid + tên, nên người khác máy
 * trùng tên không ghi đè được. pid không bao giờ trả ra ngoài; client chỉ nhận cờ `me`.
 *
 * Chống gửi điểm giả: điểm phải kèm vé do server ký (HMAC, khoá SCORE_SECRET) lúc vòng bắt đầu.
 * Vé đúng màn, còn hạn, mỗi tên dùng một lần, và thời gian từ lúc phát vé phải đủ để bay qua
 * chừng ấy ống ở tốc độ tối đa. Không chặn được 100% (game chạy ở trình duyệt) nhưng gửi điểm
 * từ console không còn được ngay.
 */
'use strict';
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { createStore, weekId, weekResetsAt } = require('./store');

const ROOT = path.resolve(__dirname, '..');
const LEVELS = require(path.join(ROOT, 'web/js/levels.js'));
const { DEFAULTS } = require(path.join(ROOT, 'web/js/engine/flappy.js'));
const { EMOJIS } = require(path.join(ROOT, 'web/js/core/util.js'));
const LEVEL_IDS = new Set(LEVELS.map(l => l.id));
const BOARDS = new Set([...LEVEL_IDS, 'total']);
const PERIODS = new Set(['all', 'week']);
const DEATH_REASONS = new Set(['pipe', 'ground', 'ceiling', 'icicle', 'fire', 'hazard', 'alive']);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json'
};
// Dặn trình duyệt của người chơi: chỉ chạy script và gọi API của chính trang này, ảnh chỉ ở dạng data: (ảnh mặt),
// chỉ trang này được xin camera, không báo cho trang khác biết người chơi từ đâu tới.
// CSP phải giống thẻ <meta> trong index.html, vì GitHub Pages không gửi được header. Riêng frame-ancestors
// (cấm trang khác nhúng game) chỉ có tác dụng khi là header.
const SAFETY_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff'
};
// Chỉ phục vụ những gì trình duyệt cần; không lộ server/, tests/, docs/...
const PUBLIC_PREFIXES = ['/web/', '/index.html', '/favicon.ico'];

function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

/** Đọc địa chỉ yêu cầu: {url, file}, null nếu địa chỉ hỏng ("//", "/%"...).
 *  `file` đã giải mã và gộp ".." để so với PUBLIC_PREFIXES, nếu không "/web/..%2fserver/index.js" sẽ lọt qua. */
function parseTarget(raw) {
  try {
    const url = new URL(raw, 'http://x');
    const file = path.posix.normalize(decodeURIComponent(url.pathname).replace(/\\/g, '/'));
    return file.includes('\0') ? null : { url, file };
  } catch (e) { return null; }
}

function readBody(req, limit = 4096) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > limit) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

const PID_RE = /^[a-z0-9]{12,32}$/;
/** Tên mặc định của game ("Bạn 1"...) và tên chung chung không được lên bảng. */
const RESERVED_RE = /^(b[aạ]n|player|p|ng[uư][oơờ]i ch[oơ]i)\s*\d*$/i;

/** Chuẩn hoá tên: bỏ ký tự điều khiển, gộp khoảng trắng. */
function cleanName(s) {
  return String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, '').replace(/\s+/g, ' ').trim();
}

/** Kiểm tra dữ liệu gửi lên; trả về lỗi dạng chuỗi hoặc null. */
function validate(b) {
  if (!b || typeof b !== 'object') return 'body';
  if (!LEVEL_IDS.has(b.level)) return 'level';
  if (typeof b.pid !== 'string' || !PID_RE.test(b.pid)) return 'pid';
  if (typeof b.name !== 'string') return 'name';
  const name = cleanName(b.name);
  if (name.length < 1 || [...name].length > 10) return 'name';
  if (RESERVED_RE.test(name)) return 'reserved';
  if (!Number.isInteger(b.score) || b.score < 1 || b.score > 999) return 'score';
  if (b.emoji != null && typeof b.emoji !== 'string') return 'emoji';
  return null;
}

function validateStats(b) {
  if (!b || typeof b !== 'object') return 'body';
  if (!LEVEL_IDS.has(b.level)) return 'level';
  if (!Number.isInteger(b.players) || b.players < 1 || b.players > 4) return 'players';
  if (!Array.isArray(b.deaths) || b.deaths.length > 4) return 'deaths';
  for (const death of b.deaths) {
    if (!death || typeof death !== 'object') return 'deaths';
    if (!Number.isInteger(death.at) || death.at < 0 || death.at > 999) return 'at';
    if (!DEATH_REASONS.has(death.reason)) return 'reason';
  }
  return null;
}

const ROUND_TTL = 2 * 3600 * 1000;   // vé hết hạn sau 2 giờ
const TOKEN_RE = /^([a-z0-9]+)\.([1-4])\.(\d{10,15})\.([a-f0-9]{16})\.([a-f0-9]{64})$/;

/** Thời gian tối thiểu (ms) để qua `score` ống: mỗi ống cách nhau ít nhất spawnDist px, game chạy 60 tick/giây
 *  và không nhanh hơn maxSpeed px/tick. Nới 20% cho trễ mạng lúc xin vé. */
function minRoundMs(level, score) {
  const l = LEVELS.find(x => x.id === level) || {};
  const spawnDist = l.spawnDist || DEFAULTS.spawnDist, maxSpeed = l.maxSpeed || DEFAULTS.maxSpeed;
  return score * spawnDist / maxSpeed / 60 * 1000 * 0.8;
}

/** Vé vòng chơi: "màn.số người.lúc phát.mã ngẫu nhiên.chữ ký". Vé đã dùng nhớ trong bộ nhớ, không lưu Redis. */
function makeRounds(secret, now) {
  const used = new Map();   // mã ngẫu nhiên -> { names: Set, exp }
  const sign = data => crypto.createHmac('sha256', secret).update(data).digest('hex');
  return {
    issue(level, players) {
      const data = `${level}.${players}.${now()}.${crypto.randomBytes(8).toString('hex')}`;
      return `${data}.${sign(data)}`;
    },
    /** Trả mã lỗi ('round' | 'time') hoặc null; hợp lệ thì ghi nhận tên này đã dùng vé. */
    use(token, level, name, score) {
      const m = typeof token === 'string' && TOKEN_RE.exec(token);
      if (!m) return 'round';
      const [, lv, players, at, nonce, sig] = m;
      if (!crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(sign(`${lv}.${players}.${at}.${nonce}`), 'hex'))) return 'round';
      if (lv !== level) return 'round';
      const t = now(), age = t - Number(at);
      if (age < 0 || age > ROUND_TTL) return 'round';
      if (age < minRoundMs(level, score)) return 'time';
      for (const [k, u] of used) if (u.exp < t) used.delete(k);
      const u = used.get(nonce) || { names: new Set(), exp: Number(at) + ROUND_TTL };
      if (u.names.has(name) || u.names.size >= Number(players)) return 'round';
      u.names.add(name);
      used.set(nonce, u);
      return null;
    }
  };
}

/** Địa chỉ người gửi, để giới hạn tần suất. Trên Render, kết nối nào cũng đến từ máy trung gian nên phải đọc
 *  CF-Connecting-IP: Cloudflare ghi địa chỉ thật vào đó và từ chối yêu cầu tự gửi kèm header này.
 *  Không dùng X-Forwarded-For vì người gửi tự điền được phần đầu của nó. */
const senderIp = (req, onRender) => (onRender && req.headers['cf-connecting-ip']) || req.socket.remoteAddress || '';

/** Giới hạn tần suất đơn giản theo IP (trong bộ nhớ). */
function makeLimiter(max = 60, windowMs = 60000) {
  const hits = new Map();
  return ip => {
    const now = Date.now();
    const h = hits.get(ip) || { n: 0, t: now };
    if (now - h.t > windowMs) { h.n = 0; h.t = now; }
    h.n++; hits.set(ip, h);
    if (hits.size > 5000) hits.clear();
    return h.n <= max;
  };
}

function createServer(opts = {}) {
  const store = opts.store || createStore();
  const allow = makeLimiter();
  // Riêng phát vé và gửi điểm: chặt hơn, đủ cho 4 người chơi liên tục
  const allowRound = makeLimiter(60, 600000), allowScore = makeLimiter(100, 600000);
  const rounds = makeRounds(opts.secret || process.env.SCORE_SECRET || crypto.randomBytes(32).toString('hex'), opts.now || Date.now);
  const onRender = opts.onRender || !!process.env.RENDER;   // Render tự đặt RENDER=true
  // Bỏ key nội bộ, chỉ báo `me` cho đúng máy đang hỏi
  const pub = (e, pid) => ({ name: e.name, score: e.score, emoji: e.emoji, at: e.at, me: !!pid && e.key.startsWith(pid + ':') });
  const pidOf = url => { const p = url.searchParams.get('pid'); return p && PID_RE.test(p) ? p : null; };

  return http.createServer(async (req, res) => {
    for (const [name, value] of Object.entries(SAFETY_HEADERS)) res.setHeader(name, value);
    const target = parseTarget(req.url);
    if (!target) return json(res, 400, { error: 'url' });
    const { url } = target;
    const ip = senderIp(req, onRender);

    try {
      if (url.pathname.startsWith('/api/')) {
        if (process.env.LOG_API) console.log(new Date().toISOString(), req.method, url.pathname + url.search, ip);
        if (!allow(ip)) return json(res, 429, { error: 'Chậm lại một chút nhé' });
        if (req.method === 'GET' && url.pathname === '/api/health') return json(res, 200, { ok: true, store: store.kind });
        if (req.method === 'GET' && url.pathname === '/api/scores') {
          const board = url.searchParams.get('board') || url.searchParams.get('level');
          const period = url.searchParams.get('period') || 'all';
          if (!BOARDS.has(board)) return json(res, 400, { error: 'board' });
          if (!PERIODS.has(period)) return json(res, 400, { error: 'period' });
          const pid = pidOf(url);
          const top = (await store.top(board, period)).map(e => pub(e, pid));
          return json(res, 200, { board, period, week: weekId(), resetsAt: weekResetsAt(), top });
        }
        if (req.method === 'GET' && url.pathname === '/api/bests') {
          const pid = pidOf(url);
          const raw = await store.bests([...LEVEL_IDS]);
          const bests = {};
          for (const [l, e] of Object.entries(raw)) bests[l] = { name: e.name, score: e.score, me: !!pid && e.key.startsWith(pid + ':') };
          return json(res, 200, { bests });
        }
        if (req.method === 'GET' && url.pathname === '/api/stats') {
          return json(res, 200, { stats: await store.stats([...LEVEL_IDS]) });
        }
        if (req.method === 'POST' && url.pathname === '/api/stats') {
          let body;
          try { body = JSON.parse(await readBody(req)); } catch (e) { return json(res, 400, { error: 'json' }); }
          const err = validateStats(body);
          if (err) return json(res, 400, { error: err });
          await store.recordStats(body.level, body.deaths);
          return json(res, 200, { ok: true });
        }
        if (req.method === 'POST' && url.pathname === '/api/round') {
          if (!allowRound(ip)) return json(res, 429, { error: 'Chậm lại một chút nhé' });
          let body;
          try { body = JSON.parse(await readBody(req)); } catch (e) { return json(res, 400, { error: 'json' }); }
          if (!body || !LEVEL_IDS.has(body.level)) return json(res, 400, { error: 'level' });
          if (!Number.isInteger(body.players) || body.players < 1 || body.players > 4) return json(res, 400, { error: 'players' });
          return json(res, 200, { token: rounds.issue(body.level, body.players) });
        }
        if (req.method === 'POST' && url.pathname === '/api/scores') {
          if (!allowScore(ip)) return json(res, 429, { error: 'Chậm lại một chút nhé' });
          let body;
          try { body = JSON.parse(await readBody(req)); } catch (e) { return json(res, 400, { error: 'json' }); }
          const err = validate(body);
          if (err) return json(res, 400, { error: err });
          const name = cleanName(body.name);
          const bad = rounds.use(body.token, body.level, name, body.score);
          if (bad) return json(res, 400, { error: bad });
          const emoji = EMOJIS.includes(body.emoji) ? body.emoji : EMOJIS[0];   // ô biểu tượng không phải chỗ để viết chữ
          const r = await store.submit(body.level, `${body.pid}:${name}`, name, body.score, emoji);
          const [top, topWeek] = await Promise.all([store.top(body.level, 'all'), store.top(body.level, 'week')]);
          return json(res, 200, { ...r, top: top.map(e => pub(e, body.pid)), topWeek: topWeek.map(e => pub(e, body.pid)), resetsAt: weekResetsAt() });
        }
        return json(res, 404, { error: 'not found' });
      }

      // Tĩnh
      const p = target.file === '/' ? '/index.html' : target.file;
      if (!PUBLIC_PREFIXES.some(pre => p === pre || p.startsWith(pre))) { res.writeHead(404); return res.end('404'); }
      const file = path.normalize(path.join(ROOT, p));
      if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('403'); }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); return res.end('404'); }
        const ext = path.extname(file);
        // no-cache: trình duyệt luôn hỏi lại server, nên bản deploy mới có hiệu lực ngay (file nhỏ, không đáng cache cứng)
        res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
        res.end(data);
      });
    } catch (e) {
      console.error(e);
      json(res, 500, { error: 'server' });
    }
  });
}

if (require.main === module) {
  const PORT = +(process.env.PORT || 8080);
  const store = createStore();
  if (!process.env.SCORE_SECRET) console.warn('Chưa đặt SCORE_SECRET: khoá ký vé đổi mỗi lần khởi động, vòng đang chơi lúc deploy sẽ không gửi được điểm.');
  // Dựng bảng tổng một lần từ kỷ lục từng màn có từ trước; lỗi thì vẫn chạy game bình thường
  store.rebuildTotal([...LEVEL_IDS])
    .then(done => { if (done) console.log('Đã dựng bảng tổng từ dữ liệu cũ'); })
    .catch(e => console.error('Không dựng được bảng tổng:', e.message))
    .finally(() => createServer({ store }).listen(PORT, () => console.log(`Dual Face tại http://localhost:${PORT}/  (kho điểm: ${store.kind})`)));
}

module.exports = { createServer, validate, validateStats, cleanName, minRoundMs };
