'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const LEVELS = require('../web/js/levels.js');

function loadAudio() {
  const sandbox = { setTimeout, setInterval, clearInterval, Math };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'web/js/core/audio.js'), 'utf8'), sandbox);
  return sandbox.DF.audio;
}
const music = loadAudio().music;

test('mọi màn có kiểu nhạc riêng, có sẵn trong STYLES', () => {
  LEVELS.forEach(l => assert.ok(music.STYLES[l.music], l.id));
  assert.equal(new Set(LEVELS.map(l => l.music)).size, LEVELS.length);
  assert.ok(music.STYLES.menu);
});

test('nốt nhạc hợp lệ: cao độ nghe được, không quá chói, độ dài và vị trí đúng ô nhịp', () => {
  Object.keys(music.STYLES).forEach(name => {
    for (let bar = 0; bar < 16; bar++) music.notes(name, bar).forEach(e => {
      assert.ok(Number.isInteger(e.step) && e.step >= 0 && e.step < 16, name);
      if (e.drum) return assert.ok(['kick', 'hat', 'snare'].includes(e.drum));
      assert.ok(e.f > 30 && e.f < 1400, `${name} ${e.f}`);
      assert.ok(e.len > 0 && e.step + e.len <= 16 + 4 && e.vol > 0 && e.vol < 0.1, name);
    });
  });
});

test('nhạc lặp theo vòng 16 ô nhịp, hai nửa khác nhau cho đỡ nhàm, và lần nào sinh cũng giống nhau', () => {
  const key = (n, b) => JSON.stringify(music.notes(n, b));
  Object.keys(music.STYLES).forEach(n => {
    assert.equal(key(n, 3), key(n, 19));
    assert.notEqual([0, 1, 2, 3, 4, 5, 6, 7].map(b => key(n, b)).join(), [8, 9, 10, 11, 12, 13, 14, 15].map(b => key(n, b)).join(), n);
  });
});

test('chưa có AudioContext (Node, trước khi người chơi bấm gì) thì gọi nhạc không lỗi', () => {
  const a = loadAudio();
  a.music.play('meadow'); a.music.setLevel(0.3); a.music.setEnabled(false); a.music.play('nope'); a.setMuted(true); a.setAsleep(true);
  assert.equal(a.music.enabled, false);
});
