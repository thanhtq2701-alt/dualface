'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDF, fakeInput } = require('./helpers');

const DF = loadDF();
const idle = { pressed: () => 0 };

function players(n, bot = false) {
  return Array.from({ length: n }, (_, i) => ({ slot: i, name: 'P' + (i + 1), color: '#fff', bot }));
}

test('danh sách màn hợp lệ: id duy nhất, order liên tục, theme đủ trường', () => {
  const ids = new Set();
  DF.LEVELS.forEach((l, i) => {
    assert.ok(!ids.has(l.id), 'id trùng: ' + l.id); ids.add(l.id);
    assert.equal(l.order, i + 1);
    assert.ok(l.goal > 0 && l.gapMin > 100 && l.gap >= l.gapMin);
    ['sky', 'pipe', 'pipeDark', 'ground', 'groundTop', 'backdrop'].forEach(k => assert.ok(l.theme[k], `${l.id} thiếu theme.${k}`));
    assert.ok(l.name && l.icon && l.tagline && l.tips);
  });
  assert.equal(DF.nextLevel(DF.LEVELS[DF.LEVELS.length - 1].id), null);
  assert.equal(DF.nextLevel('meadow').id, 'sunset');
});

test('chưa nhấn thì chim lơ lửng, không có ống, không chết', () => {
  const g = new DF.Flappy(DF.LEVELS[0], players(2), { rng: DF.util.seeded(1) });
  for (let i = 0; i < 600; i++) g.update(idle);
  assert.equal(g.started, false);
  assert.equal(g.pipes.length, 0);
  assert.equal(g.aliveCount, 2);
});

test('nhấn một lần thì bắt đầu; không nhấn nữa sẽ rơi xuống đất và kết thúc (1 người)', () => {
  const g = new DF.Flappy(DF.LEVELS[0], players(1), { rng: DF.util.seeded(2) });
  const events = [];
  g.onEvent = n => events.push(n);
  const inp = fakeInput((slot, t) => (t === 0 ? 1 : 0));
  for (let i = 0; i < 400 && !g.over; i++) { g.update(inp); inp.next(); }
  assert.ok(g.started);
  assert.ok(g.over, 'vòng phải kết thúc');
  assert.ok(events.includes('hit') && events.includes('over'));
  assert.equal(g.results()[0].alive, false);
  assert.equal(g.results()[0].reason, 'ground');
  assert.equal(g.results()[0].deathAt, 0);
});

test('cú nhảy đầu tiên không làm người khác rơi: chưa nhấn thì lơ lửng tối đa 2 giây rồi mới rơi', () => {
  const g = new DF.Flappy(DF.LEVELS[0], players(3), { rng: DF.util.seeded(3) });
  // P1 bắt đầu và giữ độ cao; P2 vào trễ 1,5 giây; P3 không nhấn gì
  const press = t => ({ pressed: s => (s === 0 ? (t === 0 || g.players[0].y > 300 ? 1 : 0) : s === 1 ? (t === 90 || (t > 90 && g.players[1].y > 300) ? 1 : 0) : 0) });
  for (let t = 0; t < 90; t++) g.update(press(t));
  assert.equal(g.aliveCount, 3);
  assert.ok(g.players[1].wait > 0 && Math.abs(g.players[1].y - 272) < 8, 'P2 vẫn lơ lửng ở độ cao ban đầu');
  g.update(press(90));
  assert.ok(g.players[1].vy < 0 && g.players[1].wait === 0, 'P2 nhảy được ngay');
  for (let t = 91; t < 119; t++) g.update(press(t));
  assert.ok(g.players[2].alive, 'chưa hết 2 giây');
  for (let t = 119; t < 170; t++) g.update(press(t));
  assert.equal(g.players[2].alive, false);
  assert.equal(g.players[2].deathReason, 'ground');
  assert.equal(g.aliveCount, 2);
});

test('trong 2 giây chờ, không màn nào làm chết chim đang lơ lửng (kể cả cầu lửa)', () => {
  DF.LEVELS.forEach(l => {
    for (let s = 1; s <= 10; s++) {
      const g = new DF.Flappy(l, players(4), { rng: DF.util.seeded(s) });
      for (let t = 0; t < 119; t++) g.update({ pressed: sl => (sl === 0 && t === 0 ? 1 : 0) });
      assert.ok(g.players.slice(1).every(p => p.alive), `${l.id} seed ${s}`);
    }
  });
});

