'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const SCRIPTS = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);

/** Phần tử giả: thuộc tính hay hàm nào cũng có, và đều là phần tử giả khác. Chỉ ghi lại HTML được gán vào innerHTML. */
function fakeElement(written) {
  const own = new Map();
  return new Proxy(function () {}, {
    get(_, key) {
      if (key === Symbol.toPrimitive) return () => 0;
      if (!own.has(key)) own.set(key, fakeElement(written));
      return own.get(key);
    },
    set(_, key, value) { if (key === 'innerHTML') written.push(String(value)); own.set(key, value); return true; },
    apply: () => fakeElement(written)
  });
}

/** Mở trang với dữ liệu lưu sẵn và câu trả lời của server cho trước; trả {DF, app, written, sent}:
 *  mọi đoạn HTML app.js viết ra và mọi yêu cầu nó gửi đi. */
async function openPage(search, stored, answer, navigator = {}) {
  const written = [], sent = [], document = fakeElement(written);
  const loading = { on: true, langWhenShown: null };   // class "loading" của <html>, và ngôn ngữ của trang lúc bỏ class đó
  document.documentElement.classList = { remove(c) { if (c === 'loading' && loading.on) { loading.on = false; loading.langWhenShown = document.documentElement.lang; } } };
  const sandbox = {
    console, URL, URLSearchParams, AbortController, performance, crypto: globalThis.crypto,
    document, history: {}, navigator, innerWidth: 1280, innerHeight: 800,
    location: { protocol: 'https:', href: 'https://x/' + search, search },
    localStorage: { getItem: k => (k in stored ? JSON.stringify(stored[k]) : null), setItem() {}, removeItem() {} },
    Image: class { set src(_) { queueMicrotask(() => this.onload()); } },
    getComputedStyle: () => ({ display: 'block' }), matchMedia: () => ({ matches: false }), addEventListener() {},
    requestAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    fetch: async (url, opts = {}) => { sent.push(url + ' ' + (opts.body || '')); return { ok: true, status: 200, json: async () => answer(url) }; }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  SCRIPTS.forEach(f => vm.runInContext(read(f), sandbox, { filename: f }));
  await settle();
  return { DF: sandbox.DF, app: sandbox.DF.app, written, sent, loading };
}
/** Chờ các lời gọi server giả và việc nạp ảnh giả chạy xong. */
const settle = () => new Promise(r => setImmediate(() => setImmediate(r)));

/** Chơi một vòng tới lúc mọi người rơi; ai cũng có sẵn vài ống để điểm được gửi đi. */
async function playRound(app) {
  app.startRound();
  app.state.game.players.forEach(p => { p.score = 3; });
  await finishRound(app);
}
async function finishRound(app) {
  app.state.game.started = true;
  for (let i = 0; i < 5000 && !app.state.game.over; i++) app.state.game.update({ pressed: () => 0 });
  assert.ok(app.state.lastResults, 'vòng chơi kết thúc');
  await settle();
}

test('dữ liệu người chơi không chen được mã HTML vào trang, ở mọi màn hình', async () => {
  const hack = where => `"><i hack=${where}>`;
  const row = { name: hack('board-name'), emoji: hack('board-emoji'), score: 5 };
  const stored = {
    'dualface.profiles': [{ name: hack('name'), emoji: hack('emoji') }, { name: hack('name2'), emoji: '🙂', face: hack('face') }],
    'dualface.settings': { playerCount: 2, keys: [[hack('key')]] },
    'dualface.records': { meadow: { best: hack('best'), by: hack('by') } },
    'dualface.match-history': [{ level: 'meadow', at: 1, results: [{ name: hack('history'), score: 3, place: 1, reason: 'pipe' }] }]
  };
  const answer = url => url.startsWith('/api/round') ? { token: 'vé' } : url.startsWith('/api/bests') ? { bests: { cave: row } }
    : { top: [row], topWeek: [row], resetsAt: Date.now() + 3600000, store: 'memory' };

  // Màn hình -> những dữ liệu phải hiện ở đó (đã đổi thành chữ thường), để chắc là test có đi qua đúng chỗ
  const screens = {
    '?screen=home': ['name', 'name2', 'emoji', 'face', 'key', 'best', 'by'],
    '?screen=levels': ['best', 'board-name'],
    '?screen=ready&level=meadow': ['name', 'name2', 'emoji', 'face', 'key'],
    '?screen=history': ['history'],
    '?screen=board': ['board-name', 'board-emoji'],
    results: ['name', 'name2', 'emoji', 'face', 'board-name', 'board-emoji']
  };
  for (const [screen, expected] of Object.entries(screens)) {
    const { app, written } = await openPage(screen === 'results' ? '' : screen, stored, answer);
    if (screen === 'results') {
      written.length = 0;
      await playRound(app);
    }
    const html = written.join('\n');
    assert.deepEqual([...new Set(html.match(/<i hack=[\w-]+/g))], [], screen);
    expected.forEach(where => assert.ok(html.includes(`&lt;i hack=${where}&gt;`), `${screen}: có hiện ${where}`));
  }
});

test('tên người chơi không chen được mã HTML vào kết quả 2 đội, bảng điểm giải đấu và tên nhà vô địch', async () => {
  const names = ['a', 'b', 'c', 'd'].map(who => `<i hack=${who}>`);
  const stored = { 'dualface.settings': { playerCount: 4 }, 'dualface.profiles': names.map(name => ({ name, emoji: '🙂' })) };
  const { app, written } = await openPage('', stored, () => ({}));
  const finish = () => {
    app.state.game.players.forEach((p, i) => { p.y = i ? 500 : 50; });   // người đầu ở cao nhất nên rơi sau cùng và thắng
    written.length = 0;
    return finishRound(app);
  };
  const check = screen => {
    const html = written.join('\n');
    assert.doesNotMatch(html, /<i hack=/, screen);
    names.forEach((_, i) => assert.ok(html.split(`&lt;i hack=${'abcd'[i]}&gt;`).length > 2, `${screen}: hiện tên ở cả bảng hạng lẫn bảng ${screen}`));
  };

  app.state.mode = 'team';
  app.startRound();
  await finish();
  check('2 đội');

  app.state.mode = 'single';
  app.startTournament(false, 'chaos');   // vòng cuối của giải: có cả bảng điểm lẫn nhà vô địch
  await finish();
  check('giải đấu');
  assert.ok(written.some(html => /Vô địch: <span[^>]*>&lt;i hack=a&gt;/.test(html)), 'có hiện nhà vô địch');
});

test('chữ trên trang được giấu lúc đang tải, chỉ hiện ra khi đã đúng ngôn ngữ', async () => {
  assert.match(read('index.html'), /<html [^>]*class="loading"/);
  assert.match(read('web/css/style.css'), /\.loading \.overlay-card > :not\(\.title\)[^{]*\{ visibility: hidden; \}/);
  for (const lang of ['en', 'vi']) {
    const { loading } = await openPage(`?lang=${lang}`, {}, () => ({}));
    assert.deepEqual(loading, { on: false, langWhenShown: lang });
  }
});

test('ảnh mặt không nằm trong yêu cầu nào từ lúc mở trang tới lúc gửi điểm', async () => {
  const face = 'data:image/png;base64,iVBORw0KGgo=';
  const stored = { 'dualface.settings': { playerCount: 2 }, 'dualface.profiles': [{ name: 'An', emoji: '🐸', face }, { name: 'Bình', emoji: '🐼', face }] };
  const { app, sent } = await openPage('', stored, () => ({ token: 'vé', top: [], topWeek: [], store: 'memory' }));
  await playRound(app);
  assert.equal(sent.filter(r => r.startsWith('/api/scores {')).length, 2, 'cả hai người đều gửi điểm');
  assert.ok(sent.some(r => r.startsWith('/api/stats {')) && sent.some(r => r.startsWith('/api/round {')));
  sent.forEach(r => assert.doesNotMatch(r, /data:|base64|iVBOR/));
});

test('rời màn chụp lúc trình duyệt còn hỏi quyền thì camera vẫn tắt', async () => {
  let allow;
  const navigator = { mediaDevices: { getUserMedia: () => new Promise(r => { allow = r; }) } };
  const { DF, app } = await openPage('', {}, () => ({}), navigator);
  app.show('camera');
  const opening = DF.camera.open({ readyState: 4, play: async () => {} });
  await settle();
  app.show('home');
  let live = true;
  allow({ getTracks: () => [{ stop() { live = false; } }] });
  await opening;
  assert.equal(live, false);
});
