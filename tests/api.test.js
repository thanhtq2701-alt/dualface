'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/** Nạp api.js vào một trình duyệt giả đã lưu sẵn ảnh mặt; ghi lại mọi yêu cầu gửi đi. */
function loadApi(hostname = 'dualface.onrender.com') {
  const sent = [];
  // Như localStorage thật: đọc được cả bằng getItem() lẫn bằng tên khoá
  const localStorage = Object.create({
    getItem(key) { return Object.hasOwn(this, key) ? this[key] : null; },
    setItem(key, value) { this[key] = String(value); }
  });
  localStorage['dualface.profiles'] = JSON.stringify([{ name: 'An', emoji: '🐸', face: 'data:image/png;base64,iVBORw0KGgo=' }]);
  const sandbox = {
    localStorage, location: { protocol: 'https:', hostname }, crypto: globalThis.crypto, AbortController, setTimeout, clearTimeout,
    fetch: async (url, opts = {}) => { sent.push({ url, body: opts.body || '' }); return { ok: true, status: 200, json: async () => ({ token: 'vé' }) }; }
  };
  const code = fs.readFileSync(path.join(__dirname, '..', 'web/js/core/api.js'), 'utf8');
  vm.runInNewContext(code, sandbox, { filename: 'web/js/core/api.js' });
  return { api: sandbox.DF.api, sent };
}

test('gửi điểm chỉ gồm màn, mã máy, tên, điểm, biểu tượng và vé; không yêu cầu nào mang ảnh mặt', async () => {
  const { api, sent } = loadApi();
  await api.submit('meadow', 'An', 3, '🐸', 'vé');
  assert.deepEqual(Object.keys(JSON.parse(sent[0].body)).sort(), ['emoji', 'level', 'name', 'pid', 'score', 'token']);

  await api.startRound('meadow', 1);
  await api.recordStats('meadow', 1, [{ at: 3, reason: 'pipe' }]);
  await Promise.all([api.health(), api.top('meadow'), api.bests(), api.stats()]);
  assert.equal(sent.length, 7);
  sent.forEach(r => assert.doesNotMatch(r.url + r.body, /data:image|base64/));
});

test('trên GitHub Pages không gọi máy chủ, vì ở đó không có', async () => {
  const { api, sent } = loadApi('ai-do.github.io');
  assert.equal(await api.health(), null);
  assert.equal(api.available, false);
  assert.deepEqual(sent, []);
});