test('bot qua được ít nhất vài ống ở màn 1 (kiểm tra ống & tính điểm hoạt động)', () => {
  const g = new DF.Flappy(DF.LEVELS[0], players(1, true), { rng: DF.util.seeded(3) });
  for (let i = 0; i < 6000 && !g.over; i++) g.update(idle);
  assert.ok(g.players[0].score >= 3, 'bot score=' + g.players[0].score);
});

test('chim trong thân ống thì chết vì ống, giữa khe thì sống, qua hết ống thì được 1 điểm', () => {
  const at = (where, dx = 0) => {
    const g = new DF.Flappy(DF.LEVELS[0], players(1), { rng: DF.util.seeded(1) }), p = g.players[0];
    g.started = true;
    g.spawnPipe();
    const pipe = g.pipes[0];
    pipe.x = p.x + dx;
    p.y = { above: pipe.gapY - 60, middle: pipe.gapY + (pipe.gapH - p.h) / 2, below: pipe.gapY + pipe.gapH + 20 }[where];
    g.update(idle);
    return [p.alive, p.deathReason, p.score];
  };
  assert.deepEqual(at('above'), [false, 'pipe', 0]);
  assert.deepEqual(at('below'), [false, 'pipe', 0]);
  assert.deepEqual(at('middle'), [true, null, 0]);
  assert.deepEqual(at('middle', -200), [true, null, 1]);
});

test('nhiều người: vòng kết thúc khi còn 1 người, người sống xếp hạng 1', () => {
  const g = new DF.Flappy(DF.LEVELS[0], [{ slot: 0, name: 'Bot', bot: true }, { slot: 1, name: 'Ngồi im' }], { rng: DF.util.seeded(4) });
  const inp = fakeInput((slot, t) => (slot === 1 && t === 0 ? 1 : 0)); // người 2 chỉ nhấn 1 lần để bắt đầu rồi rơi
  for (let i = 0; i < 3000 && !g.over; i++) { g.update(inp); inp.next(); }
  assert.ok(g.over);
  const r = g.results();
  assert.equal(r[0].slot, 0);
  assert.equal(r[0].place, 1);
  assert.equal(r[1].place, 2);
  assert.equal(r[1].alive, false);
});

test('2 đội: vòng chưa kết thúc khi mỗi đội còn người, đội còn người sống thắng', () => {
  const ps = [0, 1, 2, 3].map(i => ({ slot: i, name: 'P' + i, team: i < 2 ? 0 : 1 }));
  const g = new DF.Flappy(DF.LEVELS[0], ps, { rng: DF.util.seeded(12) });
  assert.ok(g.teamMode);
  g.started = true;
  g.players[0].score = 4; g.kill(g.players[0], 'pipe');
  g.players[2].score = 1; g.kill(g.players[2], 'pipe');
  g.players.forEach(p => { if (p.alive) { p.y = 250; p.vy = 0; } });
  for (let i = 0; i < 60; i++) { g.update(idle); g.players.forEach(p => { if (p.alive) { p.y = 250; p.vy = 0; } }); }
  assert.equal(g.over, false, 'mỗi đội còn 1 người, vòng tiếp tục');
  g.tick += 10; g.kill(g.players[1], 'pipe');
  for (let i = 0; i < 60 && !g.over; i++) { g.update(idle); g.players[3].y = 250; g.players[3].vy = 0; }
  assert.ok(g.over);
  const t = g.teamResults();
  assert.equal(t[0].team, 1, 'đội B còn P3 nên thắng dù ít ống hơn');
  assert.equal(t[0].place, 1);
  assert.equal(t[1].place, 2);
  assert.deepEqual([...t[1].members], [0, 1]);
  assert.equal(t[1].score, 4);
  assert.equal(g.results().find(r => r.slot === 3).team, 1);
});

test('2 đội cùng chết: đội trụ lâu hơn thắng; không có team thì không phải chế độ đội', () => {
  const ps = [0, 1, 2, 3].map(i => ({ slot: i, name: 'P' + i, team: i < 2 ? 0 : 1 }));
  const g = new DF.Flappy(DF.LEVELS[0], ps, { rng: DF.util.seeded(13) });
  g.started = true;
  g.tick = 10; g.kill(g.players[0], 'pipe'); g.kill(g.players[2], 'pipe');
  g.tick = 20; g.kill(g.players[3], 'pipe');
  g.tick = 30; g.kill(g.players[1], 'ground');
  assert.equal(g.teamResults()[0].team, 0);
  assert.equal(new DF.Flappy(DF.LEVELS[0], players(4)).teamMode, false);
});

