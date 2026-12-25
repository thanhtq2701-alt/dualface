'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createServer, validate, validateStats, cleanName, minRoundMs } = require('../server/index.js');
const { memoryStore, upstashStore, weekId, weekResetsAt, KEYS } = require('../server/store.js');

const PID_A = 'aaaaaaaaaaaa1111', PID_B = 'bbbbbbbbbbbb2222';
// Mốc thời gian cố định: thứ Bảy 21/11/2026 12:00 giờ VN (tuần W47), và thứ Hai tuần sau (W48)
const T_W47 = Date.UTC(2026, 10, 21, 5, 0);
const T_W48 = Date.UTC(2026, 10, 23, 5, 0);

// Đồng hồ giả của server (chỉ dùng cho vé vòng chơi); test tự cho thời gian trôi
let clock = Date.now();
const wait = ms => { clock += ms; };

async function withServer(store, fn, opts = {}) {
  const srv = createServer({ store, secret: 'test-secret', now: () => clock, ...opts });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try { await fn(base); } finally { await new Promise(r => srv.close(r)); }
}
const postJson = (base, path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const roundToken = async (base, level, players = 1) => (await (await postJson(base, '/api/round', { level, players })).json()).token;
/** Gửi điểm như một vòng chơi thật: xin vé, chờ 20 phút (đủ cho 999 ống ở mọi màn), rồi gửi. */
const post = async (base, body) => {
  if (!('token' in body)) { body = { ...body, token: await roundToken(base, body.level) }; wait(20 * 60 * 1000); }
  return postJson(base, '/api/scores', body);
};
const postStats = (base, body) => fetch(base + '/api/stats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const get = async (base, q) => (await fetch(base + q)).json();

/* Redis giả tối thiểu nói giao thức REST pipeline của Upstash, đủ cho các lệnh store.js dùng. */
function fakeUpstash() {
  const z = new Map(), h = new Map(), s = new Map(), log = [];
  const zs = k => z.get(k) || z.set(k, new Map()).get(k);
  const hs = k => h.get(k) || h.set(k, new Map()).get(k);
  function run([c, ...a]) {
    log.push(c);
    switch (c) {
      case 'ZSCORE': { const v = zs(a[0]).get(a[1]); return v == null ? null : String(v); }
      case 'ZADD': {
        const gt = a[1] === 'GT', set = zs(a[0]), sc = Number(gt ? a[2] : a[1]), m = gt ? a[3] : a[2], cur = set.get(m);
        if (!gt || cur == null || sc > cur) set.set(m, sc);
        return cur == null ? 1 : 0;
      }
      case 'ZINCRBY': { const set = zs(a[0]); const v = (set.get(a[2]) || 0) + Number(a[1]); set.set(a[2], v); return String(v); }
      case 'EXPIRE': assert.ok(Number(a[1]) > 0); return 1;
      case 'HSET': hs(a[0]).set(a[1], a[2]); return 1;
      case 'HINCRBY': {
        const value = Number(hs(a[0]).get(a[1]) || 0) + Number(a[2]);
        hs(a[0]).set(a[1], String(value));
        return value;
      }
      case 'HGET': return hs(a[0]).get(a[1]) ?? null;
      case 'HMGET': return a.slice(1).map(k => hs(a[0]).get(k) ?? null);
      case 'HGETALL': return Object.fromEntries(hs(a[0]));
      case 'GET': return s.get(a[0]) ?? null;
      case 'SET': s.set(a[0], a[1]); return 'OK';
      case 'DEL': z.delete(a[0]); h.delete(a[0]); s.delete(a[0]); return 1;
      case 'ZRANGE': {
        assert.deepEqual(a.slice(3), ['REV', 'WITHSCORES']);
        const arr = [...zs(a[0]).entries()].sort((x, y) => y[1] - x[1]).slice(Number(a[1]), Number(a[2]) + 1);
        return arr.flatMap(([m, sc]) => [m, String(sc)]);
      }
      default: throw new Error('lệnh chưa giả lập: ' + c);
    }
  }
  async function fetchImpl(url, opts) {
    assert.equal(opts.headers.Authorization, 'Bearer tok');
    assert.ok(url.endsWith('/pipeline'), 'mọi lệnh đi qua pipeline');
    return { json: async () => JSON.parse(opts.body).map(cmd => ({ result: run(cmd) })) };
  }
  return { fetchImpl, log, z, h };
}

/* ------------------------------- Kiểm tra dữ liệu ------------------------------- */

test('validate: level, pid, tên rỗng/dài/mặc định, điểm', () => {
  const ok = { level: 'meadow', pid: PID_A, name: 'An', score: 5 };
  assert.equal(validate(ok), null);
  assert.equal(validate({ ...ok, level: 'xxx' }), 'level');
  assert.equal(validate({ ...ok, level: 'total' }), 'level', 'không gửi điểm thẳng vào bảng tổng');
  assert.equal(validate({ ...ok, pid: undefined }), 'pid');
  assert.equal(validate({ ...ok, pid: 'NGAN' }), 'pid');
  assert.equal(validate({ ...ok, name: '   ' }), 'name');
  assert.equal(validate({ ...ok, name: 'a'.repeat(11) }), 'name');
  assert.equal(validate({ ...ok, name: '😎😎😎😎😎😎😎😎😎😎' }), null, 'emoji tính theo ký tự, không theo UTF-16');
  ['Bạn 1', 'ban 2', 'Player 3', 'P4', 'Người chơi'].forEach(n => assert.equal(validate({ ...ok, name: n }), 'reserved', n));
  assert.equal(validate({ ...ok, name: 'Bạn Thân' }), null, 'chỉ chặn đúng mẫu mặc định');
  assert.equal(validate({ ...ok, score: 5.5 }), 'score');
  assert.equal(validate({ ...ok, score: 0 }), 'score');
  assert.equal(validate({ ...ok, score: 1000 }), 'score');
});

test('cleanName bỏ ký tự điều khiển/ẩn và gộp khoảng trắng', () => {
  assert.equal(cleanName('  An​   Bình\n '), 'An Bình');
});

test('validateStats: level, số người, reason và pipe index', () => {
  const ok = { level: 'meadow', players: 2, deaths: [{ at: 4, reason: 'pipe' }, { at: 0, reason: 'alive' }] };
  assert.equal(validateStats(ok), null);
  assert.equal(validateStats({ ...ok, level: 'nope' }), 'level');
  assert.equal(validateStats({ ...ok, players: 0 }), 'players');
  assert.equal(validateStats({ ...ok, players: 5 }), 'players');
  assert.equal(validateStats({ ...ok, deaths: [{ at: 0, reason: 'unknown' }] }), 'reason');
  assert.equal(validateStats({ ...ok, deaths: [{ at: 1000, reason: 'pipe' }] }), 'at');
  assert.equal(validateStats({ ...ok, deaths: Array(5).fill({ at: 0, reason: 'alive' }) }), 'deaths');
});

/* ------------------------------- Tuần ------------------------------- */

test('weekId theo giờ Việt Nam: tuần đổi đúng 0h thứ Hai', () => {
  assert.equal(weekId(T_W47), '2026-W47');
  assert.equal(weekId(Date.UTC(2026, 10, 22, 16, 59)), '2026-W47', 'Chủ nhật 23:59 giờ VN vẫn là tuần cũ');
  assert.equal(weekId(Date.UTC(2026, 10, 22, 17, 0)), '2026-W48', 'thứ Hai 0:00 giờ VN sang tuần mới');
  assert.equal(weekId(Date.UTC(2026, 0, 1, 5)), '2026-W01');
  assert.equal(weekId(Date.UTC(2027, 0, 1, 5)), '2026-W53', 'năm 2026 có 53 tuần ISO');
  assert.equal(weekResetsAt(T_W47), Date.UTC(2026, 10, 22, 17, 0));
});

/* ------------------------------- Bảng tuần & tổng ------------------------------- */

test('bảng tuần tách khỏi mọi lúc; sang tuần mới được ghi lại từ đầu', async () => {
  const st = memoryStore(), key = `${PID_A}:An`;
  assert.deepEqual(await st.submit('meadow', key, 'An', 9, '😎', T_W47), { improved: true, best: 9, weekImproved: true, weekBest: 9 });
  assert.deepEqual(await st.submit('meadow', key, 'An', 4, '😎', T_W48), { improved: false, best: 9, weekImproved: true, weekBest: 4 });
  assert.deepEqual(await st.submit('meadow', key, 'An', 2, '😎', T_W48), { improved: false, best: 9, weekImproved: false, weekBest: 4 });
  assert.deepEqual((await st.top('meadow', 'all', 10, T_W48)).map(t => t.score), [9]);
  assert.deepEqual((await st.top('meadow', 'week', 10, T_W48)).map(t => t.score), [4]);
  assert.deepEqual((await st.top('meadow', 'week', 10, T_W47)).map(t => t.score), [9], 'tuần cũ vẫn giữ');
});

test('bảng tổng cộng kỷ lục các màn, chỉ cộng phần tăng', async () => {
  const st = memoryStore(), a = `${PID_A}:An`, b = `${PID_B}:Bình`;
  await st.submit('meadow', a, 'An', 5, '😎', T_W47);
  await st.submit('cave', a, 'An', 3, '😎', T_W47);
  await st.submit('meadow', b, 'Bình', 6, '🐸', T_W47);
  await st.submit('meadow', a, 'An', 7, '😎', T_W47);   // +2
  await st.submit('meadow', a, 'An', 4, '😎', T_W47);   // thấp hơn: không đổi
  const total = await st.top('total', 'all', 10, T_W47);
  assert.deepEqual(total.map(t => [t.name, t.score, t.emoji]), [['An', 10, '😎'], ['Bình', 6, '🐸']]);
  const wk = await st.top('total', 'week', 10, T_W47);
  assert.deepEqual(wk.map(t => [t.name, t.score]), [['An', 10], ['Bình', 6]]);
  assert.deepEqual(await st.top('total', 'week', 10, T_W48), [], 'tuần mới bảng tổng tuần trống');
});

test('một người gửi nhiều điểm cùng lúc: bảng tổng không cộng trùng', async () => {
  const fake = fakeUpstash(), key = `${PID_A}:An`;
  const st = upstashStore('https://x.upstash.io', 'tok', fake.fetchImpl);
  await Promise.all(Array.from({ length: 10 }, () => st.submit('meadow', key, 'An', 5, '😎', T_W47)));
  await Promise.all([st.submit('cave', key, 'An', 3, '😎', T_W47), st.submit('meadow', key, 'An', 7, '😎', T_W47)]);
  for (const period of ['all', 'week']) assert.deepEqual((await st.top('total', period, 10, T_W47)).map(t => t.score), [10], period);
});

test('một lần ghi điểm lỗi không làm kẹt lần gửi sau của người đó', async () => {
  const fake = fakeUpstash(), key = `${PID_A}:An`;
  let calls = 0;
  const st = upstashStore('https://x.upstash.io', 'tok', (url, opts) => { if (++calls === 1) throw new Error('mất mạng'); return fake.fetchImpl(url, opts); });
  const send = () => st.submit('meadow', key, 'An', 5, '😎', T_W47);
  const [first, second] = await Promise.allSettled([send(), send()]);
  assert.equal(first.status, 'rejected');
  assert.equal(second.value.best, 5);
});

test('thống kê memoryStore đếm lượt, reason và gộp pipe index từ 30+', async () => {
  const st = memoryStore();
  await st.recordStats('meadow', [{ at: 4, reason: 'pipe' }, { at: 30, reason: 'ground' }, { at: 8, reason: 'alive' }]);
  await st.recordStats('meadow', [{ at: 31, reason: 'pipe' }]);

  assert.deepEqual(await st.stats(['meadow', 'cave']), {
    meadow: { plays: 2, reasons: { pipe: 2, ground: 1, alive: 1 }, pipes: { 4: 1, '30+': 2 } },
    cave: { plays: 0, reasons: {}, pipes: {} }
  });
});

/* ------------------------------- Upstash (Redis giả) ------------------------------- */

test('upstashStore gửi đúng lệnh Redis và giữ khoá dữ liệu cũ', async () => {
  const fake = fakeUpstash();
  const st = upstashStore('https://x.upstash.io/', 'tok', fake.fetchImpl);
  assert.deepEqual(await st.submit('meadow', `${PID_A}:An`, 'An', 5, '😎', T_W47), { improved: true, best: 5, weekImproved: true, weekBest: 5 });
  assert.deepEqual(await st.submit('meadow', `${PID_A}:An`, 'An', 3, '😎', T_W47), { improved: false, best: 5, weekImproved: false, weekBest: 5 });
  await st.submit('meadow', `${PID_B}:An`, 'An', 9, '🐸', T_W47);
  await st.submit('cave', `${PID_B}:An`, 'An', 2, '🐸', T_W47);

  assert.ok(fake.z.has('df:v2:scores:meadow'), 'khoá mọi lúc giữ nguyên dạng v2 đã có dữ liệu thật');
  assert.ok(fake.z.has('df:v2:wk:2026-W47:meadow'));
  assert.ok(fake.log.includes('EXPIRE'), 'bảng tuần có hạn');

  const top = await st.top('meadow', 'all', 10, T_W47);
  assert.deepEqual(top.map(t => [t.key, t.name, t.score, t.emoji]), [[`${PID_B}:An`, 'An', 9, '🐸'], [`${PID_A}:An`, 'An', 5, '😎']]);
  assert.deepEqual((await st.top('total', 'all', 10, T_W47)).map(t => [t.key, t.score]), [[`${PID_B}:An`, 11], [`${PID_A}:An`, 5]]);
  assert.deepEqual(await st.top('sunset', 'all', 10, T_W47), []);

  const bests = await st.bests(['meadow', 'sunset', 'cave']);
  assert.deepEqual(bests, { meadow: { key: `${PID_B}:An`, name: 'An', score: 9 }, cave: { key: `${PID_B}:An`, name: 'An', score: 2 } });
});

test('upstashStore lưu thống kê bằng HINCRBY/HGETALL ở key riêng', async () => {
  const fake = fakeUpstash();
  const st = upstashStore('https://x.upstash.io', 'tok', fake.fetchImpl);
  await st.recordStats('meadow', [{ at: 30, reason: 'fire' }, { at: 2, reason: 'alive' }]);

  assert.deepEqual(await st.stats(['meadow']), {
    meadow: { plays: 1, reasons: { fire: 1, alive: 1 }, pipes: { '30+': 1 } }
  });
  assert.ok(fake.log.includes('HINCRBY'));
  assert.ok(fake.log.includes('HGETALL'));
  assert.ok(fake.h.has(KEYS.stats('meadow')));
  assert.equal(fake.z.has(KEYS.all('meadow')), false, 'không đụng key leaderboard');
});

test('upstashStore.stats đọc mọi màn trong một lần gọi pipeline', async () => {
  const fake = fakeUpstash();
  let calls = 0;
  const st = upstashStore('https://x.upstash.io', 'tok', (url, opts) => { calls++; return fake.fetchImpl(url, opts); });
  await st.recordStats('cave', [{ at: 3, reason: 'hazard' }]);
  calls = 0;
  const stats = await st.stats(['meadow', 'cave', 'ice']);
  assert.equal(calls, 1);
  assert.deepEqual(stats.cave, { plays: 1, reasons: { hazard: 1 }, pipes: { 3: 1 } });
  assert.deepEqual(stats.ice, { plays: 0, reasons: {}, pipes: {} });
});

test('đọc bảng nhiều lần chỉ hỏi Upstash một lần mỗi 30 giây; có kỷ lục mới thì thấy ngay', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: T_W47 });
  const fake = fakeUpstash(), key = `${PID_A}:An`, levels = ['meadow', 'cave'];
  let calls = 0, down = false;
  const st = upstashStore('https://x.upstash.io', 'tok', (url, opts) => {
    calls++;
    if (down) throw new Error('mất mạng');
    return fake.fetchImpl(url, opts);
  });
  const readAll = async () => ({
    all: (await st.top('meadow')).map(r => r.score), week: (await st.top('meadow', 'week')).map(r => r.score),
    total: (await st.top('total')).map(r => r.score), best: ((await st.bests(levels)).meadow || {}).score,
    plays: (await st.stats(levels)).meadow.plays
  });
  const cost = async fn => { calls = 0; const got = await fn(); return [calls, got]; };

  await st.submit('meadow', key, 'An', 5, '😎');
  const first = await readAll();
  assert.deepEqual(first, { all: [5], week: [5], total: [5], best: 5, plays: 0 });
  await st.recordStats('meadow', [{ at: 5, reason: 'pipe' }]);
  assert.deepEqual(await cost(readAll), [0, first], 'đọc lại trong 30 giây không hỏi Upstash');

  await st.submit('meadow', key, 'An', 8, '😎');
  assert.deepEqual(await readAll(), { all: [8], week: [8], total: [8], best: 8, plays: 1 }, 'kỷ lục mới hiện ngay ở mọi bảng');
  await st.recordStats('meadow', [{ at: 5, reason: 'pipe' }]);

  t.mock.timers.tick(30001);
  const [asked, later] = await cost(readAll);
  assert.ok(asked > 0); assert.equal(later.plays, 2, 'hết 30 giây thì đọc số mới');

  t.mock.timers.tick(30001);
  down = true; await assert.rejects(st.top('meadow'));
  down = false; assert.equal((await st.top('meadow'))[0].score, 8, 'lần đọc lỗi không bị nhớ');

  t.mock.timers.setTime(T_W48);
  assert.deepEqual(await st.top('meadow', 'week'), [], 'sang tuần mới không trả bảng tuần cũ');
});

