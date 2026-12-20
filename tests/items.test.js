'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDF } = require('./helpers');

const DF = loadDF();
const idle = { pressed: () => 0 };
const W = DF.Flappy.W, H = DF.Flappy.H;

function game(levelId, n = 2, seed = 1) {
  const g = new DF.Flappy(DF.levelById(levelId), Array.from({ length: n }, (_, i) => ({ slot: i, name: 'P' + i })), { rng: DF.util.seeded(seed) });
  g.started = true;
  return g;
}

test('có đúng 13 màn, các màn mới có cơ chế riêng, màn 1 không có vật phẩm', () => {
  assert.equal(DF.LEVELS.length, 13);
  assert.ok(DF.levelById('mirror').mechanics.mirror);
  assert.ok(DF.levelById('boss').mechanics.boss);
  assert.deepEqual([...DF.LEVELS].map(l => l.difficulty), [...DF.LEVELS].map(l => l.difficulty).sort((a, b) => a - b), 'độ khó không giảm theo thứ tự màn');
  assert.ok(DF.levelById('ice').mechanics.icicles);
  assert.ok(DF.levelById('volcano').mechanics.fireballs);
  assert.equal(DF.LEVELS[0].items, undefined);
  assert.ok(DF.LEVELS.slice(1).every(l => l.items && l.items.chance > 0));
});

test('khiên đỡ được một lần va chạm rồi mất', () => {
  const g = game('sunset', 1);
  const p = g.players[0];
  g.applyItem(p, 'shield');
  assert.equal(p.shield, true);
  g.kill(p, 'pipe');
  assert.equal(p.alive, true, 'vẫn sống sau cú va đầu');
  assert.equal(p.shield, false);
  assert.ok(p.inv > 0, 'có vài tick bất tử để thoát khỏi ống');
  p.inv = 0;
  g.kill(p, 'pipe');
  assert.equal(p.alive, false);
});

test('thu nhỏ làm hitbox nhỏ hơn; phình to áp lên đối thủ chứ không phải mình', () => {
  const g = game('sunset', 2);
  const [a, b] = g.players;
  g.applyItem(a, 'small');
  g.update(idle);
  assert.ok(a.size < 1 && b.size === 1);
  assert.ok(g.hitbox(a).w < g.hitbox(b).w);
  g.applyItem(a, 'big');
  g.update(idle);
  assert.ok(b.size > 1 && a.size < 1);
});

test('lông vũ giảm trọng lực: rơi chậm hơn', () => {
  const g1 = game('sunset', 1), g2 = game('sunset', 1);
  g2.applyItem(g2.players[0], 'feather');
  for (let i = 0; i < 20; i++) { g1.update(idle); g2.update(idle); }
  assert.ok(g2.players[0].vy < g1.players[0].vy);
});

test('vật phẩm được nhặt khi chạm và biến mất', () => {
  const g = game('sunset', 1);
  const p = g.players[0];
  g.items.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, kind: 'shield', r: 15, bob: 0 });
  g.update(idle);
  assert.equal(g.items.length, 0);
  assert.equal(p.shield, true);
});

test('nhũ băng rơi khi người chơi tới gần và có thể gây chết', () => {
  const g = game('ice', 1);
  const pipe = { x: 300, w: 62, gapY: 250, gapH: 180, baseY: 250, passed: new Set(), phase: 0, moving: false, icicle: { state: 'hang', y: 250, len: 30, vy: 0 } };
  g.pipes.push(pipe);
  g.update(idle);
  assert.equal(pipe.icicle.state, 'hang', 'còn xa thì chưa rơi');
  pipe.x = g.players[0].x + 40;
  g.update(idle);
  assert.equal(pipe.icicle.state, 'fall');
  // đặt người chơi ngay dưới nhũ băng đang rơi
  const p = g.players[0];
  p.x = pipe.x + pipe.w / 2 - p.w / 2; p.y = pipe.icicle.y + 10; p.vy = 0;
  g.update(idle);
  assert.equal(p.alive, false);
});

test('núi lửa: cầu lửa có báo trước rồi bay lên và biến mất', () => {
  const g = game('volcano', 1);
  g.players[0].y = 20; // bay sát trần để không bị cầu lửa trúng ngay
  let warned = false, flying = false;
  for (let t = 0; t < 400; t++) {
    g.players[0].y = 20; g.players[0].vy = 0;
    g.update(idle);
    if (g.fireballs.some(f => f.warn > 0)) warned = true;
    if (g.fireballs.some(f => f.warn === 0 && f.y < H - DF.Flappy.GROUND_H - 50)) flying = true;
  }
  assert.ok(warned && flying);
});