test('mọi màn đều chạy được với bot 2 người trong 4000 tick mà không ném lỗi', () => {
  DF.LEVELS.forEach((l, i) => {
    const g = new DF.Flappy(l, players(2, true), { rng: DF.util.seeded(10 + i) });
    g.started = true;
    for (let t = 0; t < 4000 && !g.over; t++) g.update(idle);
    assert.ok(g.tick > 100, l.id);
    g.results().forEach(result => {
      assert.ok(['pipe', 'ground', 'ceiling', 'icicle', 'fire', 'hazard', 'alive'].includes(result.reason), l.id);
      assert.ok(result.reason === 'alive' ? result.deathAt === null : Number.isInteger(result.deathAt), l.id);
    });
  });
});

test('màn nào cũng qua được: bot đạt mục tiêu ít nhất một lần trong 200 vòng', () => {
  const wins = (l, seed) => {
    const g = new DF.Flappy(l, players(1, true), { rng: DF.util.seeded(seed) }), p = g.players[0];
    g.started = true;
    for (let t = 0; t < 7200 && p.alive && p.score < l.goal; t++) g.update(idle);
    return p.score >= l.goal;
  };
  DF.LEVELS.forEach(l => assert.ok(Array.from({ length: 200 }, (_, i) => i + 1).some(seed => wins(l, seed)), l.id));
});

test('cơ chế riêng: ống di chuyển thay đổi gapY, đảo trọng lực đổi chiều, gió có cảnh báo', () => {
  const city = new DF.Flappy(DF.levelById('city'), players(1, true), { rng: DF.util.seeded(5) });
  city.started = true;
  for (let t = 0; t < 300; t++) city.update(idle);
  const moving = city.pipes.filter(p => p.gapY !== p.baseY);
  assert.ok(moving.length > 0, 'ống phải trượt');

  const chaos = new DF.Flappy(DF.levelById('chaos'), players(1), { rng: DF.util.seeded(6) });
  chaos.started = true;
  chaos.maxScore = 5; // giả lập đã qua 5 ống
  chaos.players[0].y = 300;
  chaos.update(idle);
  assert.equal(chaos.gravityDir, 1, 'đếm ngược trước khi đảo');
  for (let t = 0; t < chaos.level.mechanics.flipDelay; t++) chaos.update(idle);
  assert.equal(chaos.gravityDir, -1);

  const wind = new DF.Flappy(DF.levelById('wind'), players(1, true), { rng: DF.util.seeded(7) });
  wind.started = true;
  let warned = false, blew = false;
  for (let t = 0; t < 1200 && !wind.over; t++) { wind.update(idle); if (wind.windWarn > 0) warned = true; if (wind.wind !== 0) blew = true; }
  assert.ok(warned && blew);
});

test('khe thu hẹp dần nhưng không nhỏ hơn gapMin', () => {
  const l = DF.LEVELS[1];
  const g = new DF.Flappy(l, players(1), { rng: DF.util.seeded(8) });
  g.maxScore = 999;
  g.spawnPipe();
  assert.equal(g.pipes[0].gapH, l.gapMin);
  assert.ok(g.pipes[0].gapY >= DF.Flappy.DEFAULTS.margin);
});

test('hai khe liền nhau lệch tâm không quá maxStep, khe vẫn trải khắp chiều cao', () => {
  const { maxStep, margin } = DF.Flappy.DEFAULTS, floor = DF.Flappy.H - DF.Flappy.GROUND_H;
  const steps = level => {
    const g = new DF.Flappy(level, players(1), { rng: DF.util.seeded(40 + level.order) });
    const mids = [];
    for (let k = 0; k < 300; k++) {
      g.maxScore = k;   // khe hẹp dần như lúc chơi
      g.spawnPipe();
      const p = g.pipes[g.pipes.length - 1];
      assert.ok(p.baseY >= margin && p.baseY + p.gapH <= floor - margin, `${level.id}: khe nằm trong lề`);
      mids.push(p.baseY + p.gapH / 2);
    }
    return { mids, diffs: mids.slice(1).map((m, i) => Math.abs(m - mids[i])) };
  };
  DF.LEVELS.forEach(l => {
    const { mids, diffs } = steps(l);
    assert.ok(Math.max(...diffs) <= maxStep + 1e-9, `${l.id}: lệch ${Math.max(...diffs)}`);
    assert.ok(Math.max(...mids) - Math.min(...mids) > 150, `${l.id}: khe không bị dồn vào giữa`);
    assert.ok(diffs.some(d => d > maxStep * 0.8), `${l.id}: vẫn có khe lệch nhiều`);
  });
  const custom = steps(Object.assign({}, DF.LEVELS[0], { id: 'custom', maxStep: 40 }));
  assert.ok(Math.max(...custom.diffs) <= 40 + 1e-9, 'màn tự đặt maxStep');
});