test('rebuildTotal dựng bảng tổng từ kỷ lục cũ đúng một lần', async () => {
  const fake = fakeUpstash();
  // Dữ liệu có từ trước tính năng: chỉ có bảng từng màn + meta
  fake.z.set(KEYS.all('meadow'), new Map([[`${PID_A}:An`, 7], [`${PID_B}:Bình`, 4]]));
  fake.z.set(KEYS.all('cave'), new Map([[`${PID_A}:An`, 3]]));
  fake.h.set(KEYS.meta('meadow'), new Map([[`${PID_A}:An`, JSON.stringify({ name: 'An', emoji: '😎' })], [`${PID_B}:Bình`, JSON.stringify({ name: 'Bình', emoji: '🐸' })]]));
  fake.h.set(KEYS.meta('cave'), new Map([[`${PID_A}:An`, JSON.stringify({ name: 'An', emoji: '😎' })]]));
  const st = upstashStore('https://x.upstash.io', 'tok', fake.fetchImpl);

  assert.equal(await st.rebuildTotal(['meadow', 'cave', 'ice']), true);
  assert.deepEqual((await st.top('total')).map(t => [t.name, t.score, t.emoji]), [['An', 10, '😎'], ['Bình', 4, '🐸']]);
  await st.submit('ice', `${PID_B}:Bình`, 'Bình', 2, '🐸');
  assert.equal(await st.rebuildTotal(['meadow', 'cave', 'ice']), false, 'chạy lại không làm gì');
  assert.deepEqual((await st.top('total')).map(t => [t.name, t.score]), [['An', 10], ['Bình', 6]]);
});