test('cầu lửa trúng người thì bị loại', () => {
  const g = game('volcano', 1);
  const p = g.players[0];
  g.fireballs.push({ x: p.x + p.w / 2, y: p.y + p.h / 2 + 30, vy: -7, warn: 0, r: 16 });
  for (let i = 0; i < 8 && p.alive; i++) g.update(idle);
  assert.equal(p.alive, false);
});

test('màn Gương: chỉ lật hình, update() giống hệt màn không lật', () => {
  const lvl = DF.levelById('mirror');
  const plain = Object.assign({}, lvl, { mechanics: Object.assign({}, lvl.mechanics, { mirror: false }) });
  const run = l => {
    const g = new DF.Flappy(l, [{ slot: 0, bot: true }], { rng: DF.util.seeded(11) });
    for (let t = 0; t < 1500 && !g.over; t++) g.update(idle);
    return [g.tick, g.players[0].score, g.players[0].y, g.pipes.map(p => p.x + ':' + p.gapY).join()];
  };
  assert.deepEqual(run(lvl), run(plain));
});

test('màn Boss: cứ vài ống có một ống khổng lồ rộng hơn, ống sau không bị dồn sát', () => {
  const g = game('boss', 1);
  const B = g.level.mechanics.boss;
  for (let i = 0; i < B.every; i++) { g.spawnPipe(); g.pipes[g.pipes.length - 1].x += i; }
  const [normal, boss] = g.pipes.slice(-2);
  assert.ok(!normal.boss && boss.boss);
  assert.equal(boss.w, B.w);
  assert.equal(boss.gapH, normal.gapH + B.extraGap);
  assert.ok(g.nextSpawnX >= W + 60 + B.w - g.level.pipeW, 'khoảng cách tới ống kế tiếp được cộng thêm');
});

test('ống khổng lồ: khe chạy trốn người chơi khi còn xa, tới gần thì trượt chậm một chiều, chạm biên quay lại', () => {
  const g = game('boss', 1);
  const B = g.level.mechanics.boss;
  const p = g.players[0];
  const pipe = { x: 400, w: B.w, gapY: 200, gapH: 200, baseY: 200, passed: new Set(), phase: 0, moving: false, boss: true, slide: B.slide };
  g.pipes.push(pipe);
  p.y = 400; p.vy = 0; // người chơi ở dưới tâm khe (300) → khe chạy lên
  g.update(idle);
  assert.ok(pipe.gapY < 200, 'khe phải chạy lên, xa người chơi');
  pipe.x = B.lockX - 1; const locked = pipe.gapY;
  p.y = 400; p.vy = 0;
  g.update(idle);
  assert.equal(pipe.gapY, locked + B.slide, 'tới gần thì chỉ trượt chậm, không theo người chơi');
  pipe.gapY = H - DF.Flappy.GROUND_H - 40 - pipe.gapH;
  g.update(idle);
  assert.ok(pipe.slide < 0, 'chạm biên dưới thì đổi chiều');
});

test('bot 2 người chạy ổn trên các màn có cơ chế riêng mới', () => {
  ['ice', 'volcano', 'mirror', 'boss', 'thanhcity'].forEach(id => {
    const g = new DF.Flappy(DF.levelById(id), [{ slot: 0, bot: true }, { slot: 1, bot: true }], { rng: DF.util.seeded(9) });
    for (let t = 0; t < 4000 && !g.over; t++) g.update(idle);
    assert.ok(g.tick > 100, id);
  });
});

test('nhũ băng mảnh: lúc người chơi chui tới thì đang ở trong khe, phần trên đã trống; nhũ to không rơi trước mặt', () => {
  const mk = thick => ({ x: 300, w: 62, gapY: 200, gapH: 180, baseY: 200, passed: new Set(), phase: 0, moving: false, icicle: { state: 'hang', y: 200, len: thick ? 46 : 36, vy: 0, thick } });
  [false, true].forEach(thick => {
    const g = game('ice', 1), p = g.players[0], pipe = mk(thick);
    g.nextSpawnX = 9999; g.pipes.push(pipe);
    const hold = () => { p.y = 225; p.vy = 0; p.inv = 5; g.update(idle); };
    while (pipe.x + pipe.w / 2 - (p.x + p.w / 2) > 19) hold();
    if (thick) {
      assert.equal(pipe.icicle.state, 'hang');
      while (pipe.x + pipe.w / 2 > p.x - 30) hold();
      assert.notEqual(pipe.icicle.state, 'hang', 'mọi người qua rồi mới rơi');
    } else {
      assert.equal(pipe.icicle.state, 'fall');
      assert.ok(pipe.icicle.y > 280 && pipe.icicle.y < 380, 'đang ở nửa dưới khe: ' + pipe.icicle.y);
    }
  });
});

