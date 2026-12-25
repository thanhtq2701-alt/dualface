'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/** camera.js với webcam giả: mỗi lần xin camera phải tự gọi answer(i) (đồng ý) hoặc refuse(i) (từ chối). */
function loadCamera() {
  const asks = [];
  const navigator = { mediaDevices: { getUserMedia: () => new Promise((resolve, reject) => asks.push({ resolve, reject })) } };
  const sandbox = { navigator, Image: class {} };
  sandbox.window = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'web/js/core/camera.js'), 'utf8'), sandbox);
  const answer = i => {
    // Như trình duyệt thật: stop() không phát sự kiện 'ended', chỉ khi camera bị ngắt (rút dây...) mới phát
    const track = { live: true, stop() { this.live = false; }, addEventListener(type, fn) { if (type === 'ended') this.unplug = () => { this.live = false; fn(); }; } };
    asks[i].resolve({ getTracks: () => [track] });
    return track;
  };
  const video = { readyState: 4, play: async () => {} };
  return { camera: sandbox.DF.camera, video, asks, answer, refuse: i => asks[i].reject(new Error('từ chối')) };
}
/** Chờ các bước đang xếp hàng chạy xong. */
const tick = () => new Promise(r => setImmediate(r));

test('camera: mở thì chạy, tắt thì dừng', async () => {
  const { camera, video, answer } = loadCamera();
  const opening = camera.open(video);
  await tick();
  const track = answer(0);
  assert.ok(await opening);
  assert.equal(track.live, true);
  assert.equal(camera.active, true);
  camera.stop();
  assert.equal(track.live, false);
  assert.equal(camera.active, false);
});

test('camera: huỷ lúc trình duyệt còn hỏi quyền thì camera không được bật lên sau đó', async () => {
  const { camera, video, answer } = loadCamera();
  const opening = camera.open(video);
  await tick();
  camera.stop();
  const track = answer(0);
  assert.equal(await opening, null, 'lần mở đã bị huỷ');
  assert.equal(track.live, false);
  assert.equal(camera.active, false);
});

test('camera: mở, huỷ, mở lại thì chỉ lần mở sau còn chạy, dù câu trả lời cũ tới muộn', async () => {
  const { camera, video, asks, answer, refuse } = loadCamera();
  const first = camera.open(video);
  await tick();
  camera.stop();
  const second = camera.open(video);
  await tick();
  assert.equal(asks.length, 1, 'đợi lần xin trước xong mới xin tiếp: chồng lên nhau thì Chrome tắt cả hai');
  const late = answer(0);
  assert.equal(await first, null);
  await tick();
  const kept = answer(1);
  assert.ok(await second);
  assert.deepEqual([kept.live, late.live], [true, false]);
  camera.stop();
  assert.equal(kept.live, false);

  const third = camera.open(video);
  await tick();
  camera.stop();
  refuse(2);
  assert.equal(await third, null, 'từ chối sau khi đã huỷ thì không báo lỗi lên màn chụp đang mở');
  const fourth = camera.open(video);
  await tick();
  refuse(3);
  await assert.rejects(fourth, /từ chối/, 'từ chối bình thường vẫn báo lỗi');
});

test('camera: đang mở mà bị ngắt thì báo đúng một lần; tự tắt hay mở lại rồi thì không báo', async () => {
  const { camera, video, answer } = loadCamera();
  let lost = 0;
  const open = async (i, v = video) => {
    const opening = camera.open(v, () => lost++);
    await tick();
    const track = answer(i);
    return { track, result: await opening };
  };

  const first = (await open(0)).track;
  first.unplug();
  assert.equal(lost, 1);
  assert.equal(camera.active, false);
  first.unplug();
  assert.equal(lost, 1);

  const second = (await open(1)).track;
  camera.stop();
  second.unplug();
  assert.equal(lost, 1, 'người chơi đã tự tắt');

  const third = (await open(2)).track;
  await open(3);
  third.unplug();
  assert.equal(lost, 1, 'camera của lần mở trước');
  assert.equal(camera.active, true, 'lần mở sau vẫn chạy');

  let shown;
  const opening = camera.open({ readyState: 4, play: () => new Promise(r => { shown = r; }) }, () => lost++);
  await tick();
  const fifth = answer(4);
  await tick();
  fifth.unplug();
  shown();
  assert.equal(await opening, null, 'bị ngắt trước khi hình hiện lên thì nút chụp không được mở');
  assert.equal(lost, 2);
});