/* ------------------------------- HTTP ------------------------------- */

test('API: gửi điểm trả top mọi lúc + tuần; trùng tên khác máy là 2 dòng; cờ me', async () => {
  await withServer(memoryStore(), async base => {
    let r = await (await post(base, { level: 'meadow', pid: PID_A, name: 'An', score: 7, emoji: '😎' })).json();
    assert.equal(r.improved, true); assert.equal(r.weekImproved, true);
    assert.ok(r.resetsAt > Date.now());
    r = await (await post(base, { level: 'meadow', pid: PID_B, name: 'An', score: 3, emoji: '🐸' })).json();
    assert.deepEqual(r.top.map(t => [t.name, t.score, t.me]), [['An', 7, false], ['An', 3, true]]);
    assert.deepEqual(r.topWeek.map(t => [t.score, t.me]), [[7, false], [3, true]]);
    assert.ok(r.top.every(t => !('key' in t)), 'không lộ mã máy');

    const wk = await get(base, `/api/scores?board=meadow&period=week&pid=${PID_A}`);
    assert.equal(wk.period, 'week'); assert.match(wk.week, /^\d{4}-W\d{2}$/);
    assert.deepEqual(wk.top.map(t => t.me), [true, false]);
    const total = await get(base, `/api/scores?board=total&period=all&pid=${PID_B}`);
    assert.deepEqual(total.top.map(t => [t.score, t.me]), [[7, false], [3, true]]);
    const legacy = await get(base, '/api/scores?level=meadow');
    assert.equal(legacy.board, 'meadow'); assert.equal(legacy.period, 'all');
    assert.ok(legacy.top.every(t => t.me === false));

    const bests = await get(base, `/api/bests?pid=${PID_A}`);
    assert.deepEqual(bests.bests.meadow, { name: 'An', score: 7, me: true });

    assert.equal((await fetch(base + '/api/scores?board=nope')).status, 400);
    assert.equal((await fetch(base + '/api/scores?board=total&period=month')).status, 400);
    assert.equal((await post(base, { level: 'meadow', pid: PID_A, name: 'Bạn 1', score: 9 })).status, 400);
    assert.equal((await fetch(base + '/api/scores', { method: 'POST', body: '{oops' })).status, 400);
  });
});

