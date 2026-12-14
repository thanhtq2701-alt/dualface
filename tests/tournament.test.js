'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../web/js/core/tournament.js');

const res = (...rows) => rows.map(([id, place, score]) => ({ id, place, score }));

test('giải nhiều người: hạng 1 được N điểm, hạng cuối 1 điểm, đồng hạng được điểm bằng nhau', () => {
  const t = T.create({ players: ['a', 'b', 'c'], rounds: ['r1', 'r2'] });
  T.record(t, res(['b', 1, 9], ['a', 2, 5], ['c', 3, 0]));
  assert.deepEqual(t.points, { a: 2, b: 3, c: 1 });
  assert.equal(T.advance(t), true);
  T.record(t, res(['a', 1, 4], ['c', 1, 4], ['b', 3, 1]));
  assert.deepEqual(t.points, { a: 5, b: 4, c: 4 });
  assert.deepEqual(T.leaders(t), ['a']);
});

test('giải một người: cộng dồn điểm ghi được', () => {
  const t = T.create({ players: [0], rounds: ['r1', 'r2'], scoring: 'score' });
  T.record(t, res([0, 1, 7])); T.advance(t); T.record(t, res([0, 1, 5]));
  assert.deepEqual(T.standings(t), [{ id: 0, pts: 12, place: 1 }]);
});

test('bảng điểm: bằng điểm thì đồng hạng, người sau nhảy hạng, thứ tự ổn định', () => {
  const t = T.create({ players: [0, 1, 2, 3], rounds: ['r'] });
  Object.assign(t.points, { 0: 3, 1: 8, 2: 8, 3: 1 });
  assert.deepEqual(T.standings(t).map(r => [r.id, r.place]), [[1, 1], [2, 1], [0, 3], [3, 4]]);
  assert.deepEqual(T.leaders(t), [1, 2]);
});

test('tiến trình: vòng hiện tại, vòng kế, vòng cuối, bắt đầu từ giữa giải', () => {
  const t = T.create({ players: [0], rounds: ['x', 'y', 'z'], start: 1 });
  assert.equal(T.current(t), 'y');
  assert.equal(T.upcoming(t), 'z');
  assert.equal(T.advance(t), true);
  assert.ok(T.isLast(t));
  assert.equal(T.upcoming(t), null);
  assert.equal(T.advance(t), false);
  assert.equal(T.current(t), 'z');
  assert.equal(T.create({ players: [0], rounds: ['x'], start: 9 }).index, 0);
  assert.throws(() => T.create({ players: [], rounds: ['x'] }));
});

test('mỗi vòng chỉ tính điểm một lần; giải lưu thành JSON rồi chơi tiếp được', () => {
  let t = T.create({ players: [0, 1], rounds: ['x', 'y'] });
  assert.equal(T.record(t, res([0, 1, 2], [1, 2, 1])), true);
  assert.equal(T.record(t, res([0, 1, 2], [1, 2, 1])), false);
  assert.equal(t.points[0], 2);
  t = JSON.parse(JSON.stringify(t));
  T.advance(t); T.record(t, res([1, 1, 3], [0, 2, 0]));
  assert.deepEqual(T.standings(t).map(r => r.pts), [3, 3]);
  assert.equal(t.history.length, 2);
});