test('cầu lửa: phun giữa hai ống và lên tới đỉnh đúng lúc người chơi bay tới', () => {
  for (let s = 1; s <= 10; s++) {
    const g = game('volcano', 1, s), p = g.players[0];
    let f = null, best = 999;
    for (let t = 0; t < 900; t++) {
      p.y = 280; p.vy = 0; p.inv = 5; g.update(idle);
      f = f || g.fireballs[0];
      if (f && f.warn === 0 && Math.abs(f.x - (p.x + p.w / 2)) <= g.speed) best = Math.min(best, Math.abs(f.y - f.top));
      if (f && best < 999) break;
    }
    assert.ok(f, 'phải có cầu lửa, seed ' + s);
    assert.ok(best < 12, `lệch đỉnh ${best}px, seed ${s}`);
  }
});

test('Hỗn loạn: báo trước một ống rồi mới đảo trọng lực', () => {
  const g = game('chaos', 1), p = g.players[0], every = g.level.mechanics.flipEvery;
  g.nextSpawnX = 9999; p.score = every - 2; g.maxScore = every - 2;
  g.pipes.push({ x: p.x - 70, w: 62, gapY: 200, gapH: 185, baseY: 200, passed: new Set(), phase: 0, moving: false });
  p.y = 270; p.vy = 0; g.update(idle);
  assert.equal(p.score, every - 1);
  assert.ok(g.popups.some(x => x.text === '⚠ SẮP ĐẢO!'));
  assert.equal(g.gravityDir, 1);
});

test('Hỗn loạn: qua ống đảo thì đếm ngược flipDelay tick rồi mới đảo; ống sau lùi thêm quãng bay lúc đếm', () => {
  const events = [];
  const g = new DF.Flappy(DF.levelById('chaos'), [{ slot: 0, name: 'P0' }], { rng: DF.util.seeded(2), onEvent: name => events.push(name) });
  g.started = true;
  const { flipEvery: every, flipDelay: delay } = g.level.mechanics, p = g.players[0];
  assert.ok(delay > 0);
  g.nextSpawnX = 9999;   // không có ống trong lúc thử
  g.maxScore = every; p.score = every;
  g.popups.push({ text: '⚠ SẮP ĐẢO!', x: 0, y: 120, life: 70 });
  const rects = [], drawn = [];
  const ctx = new Proxy({ fillText: s => drawn.push(s), fillRect: (...a) => rects.push(a), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) },
    { get: (o, k) => (k in o ? o[k] : () => {}) });
  const dirs = [];
  for (let t = 0; t <= delay; t++) {
    p.y = 280; p.vy = 0; g.update(idle); dirs.push(g.gravityDir);
    if (t === 9) { g.draw(ctx, 0); assert.equal(g.flipIn, delay - 10); }
  }
  assert.deepEqual(events.filter(e => e === 'flipSoon' || e === 'flip'), ['flipSoon', 'flip']);
  assert.ok(dirs.slice(0, delay).every(d => d === 1), 'chưa đảo trong lúc đếm');
  assert.equal(dirs[delay], -1, 'đảo đúng sau flipDelay tick');
  assert.equal(g.flipIn, null);
  assert.ok(drawn.includes('⬆ ĐẢO NGƯỢC'), 'lúc đếm hiện chữ chiều sắp đổi');
  assert.ok(rects.some(r => Math.abs(r[2] - 160 * (delay - 10) / delay) < 1e-9), 'vạch ngắn dần theo số tick còn lại');
  assert.ok(!g.popups.some(x => x.text === '⚠ SẮP ĐẢO!'), 'vạch đếm ngược thay chỗ chữ báo trước');
  assert.ok(g.popups.some(x => x.text === '⬆ ĐẢO NGƯỢC'));

  // Ống ngay sau ống đảo lùi thêm 40px cộng quãng bay trong lúc đếm
  const h = game('chaos', 1);
  h.spawned = every - 1;
  const before = h.nextSpawnX;
  h.spawnPipe();
  assert.ok(Math.abs(h.nextSpawnX - before - (40 + delay * h.speed)) < 1e-9);

  // Màn không đặt flipDelay thì vẫn đảo ngay như trước
  const old = new DF.Flappy(Object.assign({}, DF.levelById('chaos'), { mechanics: { flipEvery: every } }), [{ slot: 0, name: 'P0' }], { rng: DF.util.seeded(3) });
  old.started = true; old.maxScore = every; old.players[0].y = 280;
  old.update(idle);
  assert.equal(old.gravityDir, -1);
});

/** ctx giả ghi lại các lệnh vẽ cần kiểm tra. */
function fakeCtx() {
  const o = { strokes: 0, rects: [], texts: [] };
  o.stroke = () => { o.strokes++; };
  o.fillRect = (...a) => o.rects.push([o.fillStyle, ...a]);
  o.fillText = (s, x, y) => o.texts.push([s, x, y]);
  o.createLinearGradient = o.createRadialGradient = () => ({ addColorStop() {} });
  return new Proxy(o, { get: (t, k) => (k in t ? t[k] : () => {}) });
}

