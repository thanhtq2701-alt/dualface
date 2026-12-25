'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const VI = /[\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u1ef9]/;                  // chữ có dấu
const JS_FILES = ['web/js/app.js', 'web/js/engine/flappy.js', 'web/js/core/input.js', 'web/js/core/camera.js'];
const LEVELS = require('../web/js/levels.js');

function loadDF(files = []) {
  const sandbox = { console, Math, Set, Map, URL, Image: class {}, performance };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  ['web/js/core/i18n.js', ...files].forEach(f => vm.runInContext(read(f), sandbox, { filename: f }));
  return sandbox.DF;
}
const EN = loadDF().i18n.EN;
const has = k => Object.prototype.hasOwnProperty.call(EN, k);
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
/** Mọi chuỗi '...' trong mã (bỏ chú thích). */
const literals = code => [...strip(code).matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map(m => m[1]);

/** Câu tĩnh trong index.html: thẻ data-i18n, title, aria-label. */
function pageStrings() {
  const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
  const texts = [...html.matchAll(/<(\w+)(?=[^<>]*\sdata-i18n[\s>])[^<>]*>([\s\S]*?)<\/\1>/g)].map(m => m[2].trim());
  const attrs = [...html.matchAll(/\s(?:title|aria-label)="([^"]*)"/g)].map(m => m[1]).filter(s => VI.test(s));
  const rest = html.replace(/<(\w+)(?=[^<>]*\sdata-i18n[\s>])[^<>]*>[\s\S]*?<\/\1>/g, '').replace(/\s(?:title|aria-label)="[^"]*"/g, '')
    .replace(/<meta[^>]*>/g, '').replace(/<title>[^<]*<\/title>/, '');
  return { title: /<title>([^<]*)<\/title>/.exec(html)[1], texts, attrs, rest };
}

test('index.html: mọi câu tiếng Việt đều được đánh dấu và có bản tiếng Anh', () => {
  const { title, texts, attrs, rest } = pageStrings();
  assert.ok(texts.length > 50 && attrs.length > 10, 'đọc được các câu trong trang');
  assert.deepEqual([title, ...texts, ...attrs].filter(k => !has(k)), []);
  assert.deepEqual(rest.split('\n').filter(l => VI.test(l)).map(l => l.trim()), [], 'chữ chưa gắn data-i18n');
});

test('mã JS: mọi câu tiếng Việt đều là khoá dịch, không viết thẳng trong template', () => {
  const allowed = /^Bạn \d$|^Tiếng Việt$|^Cờ Chill$|^Cầu tàu vui chơi$/;   // tên mặc định đổi qua playerName(); nhãn nút đổi ngôn ngữ; tên riêng trên biển Thanh's City
  const parts = [' trái', ' phải', 'Không tải được ảnh'];  // ghép thành "Shift trái"...; lỗi nội bộ không hiện ra
  JS_FILES.forEach(f => {
    const code = read(f);
    assert.deepEqual(literals(code).filter(s => VI.test(s) && !has(s) && !allowed.test(s) && !parts.includes(s)), [], f);
    const rest = strip(code).replace(/'((?:[^'\\\n]|\\.)*)'/g, "''");
    assert.deepEqual(rest.split('\n').filter(l => VI.test(l)).map(l => l.trim()), [], f + ': chữ nằm ngoài tr()');
  });
});

