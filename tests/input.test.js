'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createInput() {
  const sandbox = {};
  const code = fs.readFileSync(path.join(__dirname, '..', 'web/js/core/input.js'), 'utf8');
  vm.runInNewContext(code, sandbox, { filename: 'web/js/core/input.js' });
  sandbox.DF.input.setPlayerCount(4);
  return sandbox.DF.input;
}

test('phím mặc định: nhãn cũ và slot đúng', () => {
  const input = createInput();
  assert.equal(input.label(0), 'Space / W');
  assert.equal(input.slotOf('ArrowUp'), 1);
  assert.equal(input.slotOf('KeyP'), 2);
  assert.equal(input.slotOf('KeyQ'), -1);
});

test('đổi phím: phím mới thay phím cũ, lấy phím của người khác thì người đó mất phím đó', () => {
  const input = createInput();
  input.setKey(0, 'KeyA');
  assert.equal(input.slotOf('KeyA'), 0);
  assert.equal(input.slotOf('Space'), -1, 'phím mặc định cũ của P1 không còn dùng');
  assert.equal(input.label(0), 'A');
  const saved = input.setKey(1, 'KeyI'); // KeyI là phím mặc định của P3
  assert.equal(input.slotOf('KeyI'), 1);
  assert.equal(input.label(2), 'P', 'P3 còn lại phím P');
  assert.deepEqual(JSON.parse(JSON.stringify(saved)), [['KeyA'], ['KeyI'], null, null]);
  input.setKey(3, 'KeyA');
  assert.equal(input.isCustom(0), false, 'P1 bị lấy mất phím thì về mặc định');
  assert.equal(input.slotOf('KeyA'), 3);
});

test('không gán được phím dành riêng; về mặc định bằng null', () => {
  const input = createInput();
  input.setKey(0, 'Escape');
  assert.equal(input.isCustom(0), false);
  assert.equal(input.canBind('Tab'), false);
  input.setKey(0, 'KeyZ');
  input.setKey(0, null);
  assert.equal(input.label(0), 'Space / W');
});

test('chỉ tính người đang chơi: P không phải phím nhảy khi chỉ có 2 người', () => {
  const input = createInput();
  input.setPlayerCount(2);
  assert.equal(input.slotOf('KeyP'), -1);
  input.setPlayerCount(3);
  assert.equal(input.slotOf('KeyP'), 2);
});

test('loadKeys bỏ qua dữ liệu hỏng hoặc phím dành riêng', () => {
  const input = createInput();
  input.loadKeys([['KeyQ'], 'oops', ['Escape'], [42]]);
  assert.equal(input.slotOf('KeyQ'), 0);
  assert.equal(input.isCustom(1), false);
  assert.equal(input.isCustom(2), false);
  assert.equal(input.isCustom(3), false);
  input.loadKeys(null);
  assert.equal(input.isCustom(0), false);
});

test('tên phím dễ đọc', () => {
  const input = createInput();
  assert.equal(input.keyName('KeyW'), 'W');
  assert.equal(input.keyName('Digit7'), '7');
  assert.equal(input.keyName('ArrowLeft'), '←');
  assert.equal(input.keyName('Numpad0'), 'Num 0');
  assert.equal(input.keyName('ShiftRight'), 'Shift phải');
  assert.equal(input.keyName('ControlLeft'), 'Ctrl trái');
});