test('API chỉ nhận biểu tượng của game; thứ khác, kể cả chữ, thành 🙂', async () => {
  await withServer(memoryStore(), async base => {
    const names = ['An', 'Bình', 'Chi', 'Dung', 'Em', 'Giang'];
    const sent = ['💀', 'SEND PIC', '<b>', '🍺', '', undefined];
    let r;
    for (let i = 0; i < sent.length; i++) {
      r = await post(base, { level: 'meadow', pid: PID_A, name: names[i], score: 20 - i, emoji: sent[i] });
      assert.equal(r.status, 200);
    }
    assert.deepEqual((await r.json()).top.map(t => t.emoji), ['💀', '🙂', '🙂', '🙂', '🙂', '🙂']);
    assert.equal((await post(base, { level: 'meadow', pid: PID_A, name: 'Hà', score: 3, emoji: 5 })).status, 400);
  });
});

test('minRoundMs: thời gian tối thiểu tăng theo số ống, theo spawnDist/maxSpeed của màn', () => {
  assert.equal(minRoundMs('meadow', 10), 10 * 240 / 3.2 / 60 * 1000 * 0.8);
  assert.ok(minRoundMs('meadow', 999) > 15 * 60 * 1000, '999 ống ở Đồng cỏ cần hơn 15 phút');
  assert.ok(minRoundMs('meadow', 999) < 20 * 60 * 1000, 'helper post() chờ 20 phút là đủ');
});