test('Núi lửa: 1-3 mũi tên ở miệng phun báo cầu lửa lên thấp/vừa/cao, chỉ lúc cảnh báo, không cho biết đỉnh chính xác', () => {
  const g = game('volcano', 1), floor = H - DF.Flappy.GROUND_H;
  const lo = 90, hi = floor - 90, third = (hi - lo) / 3;
  assert.equal(g.fireLevel({ top: lo }), 3);
  assert.equal(g.fireLevel({ top: lo + third - 1 }), 3);
  assert.equal(g.fireLevel({ top: lo + third + 1 }), 2);
  assert.equal(g.fireLevel({ top: hi - third - 1 }), 2);
  assert.equal(g.fireLevel({ top: hi }), 1);
  [[lo, 3], [(lo + hi) / 2, 2], [hi, 1]].forEach(([top, n]) => {
    const ctx = fakeCtx();
    g.drawFireball(ctx, { x: 200, y: floor, vy: 0, warn: 1, r: 16, top });
    assert.equal(ctx.strokes, n, `đỉnh ${top}: ${n} mũi tên`);
  });
  const flying = fakeCtx();
  g.drawFireball(flying, { x: 200, y: 300, vy: -5, warn: 0, r: 16, top: lo });
  assert.equal(flying.strokes, 0, 'cầu lửa đã phun thì không còn mũi tên');
});

test('vật phẩm: vạch đếm giờ dưới mặt ngắn dần, sắp hết thì đỏ, hai hiệu ứng là hai vạch xếp chồng', () => {
  const g = game('sunset', 2), [a, b] = g.players;
  const bars = p => { const ctx = fakeCtx(); g.drawPlayer(ctx, p); return ctx.rects.filter(r => r[0] === '#ffd166' || r[0] === '#ef476f'); };
  assert.deepEqual(bars(a), [], 'không có hiệu ứng thì không có vạch');

  g.applyItem(a, 'small');
  const full = a.small;
  a.small = full / 2;
  let r = bars(a);
  assert.equal(r.length, 1);
  assert.equal(r[0][0], '#ffd166');
  assert.ok(Math.abs(r[0][3] - 15) < 1e-9, 'còn nửa thời gian thì vạch dài nửa (30px)');
  a.small = 60;
  assert.equal(bars(a)[0][0], '#ef476f', 'còn dưới 1,5 giây thì đỏ');

  g.applyItem(a, 'feather');
  r = bars(a);
  assert.equal(r.length, 2, 'thu nhỏ + nhẹ tênh: hai vạch');
  assert.ok(r[1][2] > r[0][2], 'vạch thứ hai nằm dưới vạch thứ nhất');

  g.applyItem(a, 'big');   // phình to áp lên đối thủ
  assert.equal(bars(b).length, 1);
  b.alive = false;
  assert.deepEqual(bars(b), [], 'người đã thua thì không vẽ vạch');
});

test('gió: lực tăng dần trong 20 tick, gió lên chỉ 85%, gió xuống đủ lực, hết gió thì giảm dần', () => {
  const g = game('wind', 1), p = g.players[0];
  const { strength: s, duration } = g.level.mechanics.wind;
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const blow = dir => { g.windTimer = 9999; g.windWarn = 1; g.pendingWind = dir * s; };   // gió bắt đầu ở tick kế tiếp
  const tick = () => { p.y = 250; p.vy = 0; g.update(idle); return g.windNow; };           // giữ chim lơ lửng giữa sân

  blow(-1);
  const up = [tick()];
  assert.equal(g.wind, -s, 'mũi tên vẫn báo đúng gió đã báo');
  assert.ok(near(up[0], -s / 20), 'tick đầu chỉ có 1/20 lực');
  assert.ok(near(p.vy, g.level.gravity + up[0]), 'chim chịu lực thật windNow, không phải gió đã báo');
  for (let i = 1; i < duration + 25; i++) up.push(tick());
  assert.ok(up.slice(0, 17).every((v, i) => i === 0 || v < up[i - 1]), 'tăng dần đều');
  assert.ok(near(up[16], -0.85 * s) && up[15] > -0.85 * s, 'đủ lực gió lên sau 17 tick');
  assert.ok(near(Math.min(...up), -0.85 * s), 'gió lên tối đa 85%');
  assert.equal(g.wind, 0);
  assert.equal(up[up.length - 1], 0, 'hết gió thì lực về 0');
  assert.ok(up[duration] < 0 && up[duration] > -0.85 * s, 'lực giảm dần chứ không tắt đột ngột');

  blow(1);
  const down = Array.from({ length: 30 }, tick);
  assert.ok(near(down[19], s) && down[18] < s, 'gió xuống đủ lực sau 20 tick');
  assert.ok(near(Math.max(...down), s), 'gió xuống không bị giảm');
});