test('bảng dịch: không có câu thừa, chỗ chèn {x} khớp, bản tiếng Anh không sót chữ Việt', () => {
  const { title, texts, attrs } = pageStrings();
  const used = new Set([title, ...texts, ...attrs, ...JS_FILES.flatMap(f => literals(read(f)))]);
  ['Shift', 'Ctrl', 'Alt'].forEach(k => { used.add(k + ' trái'); used.add(k + ' phải'); });
  used.add('Bạn {n}');
  assert.deepEqual(Object.keys(EN).filter(k => !used.has(k)), [], 'câu không còn dùng');
  const holes = s => [...new Set(s.match(/\{\w+\}/g) || [])].sort().join();
  Object.entries(EN).forEach(([k, v]) => {
    if (typeof v === 'function') {
      const vars = n => Object.fromEntries((k.match(/\{\w+\}/g) || []).map(h => [h.slice(1, -1), n]).concat([['n', n]]));
      [1, 2].forEach(n => assert.ok(!/undefined|\{|NaN/.test(v(vars(n))) && !VI.test(v(vars(n))), k));
    } else {
      assert.equal(holes(v), holes(k), k);
      assert.ok(v.trim() && !VI.test(v), k);
    }
  });
});

test('mọi màn có tên, mô tả, mẹo tiếng Anh', () => {
  LEVELS.forEach(l => ['name', 'tagline', 'tips'].forEach(f => {
    assert.ok(l.en && typeof l.en[f] === 'string' && l.en[f].trim(), `${l.id}.en.${f}`);
    assert.ok(!VI.test(l.en[f]), `${l.id}.en.${f} còn chữ Việt`);
  }));
  assert.equal(new Set(LEVELS.map(l => l.en.name)).size, LEVELS.length, 'tên màn không trùng');
});

test('t(): mặc định tiếng Việt, câu lạ giữ nguyên, số ít/nhiều, giá trị ngôn ngữ lạ về tiếng Việt', () => {
  const { i18n } = loadDF();
  assert.equal(i18n.t('{n} ống', { n: 3 }), '3 ống');
  i18n.setLang('en');
  assert.equal(i18n.t('{n} ống', { n: 1 }), '1 pipe');
  assert.equal(i18n.t('{n} ống', { n: 0 }), '0 pipes');
  assert.equal(i18n.t('Màn {n}: {name}', { n: 3, name: 'Cave' }), 'Level 3: Cave');
  assert.equal(i18n.t('{name} thắng!', { name: '{name}$&' }), '{name}$& wins!', 'tên có ký tự đặc biệt');
  assert.equal(i18n.t('Câu chưa dịch'), 'Câu chưa dịch');
  assert.equal(i18n.t('toString'), 'toString');
  assert.equal(i18n.locale, 'en-GB');
  ['fr', undefined, null, 5].forEach(v => { i18n.setLang('en'); i18n.setLang(v); assert.equal(i18n.lang, 'vi'); });
});

test('tên mặc định đổi theo ngôn ngữ, tên tự đặt giữ nguyên', () => {
  const { i18n } = loadDF();
  assert.equal(i18n.playerName('Player 2'), 'Bạn 2');
  i18n.setLang('en');
  assert.equal(i18n.playerName('Bạn 1'), 'Player 1');
  ['An', 'Bạn', 'Bạn 12', 'Player One', undefined].forEach(n => assert.equal(i18n.playerName(n), n));
});

test('canvas: update() ghi câu tiếng Việt, draw() mới dịch; tên phím theo ngôn ngữ', () => {
  const DF = loadDF(['web/js/core/util.js', 'web/js/core/physics.js', 'web/js/engine/flappy.js', 'web/js/core/input.js', 'web/js/levels.js']);
  DF.i18n.setLang('en');
  const g = new DF.Flappy(DF.LEVELS[4], [{ slot: 0, name: 'An' }], { rng: DF.util.seeded(3) });
  g.applyItem(g.players[0], 'shield');
  g.windWarn = 10; g.pendingWind = 1;
  assert.equal(g.popups[0].text, '🛡️ KHIÊN');
  const drawn = [];
  const ctx = new Proxy({ fillText: s => drawn.push(s), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) },
    { get: (o, k) => (k in o ? o[k] : () => {}) });
  g.draw(ctx, 0);
  assert.ok(drawn.includes('🛡️ SHIELD') && drawn.includes('Press your jump key to start') && drawn.includes('⬇ WIND ⬇'), drawn.join('|'));
  assert.deepEqual(drawn.filter(s => VI.test(s)), []);
  // Màn hình cảm ứng không có phím nhảy: nhắc chạm, nhiều người thì chạm cột của mình
  DF.input.isTouch = () => true;
  const startHint = n => {
    drawn.length = 0;
    new DF.Flappy(DF.LEVELS[0], Array.from({ length: n }, (_, i) => ({ slot: i, name: 'P' + (i + 1) }))).draw(ctx, 0);
    return drawn.filter(s => s.endsWith(' to start'));
  };
  assert.deepEqual([startHint(1), startHint(3)], [['Tap to start'], ['Tap your column to start']]);
  assert.equal(DF.input.keyName('ShiftRight'), 'Right Shift');
  DF.i18n.setLang('vi');
  assert.equal(DF.input.keyName('ShiftRight'), 'Shift phải');
});