test('API vé vòng chơi: thiếu/giả/sai màn/quá nhanh/dùng lại/hết hạn đều bị từ chối', async () => {
  await withServer(memoryStore(), async base => {
    const body = { level: 'meadow', pid: PID_A, name: 'An', score: 10, emoji: '😎' };
    const error = async r => [r.status, (await r.json()).error];

    assert.deepEqual(await error(await postJson(base, '/api/round', { level: 'nope', players: 1 })), [400, 'level']);
    assert.deepEqual(await error(await postJson(base, '/api/round', { level: 'meadow', players: 5 })), [400, 'players']);
    assert.deepEqual(await error(await post(base, { ...body, token: undefined })), [400, 'round'], 'gửi kiểu console như cũ: không có vé');

    let token = await roundToken(base, 'meadow');
    assert.match(token, /^meadow\.1\.\d+\.[a-f0-9]{16}\.[a-f0-9]{64}$/);
    wait(minRoundMs('meadow', 10) - 1000);
    assert.deepEqual(await error(await post(base, { ...body, token })), [400, 'time'], 'chưa đủ thời gian bay qua 10 ống');
    assert.deepEqual(await error(await post(base, { ...body, token: token.replace(/^meadow/, 'sunset') })), [400, 'round'], 'sửa màn thì sai chữ ký');
    const forged = token.slice(0, -1) + (token.endsWith('0') ? '1' : '0');
    assert.deepEqual(await error(await post(base, { ...body, token: forged })), [400, 'round'], 'chữ ký giả');
    assert.deepEqual(await error(await post(base, { ...body, level: 'cave', token })), [400, 'round'], 'vé màn khác');
    wait(2000);
    assert.equal((await post(base, { ...body, token })).status, 200);
    assert.deepEqual(await error(await post(base, { ...body, token })), [400, 'round'], 'mỗi tên chỉ dùng vé một lần');

    token = await roundToken(base, 'meadow', 2);
    wait(60 * 1000);
    assert.equal((await post(base, { ...body, name: 'Bình', score: 3, token })).status, 200);
    assert.equal((await post(base, { ...body, name: 'Chi', score: 3, token })).status, 200);
    assert.deepEqual(await error(await post(base, { ...body, name: 'Dũng', score: 3, token })), [400, 'round'], 'vé 2 người chỉ đủ 2 tên');

    token = await roundToken(base, 'meadow');
    wait(3 * 3600 * 1000);
    assert.deepEqual(await error(await post(base, { ...body, token })), [400, 'round'], 'vé quá 2 giờ');
  });
});

/** Gửi liền 70 yêu cầu, yêu cầu thứ i kèm headersOf(i); trả số lần bị từ chối vì quá 60 lần một phút. */
const countRefused = async (base, headersOf) => {
  let refused = 0;
  for (let i = 0; i < 70; i++) if ((await fetch(base + '/api/health', { headers: headersOf(i) })).status === 429) refused++;
  return refused;
};

test('giới hạn tần suất: đổi header mỗi lần gửi không né được', async () => {
  await withServer(memoryStore(), async base => {
    assert.equal(await countRefused(base, i => ({ 'X-Forwarded-For': `10.0.0.${i}` })), 10);
  });
  await withServer(memoryStore(), async base => {
    assert.equal(await countRefused(base, i => ({ 'CF-Connecting-IP': `10.0.0.${i}` })), 10, 'ngoài Render không có Cloudflare đứng trước nên header này cũng tự điền được');
  });
});

test('giới hạn tần suất trên Render: tính riêng theo địa chỉ Cloudflare ghi, bỏ qua X-Forwarded-For', async () => {
  await withServer(memoryStore(), async base => {
    const from = ip => i => ({ 'CF-Connecting-IP': ip, 'X-Forwarded-For': `10.0.0.${i}` });
    assert.equal(await countRefused(base, from('203.0.113.1')), 10);
    assert.equal(await countRefused(base, from('203.0.113.2')), 10, 'người khác có hạn mức riêng, không bị người trước dùng hết');
  }, { onRender: true });
  await withServer(memoryStore(), async base => {
    assert.equal(await countRefused(base, i => ({ 'X-Forwarded-For': `10.0.0.${i}` })), 10, 'thiếu CF-Connecting-IP thì tính theo kết nối');
  }, { onRender: true });
});

test('server tự nhận ra đang chạy trên Render qua biến RENDER', async t => {
  const before = process.env.RENDER;
  t.after(() => { if (before === undefined) delete process.env.RENDER; else process.env.RENDER = before; });
  process.env.RENDER = 'true';
  await withServer(memoryStore(), async base => {
    assert.equal(await countRefused(base, i => ({ 'CF-Connecting-IP': `10.0.0.${i}` })), 0, 'mỗi địa chỉ một hạn mức');
  });
});

test('mỗi địa chỉ xin tối đa 60 vé và gửi tối đa 100 điểm trong 10 phút', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: T_W47 });
  await withServer(memoryStore(), async base => {
    const accepted = async (path, times) => {
      let n = 0;
      for (let i = 0; i < times; i++) {
        if (i % 50 === 0) t.mock.timers.tick(60001);   // qua phút mới, để chỉ đo hạn mức 10 phút
        if ((await postJson(base, path, {})).status !== 429) n++;
      }
      return n;
    };
    assert.equal(await accepted('/api/round', 80), 60);
    assert.equal(await accepted('/api/scores', 120), 100);
  });
});

test('API thống kê ẩn danh: POST cộng số liệu, GET trả đủ màn, dữ liệu sai bị từ chối', async () => {
  await withServer(memoryStore(), async base => {
    const body = { level: 'meadow', players: 2, deaths: [{ at: 5, reason: 'pipe' }, { at: 9, reason: 'alive' }] };
    const sent = await postStats(base, body);
    assert.equal(sent.status, 200);
    assert.deepEqual(await sent.json(), { ok: true });

    assert.equal((await postStats(base, { ...body, level: 'unknown' })).status, 400);
    assert.equal((await postStats(base, { ...body, players: 0 })).status, 400);
    assert.equal((await postStats(base, { ...body, deaths: [{ at: 0, reason: 'name' }] })).status, 400);
    assert.equal((await postStats(base, { ...body, deaths: [{ at: 1000, reason: 'pipe' }] })).status, 400);

    const response = await get(base, '/api/stats');
    assert.equal(Object.keys(response.stats).length, require('../web/js/levels.js').length);
    assert.deepEqual(response.stats.meadow, { plays: 1, reasons: { pipe: 1, alive: 1 }, pipes: { 5: 1 } });
    assert.deepEqual(response.stats.cave, { plays: 0, reasons: {}, pipes: {} });
  });
});

test('server chạy với upstashStore giả từ đầu tới cuối', async () => {
  const fake = fakeUpstash();
  await withServer(upstashStore('https://x.upstash.io', 'tok', fake.fetchImpl), async base => {
    assert.equal((await get(base, '/api/health')).store, 'upstash');
    const r = await (await post(base, { level: 'ice', pid: PID_A, name: 'Chi', score: 11, emoji: '🐧' })).json();
    assert.deepEqual(r.top.map(t => [t.name, t.score, t.me]), [['Chi', 11, true]]);
    assert.deepEqual((await get(base, `/api/scores?board=total&period=week&pid=${PID_A}`)).top.map(t => [t.name, t.score, t.me]), [['Chi', 11, true]]);
  });
});

test('tĩnh: phục vụ index.html và web/, không lộ server/ hay tests/', async () => {
  await withServer(memoryStore(), async base => {
    const idx = await fetch(base + '/');
    assert.equal(idx.status, 200);
    assert.ok((await idx.text()).includes('DUAL'));
    assert.equal((await fetch(base + '/web/js/app.js')).status, 200);
    assert.equal((await fetch(base + '/server/index.js')).status, 404);
    assert.equal((await fetch(base + '/tests/helpers.js')).status, 404);
    assert.equal((await fetch(base + '/package.json')).status, 404);
  });
});

test('mọi câu trả lời, kể cả lỗi, đều kèm header bảo vệ người chơi', async () => {
  await withServer(memoryStore(), async base => {
    for (const p of ['/', '/web/js/app.js', '/api/health', '/api/nope', '/server/index.js', '//']) {
      const h = (await fetch(base + p)).headers;
      assert.equal(h.get('x-content-type-options'), 'nosniff', p);
      assert.equal(h.get('referrer-policy'), 'no-referrer', p);
      assert.equal(h.get('permissions-policy'), 'camera=(self), microphone=(), geolocation=()', p);
      assert.match(h.get('content-security-policy'), /^default-src 'none'; script-src 'self';/, p);
    }
  });
});

test('CSP trong index.html giống của server, đứng trước mọi file trang nạp, và trang không có mã viết thẳng', async () => {
  const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const html = read('index.html'), meta = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(html);
  assert.ok(meta, 'GitHub Pages không gửi được header nên trang phải tự mang CSP');
  assert.ok(meta.index < html.search(/<(link|script)\b/), 'CSP chỉ có tác dụng với những gì đứng sau nó');
  await withServer(memoryStore(), async base => {
    assert.equal((await fetch(base + '/')).headers.get('content-security-policy'), `${meta[1]}; frame-ancestors 'none'`);
  });
  assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)/, 'script viết thẳng trong trang sẽ bị CSP chặn');
  [html, read('web/js/app.js')].forEach(code => assert.doesNotMatch(code, /<[^>]*\son\w+=/, 'onclick="..." cũng vậy, dùng addEventListener'));
});

test('mọi script trong index.html đều có defer, nếu không trang mở chậm hẳn', () => {
  // Có thẻ <meta> CSP thì Chrome không tải trước script nữa: thiếu defer là các file tải lần lượt từng cái
  const tags = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').match(/<script\b[^>]*>/g);
  assert.ok(tags.length > 0);
  assert.deepEqual(tags.filter(tag => !/ defer>$/.test(tag)), []);
});

test('địa chỉ hỏng trả 400, server không dừng', async () => {
  await withServer(memoryStore(), async base => {
    // Có hạn chờ: server lỗi thì không trả lời gì, test phải báo hỏng chứ không treo
    const status = async p => (await fetch(base + p, { signal: AbortSignal.timeout(2000) })).status;
    for (const p of ['//', '///', '//x:99999/', '/%', '/%E0%A4%A', '/web/%00']) assert.equal(await status(p), 400, p);
    assert.equal(await status('/'), 200, 'sau các địa chỉ hỏng vẫn phục vụ bình thường');
  });
});

test('tĩnh: ".." viết dưới dạng mã hoá không lấy được file ngoài web/', async () => {
  await withServer(memoryStore(), async base => {
    const status = async p => (await fetch(base + p)).status;
    for (const p of ['/web/..%2fserver%2findex.js', '/web/..%2fpackage.json', '/web/js/..%2f..%2fpackage.json', '/web/%2e%2e%2fpackage.json', '/web/..%5cpackage.json']) assert.equal(await status(p), 404, p);
    assert.equal(await status('/web/js%2fapp.js?v=1'), 200, 'đường dẫn hợp lệ có mã hoá vẫn chạy');
    assert.equal(await status('/index.html?lang=en'), 200);
  });
});
