/* DualFace - engine Flappy dùng chung cho mọi màn.
 * Mỗi màn (level) là một bộ cấu hình + cờ cơ chế; engine này xử lý vật lý, ống, va chạm,
 * hiệu ứng và vẽ. Phần update() không đụng DOM/canvas nên có thể chạy trong Node để test.
 */
(function (root) {
  'use strict';
  const DF = root.DF || (root.DF = {});
  const P = () => DF.physics;
  const U = () => DF.util;
  // Chỉ dùng trong draw(): update() ghi câu tiếng Việt, lúc vẽ mới dịch. Test nạp engine không cần i18n.
  const tr = s => (DF.i18n ? DF.i18n.t(s) : s);

  const W = 400, H = 600, GROUND_H = 56;
  const BIRD = 40;        // đường kính mặt
  const HIT_PAD = 7;      // hitbox nhỏ hơn hình vẽ cho dễ chịu
  const ICE_LEAD = 28;    // nhũ băng mảnh rơi trước khi người chơi tới bấy nhiêu tick
  const FIRE_G = 0.2;     // trọng lực của cầu lửa
  const FIRE_MARGIN = 90; // đỉnh cầu lửa cách trần và đất ít nhất bấy nhiêu px
  const ITEM_TICKS = { feather: 360, small: 420, big: 300 };   // thời gian hiệu lực của vật phẩm (tick)
  const ITEM_WARN = 90;   // vạch đếm giờ vật phẩm chuyển đỏ khi còn bấy nhiêu tick (1,5 giây)
  const WIND_RAMP = 20;   // lực gió tăng/giảm dần trong bấy nhiêu tick, không ập tới đúng lúc vừa nhảy
  const WIND_UP = 0.85;   // gió lên chỉ mạnh bằng chừng này so với gió xuống (gió lên dễ làm chim bay vọt)
  const JOIN_TICKS = 120; // sau cú nhảy đầu tiên, người chưa nhấn còn lơ lửng tối đa 2 giây (chưa có ống nào tới)

  const DEFAULTS = {
    gravity: 0.32, jump: -6.2, maxVy: 9,
    speed: 2.4, speedRamp: 0.03, maxSpeed: 4.2,
    gap: 170, gapMin: 130, gapShrink: 2,   // gap giảm `gapShrink` px mỗi ống, tới gapMin
    spawnDist: 230,                        // khoảng cách giữa các ống (px)
    pipeW: 62, margin: 70,                 // margin: khoảng cách tối thiểu từ mép tới khe
    maxStep: 200,                          // tâm hai khe liền nhau lệch tối đa bấy nhiêu px (lệch hơn thì gần như không qua được)
    goal: 10,                              // số ống để "qua màn"
    mechanics: {}
  };

  class Flappy {
    /**
     * level: cấu hình màn (xem web/js/levels.js)
     * players: [{slot, name, color, img, emoji, bot}]
     * opts: { rng, onEvent(name, data) }
     */
    constructor(level, players, opts = {}) {
      this.level = Object.assign({}, DEFAULTS, level, {
        mechanics: Object.assign({}, level.mechanics || {})
      });
      this.rng = opts.rng || Math.random;
      this.onEvent = opts.onEvent || (() => {});
      this.W = W; this.H = H;
      this.players = players.map((p, i) => ({
        slot: p.slot != null ? p.slot : i, name: p.name || ('P' + (i + 1)),
        color: p.color || '#3b82f6', img: p.img || null, emoji: p.emoji || '🙂', bot: !!p.bot,
        team: p.team == null ? null : p.team,   // chế độ 2 đội: 0 | 1
        x: 70 + i * 34, y: H / 2, vy: 0, w: BIRD, h: BIRD, score: 0, alive: true,
        eliminatedAt: -1, tilt: 0, flap: 0,
        size: 1, shield: false, inv: 0, feather: 0, big: 0, small: 0,
        wait: 0   // số tick còn lơ lửng chờ cú nhảy đầu của chính mình
      }));
      this.reset();
    }

    reset() {
      const L = this.level;
      this.tick = 0;
      this.over = false;
      this.pipes = [];
      this.hazards = [];      // thiên thạch / dơi: {x,y,r,vx,vy}
      this.items = [];        // vật phẩm trong khe: {x,y,kind}
      this.fireballs = [];    // cầu lửa núi lửa: {x,y,vy,warn}
      this.particles = [];
      this.shake = 0;
      this.flash = 0;         // chớp sét (0..1)
      this.gravityDir = 1;    // 1 xuống, -1 lên (màn đảo trọng lực)
      this.flipIn = null;     // số tick đếm ngược còn lại trước khi đảo trọng lực (null = không đếm)
      this.wind = 0;          // gió đang thổi theo báo (px/tick, dương = đẩy xuống)
      this.windTimer = 0; this.windWarn = 0;
      this.windNow = 0;       // lực gió thật đang đẩy chim: tiến dần tới `wind` (gió đã báo, dùng để vẽ)
      this.nextSpawnX = W + 60;
      this.spawned = 0;       // số ống đã sinh (màn Boss: cứ `boss.every` ống có một ống khổng lồ)
      this.lastGapMid = null; // tâm khe của ống vừa sinh (lúc sinh), để giới hạn độ lệch với ống kế tiếp
      this.distance = 0;      // quãng đường đã trôi
      this.started = false;   // chưa ai nhấn thì chim lơ lửng
      this.cleared = false;
      this.maxScore = 0;
      this.popups = [];
      this.players.forEach((p, i) => {
        p.y = H / 2 - 40 + i * 12; p.vy = 0; p.score = 0; p.alive = true; p.eliminatedAt = -1; p.tilt = 0;
        p.deathReason = null; p.deathAt = null;
        p.size = 1; p.shield = false; p.inv = 0; p.feather = 0; p.big = 0; p.small = 0;
      });
    }

    get speed() {
      return P().ramp(this.level.speed, this.level.speedRamp, this.maxScore, this.level.maxSpeed);
    }
    get aliveCount() { return this.players.filter(p => p.alive).length; }
    /** Chơi theo đội khi mọi người có `team` và có ít nhất 2 đội. */
    get teamMode() { return this.players.every(p => p.team != null) && new Set(this.players.map(p => p.team)).size >= 2; }

    rand(lo, hi) { return lo + this.rng() * (hi - lo); }
    hover(p, i) { p.y = H / 2 - 40 + i * 12 + Math.sin(this.tick / 12 + i) * 4; }

    spawnPipe() {
      const L = this.level, M = L.mechanics;
      this.spawned++;
      const boss = !!M.boss && this.spawned % M.boss.every === 0;
      const gap = Math.max(L.gapMin, L.gap - L.gapShrink * this.maxScore) + (boss ? M.boss.extraGap : 0);
      const top = L.margin, bottom = Math.max(top, H - GROUND_H - L.margin - gap);
      // Khe mới vẫn ngẫu nhiên đều, nhưng tâm chỉ lệch tối đa maxStep so với khe trước
      const prev = this.lastGapMid;
      const lo = prev == null ? top : U().clamp(prev - L.maxStep - gap / 2, top, bottom);
      const hi = prev == null ? bottom : U().clamp(prev + L.maxStep - gap / 2, top, bottom);
      const gapY = this.rand(lo, hi);
      this.lastGapMid = gapY + gap / 2;
      const pipe = {
        x: W + 20, w: boss ? M.boss.w : L.pipeW, gapY, gapH: gap, baseY: gapY,
        passed: new Set(), phase: this.rand(0, Math.PI * 2),
        moving: !!M.movingPipes && !boss, hidden: false, boss
      };
      if (boss) pipe.slide = (this.rng() < 0.5 ? -1 : 1) * M.boss.slide;
      // Ống sau ống đảo lùi thêm: chỗ để quen chiều mới, cộng quãng bay trong lúc đếm ngược (thời gian sau khi đảo giữ như cũ)
      if (M.flipEvery && this.spawned % M.flipEvery === 0) this.nextSpawnX += 40 + (M.flipDelay || 0) * this.speed;
      if (boss) this.nextSpawnX += pipe.w - L.pipeW;   // giữ khoảng trống tới ống kế tiếp như bình thường
      if (boss) { this.popups.push({ text: '⚠ ỐNG KHỔNG LỒ!', x: W / 2, y: 140, life: 80 }); this.onEvent('boss', pipe); }
      if (M.icicles && this.rng() < M.icicles.chance) {
        const thick = this.rng() < 0.5;   // to: không rơi, phải bay thấp để chui · mảnh: rơi trước, phải bay cao
        pipe.icicle = { state: 'hang', y: gapY, len: thick ? 46 : 36, vy: 0, thick };
      }
      this.pipes.push(pipe);
      if (L.items && this.rng() < L.items.chance) {
        const kinds = L.items.kinds || ['shield', 'feather', 'small', 'big'];
        this.items.push({
          x: pipe.x + pipe.w + L.spawnDist / 2, y: this.rand(100, H - GROUND_H - 100),
          kind: kinds[Math.floor(this.rng() * kinds.length)], r: 15, bob: this.rand(0, 6)
        });
      }
      if (M.fireballs && this.rng() < M.fireballs.chance) {
        // Miệng phun nằm giữa ống này và ống kế; đỉnh bay quanh độ cao khe vừa chui ra
        const top = U().clamp(gapY + gap / 2 + this.rand(-90, 90), FIRE_MARGIN, H - GROUND_H - FIRE_MARGIN);
        this.fireballs.push({ x: pipe.x + pipe.w + (L.spawnDist - pipe.w) / 2, y: H - GROUND_H, vy: 0, warn: 1, r: 16, top });
      }
      if (M.hazards) {
        // thiên thạch / dơi bay ngang qua khe với xác suất
        if (this.rng() < M.hazards.chance) {
          this.hazards.push({
            x: W + 120 + this.rand(0, 80), y: this.rand(80, H - GROUND_H - 80), r: 13,
            vx: -(this.speed + this.rand(0.5, 1.5)), vy: this.rand(-0.6, 0.6), kind: M.hazards.kind || 'rock'
          });
        }
      }
    }

    jump(p) {
      if (!p.alive) return;
      p.vy = this.level.jump * this.gravityDir * (p.feather > 0 ? 0.78 : 1);
      p.flap = 6;
      this.onEvent('jump', p);
    }

    kill(p, reason) {
      if (!p.alive || p.inv > 0 || p.wait > 0) return;   // đang lơ lửng chờ vào thì chưa tính va chạm
      if (p.shield) {
        p.shield = false; p.inv = 45;
        this.burst(p.x + p.w / 2, p.y + p.h / 2, '#7df9ff');
        this.popups.push({ text: '🛡️ ĐỠ ĐƯỢC!', x: p.x + p.w / 2, y: p.y - 20, life: 50 });
        this.onEvent('shield', p);
        return;
      }
      p.alive = false;
      p.eliminatedAt = this.tick;
      p.deathReason = reason; p.deathAt = p.score;
      this.shake = 10;
      this.burst(p.x + p.w / 2, p.y + p.h / 2, p.color);
      this.onEvent('hit', p, reason);
    }

    burst(x, y, color) {
      for (let i = 0; i < 16; i++) {
        this.particles.push({ x, y, vx: this.rand(-4, 4), vy: this.rand(-5, 2), life: 40 + this.rand(0, 20), color });
      }
    }

    /** Hộp va chạm theo kích thước hiện tại (vật phẩm thu nhỏ/phóng to). */
    hitbox(p) {
      const r = (p.w / 2) * p.size - HIT_PAD;
      const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      return { x: cx - r, y: cy - r, w: r * 2, h: r * 2 };
    }
    circleOf(p, pad = HIT_PAD) { return { cx: p.x + p.w / 2, cy: p.y + p.h / 2, r: (p.w / 2) * p.size - pad }; }
    applyItem(p, kind) {
      if (kind === 'shield') p.shield = true;
      else if (kind === 'feather') p.feather = ITEM_TICKS.feather;
      else if (kind === 'small') { p.small = ITEM_TICKS.small; p.big = 0; }
      else if (kind === 'big') this.players.forEach(o => { if (o !== p && o.alive) { o.big = ITEM_TICKS.big; o.small = 0; } });
      const names = { shield: '🛡️ KHIÊN', feather: '🪶 NHẸ TÊNH', small: '🍄 THU NHỎ', big: '🎈 ĐỐI THỦ PHÌNH TO' };
      this.popups.push({ text: names[kind], x: p.x + p.w / 2, y: p.y - 24, life: 60 });
      this.onEvent('item', p, kind);
    }

    /** Bot đơn giản: nhảy khi thấp hơn tâm khe sắp tới (dùng cho demo & test). */
    botThink(p) {
      const next = this.pipes.find(pp => pp.x + pp.w > p.x - 4);
      let targetY = H / 2;
      if (next) targetY = next.gapY + next.gapH / 2;
      const ic = next && next.icicle;
      if (ic && ic.state !== 'gone') targetY = ic.thick ? next.gapY + next.gapH - 52 : next.gapY + 80;
      const f = this.fireballs.find(b => b.x > p.x && b.x - p.x < 150 && (!next || b.x < next.x));
      if (f && f.top != null) {
        const over = f.top - 50, under = f.top + 110;   // bay trên hoặc dưới đỉnh cầu lửa, chọn phía gần khe kế tiếp hơn
        if (targetY > over && targetY < under) targetY = over > 90 && (under > H - GROUND_H - 60 || targetY - over < under - targetY) ? over : under;
      }
      const cy = p.y + p.h / 2;
      if (this.gravityDir === 1) { if (cy > targetY + 6 && p.vy > -1) return true; }
      else { if (cy < targetY - 6 && p.vy < 1) return true; }
      return false;
    }

    /**
     * Một bước mô phỏng 60Hz. input: { pressed(slot) -> số lần nhấn }
     */
    update(input) {
      if (this.over) return;
      const L = this.level, M = L.mechanics;
      this.tick++;

      // Bot thì tự bắt đầu ngay (dùng cho demo/test)
      if (!this.started && this.players.some(p => p.bot)) this.started = true;
      // Đọc nhấn
      this.players.forEach(p => {
        if (!p.alive) return;
        const n = p.bot ? (this.botThink(p) ? 1 : 0) : input.pressed(p.slot);
        if (n > 0) {
          // Người nhảy trước chỉ làm ống chạy, không làm người khác rơi theo
          if (!this.started) this.players.forEach(o => { o.wait = JOIN_TICKS; });
          this.started = true; p.wait = 0;
          this.jump(p);
        }
      });

      if (!this.started) {
        // Lơ lửng chờ bắt đầu
        this.players.forEach((p, i) => this.hover(p, i));
        return;
      }

      const spd = this.speed;
      this.distance += spd;

      // Gió lốc: báo trước rồi thổi
      if (M.wind) {
        if (this.windTimer <= 0) {
          this.windTimer = M.wind.period + Math.floor(this.rand(0, 90));
          this.windWarn = 50;
          this.pendingWind = (this.rng() < 0.5 ? -1 : 1) * M.wind.strength;
        }
        this.windTimer--;
        if (this.windWarn > 0) { this.windWarn--; if (this.windWarn === 0) { this.wind = this.pendingWind; this.windLeft = M.wind.duration; this.onEvent('wind', this.wind); } }
        if (this.windLeft > 0) { this.windLeft--; if (this.windLeft === 0) this.wind = 0; }
        // Lực thật tiến dần tới gió đang thổi trong WIND_RAMP tick; gió lên yếu hơn gió xuống
        const target = this.wind < 0 ? this.wind * WIND_UP : this.wind, step = M.wind.strength / WIND_RAMP;
        this.windNow = Math.abs(target - this.windNow) <= step ? target : this.windNow + Math.sign(target - this.windNow) * step;
      }
      // Sét: chớp sáng che ống
      if (M.lightning) {
        if (this.flash > 0) this.flash = Math.max(0, this.flash - 0.04);
        else if (this.rng() < M.lightning.chance) { this.flash = 1; this.onEvent('lightning'); }
      }
      // Đảo trọng lực theo số ống: đếm ngược flipDelay tick (có vạch và tiếng) rồi mới đảo, để kịp đổi tay
      if (M.flipEvery) {
        const dir = (Math.floor(this.maxScore / M.flipEvery) % 2 === 0) ? 1 : -1;
        if (dir === this.gravityDir) this.flipIn = null;
        else {
          if (this.flipIn == null) {
            this.flipIn = M.flipDelay || 0;
            if (this.flipIn > 0) {
              this.popups = this.popups.filter(x => x.text !== '⚠ SẮP ĐẢO!');   // vạch đếm ngược thay chỗ chữ báo trước
              this.onEvent('flipSoon', dir);
            }
          }
          if (this.flipIn > 0) this.flipIn--;
          else { this.flipIn = null; this.gravityDir = dir; this.onEvent('flip', dir); this.popups.push({ text: dir === 1 ? '⬇ TRỌNG LỰC' : '⬆ ĐẢO NGƯỢC', x: W / 2, y: 120, life: 70 }); }
        }
      }

      // Vật lý người chơi
      const groundY = H - GROUND_H;
      this.players.forEach((p, i) => {
        if (p.wait > 0) { p.wait--; this.hover(p, i); return; }
        if (!p.alive) {
          // rơi xuống khi chết
          p.vy = Math.min(p.vy + 0.5, 12); p.y += p.vy; p.tilt = Math.min(Math.PI / 2, p.tilt + 0.08);
          return;
        }
        // hiệu ứng vật phẩm
        if (p.inv > 0) p.inv--;
        if (p.feather > 0) p.feather--;
        if (p.small > 0) p.small--;
        if (p.big > 0) p.big--;
        p.size = p.small > 0 ? 0.65 : p.big > 0 ? 1.4 : 1;
        const g = L.gravity * (p.feather > 0 ? 0.55 : 1);
        p.vy = U().clamp(p.vy + g * this.gravityDir + this.windNow, -L.maxVy, L.maxVy);
        p.y += p.vy;
        p.tilt = U().clamp(p.vy * 0.09 * this.gravityDir, -0.5, Math.PI / 3);
        if (p.flap > 0) p.flap--;
        const halfExtra = (p.size - 1) * p.w / 2;
        if (p.y + p.h + halfExtra >= groundY) { p.y = groundY - p.h - halfExtra; this.kill(p, 'ground'); }
        else if (p.y <= 0) { p.y = 0; if (M.ceilingKills !== false) this.kill(p, 'ceiling'); else p.vy = Math.max(p.vy, 0); }
      });

      // Sinh ống theo quãng đường
      this.nextSpawnX -= spd;
      if (this.nextSpawnX <= 0) { this.spawnPipe(); this.nextSpawnX += L.spawnDist; }

      // Cập nhật ống
      for (let i = this.pipes.length - 1; i >= 0; i--) {
        const pipe = this.pipes[i];
        pipe.x -= spd;
        if (pipe.moving) {
          const amp = M.movingPipes.amp, freq = M.movingPipes.freq;
          pipe.gapY = U().clamp(pipe.baseY + Math.sin(this.tick * freq + pipe.phase) * amp, 30, H - GROUND_H - 30 - pipe.gapH);
        }
        // Ống khổng lồ: khe chạy trốn người chơi khi còn ở xa; tới gần (x < lockX) thì trượt chậm một chiều, chạm biên thì quay lại
        if (pipe.boss && pipe.x > M.boss.lockX) {
          const alive = this.players.filter(p => p.alive);
          if (alive.length) {
            const avgY = alive.reduce((a, p) => a + p.y + p.h / 2, 0) / alive.length;
            const dir = pipe.gapY + pipe.gapH / 2 >= avgY ? 1 : -1;
            pipe.gapY = U().clamp(pipe.gapY + dir * M.boss.drift, 40, H - GROUND_H - 40 - pipe.gapH);
          }
        } else if (pipe.boss && pipe.slide) {
          const lo = 40, hi = H - GROUND_H - 40 - pipe.gapH;
          if (pipe.gapY + pipe.slide < lo || pipe.gapY + pipe.slide > hi) pipe.slide = -pipe.slide;
          pipe.gapY += pipe.slide;
        }
        this.players.forEach(p => {
          if (!p.alive) return;
          const box = this.hitbox(p);
          if (P().hitsPipe(box, pipe)) this.kill(p, 'pipe');
          else if (!pipe.passed.has(p.slot) && P().passedPipe(box, pipe)) {
            pipe.passed.add(p.slot);
            p.score++;
            if (M.flipEvery && p.score > this.maxScore && p.score % M.flipEvery === M.flipEvery - 1) this.popups.push({ text: '⚠ SẮP ĐẢO!', x: W / 2, y: 120, life: 70 });
            this.maxScore = Math.max(this.maxScore, p.score);
            this.onEvent('score', p);
            if (!this.cleared && p.score >= L.goal) { this.cleared = true; this.onEvent('clear', p); this.popups.push({ text: '✔ QUA MÀN!', x: W / 2, y: 160, life: 90 }); }
          }
        });
        if (pipe.x + pipe.w < -10) this.pipes.splice(i, 1);
      }

      // Nhũ băng mảnh rơi ICE_LEAD tick trước khi người bay đầu tới nơi: lúc chui qua nó đang ở nửa dưới khe.
      // Nhũ băng to chỉ rơi khi mọi người đã qua.
      this.pipes.forEach(pipe => {
        const ic = pipe.icicle; if (!ic) return;
        const icx = pipe.x + pipe.w / 2;
        if (ic.state === 'hang') {
          ic.y = pipe.gapY;
          const xs = this.players.filter(p => p.alive).map(p => p.x + p.w / 2);
          const go = ic.thick ? xs.every(x => x > icx + 40) : xs.some(x => icx - 19 - x < spd * ICE_LEAD);
          if (xs.length && go) { ic.state = 'fall'; this.onEvent('icicle', pipe); }
        } else if (ic.state === 'fall') {
          ic.vy += 0.35; ic.y += ic.vy;
          if (ic.y > H - GROUND_H) ic.state = 'gone';
        }
        if (ic.state !== 'gone') {
          const rect = { x: icx - 6, y: ic.y, w: 12, h: ic.len };
          this.players.forEach(p => { if (p.alive && P().circleRect(this.circleOf(p), rect)) this.kill(p, 'icicle'); });
        }
      });

      // Cầu lửa từ miệng phun trên mặt đất: phun đúng lúc để lên tới đỉnh khi người bay đầu tới nơi, rồi rơi xuống
      if (M.fireballs) {
        const lead = Math.max(...this.players.filter(p => p.alive).map(p => p.x + p.w / 2), 0);
        for (let i = this.fireballs.length - 1; i >= 0; i--) {
          const f = this.fireballs[i];
          f.x -= spd;
          if (f.warn > 0) {
            const v = Math.sqrt(2 * FIRE_G * (H - GROUND_H - f.top));
            if (lead && (f.x - lead) / spd <= v / FIRE_G) { f.warn = 0; f.vy = -v; this.onEvent('fire'); }
            if (f.x < -30) this.fireballs.splice(i, 1);
            continue;
          }
          f.y += f.vy; f.vy += FIRE_G;
          this.players.forEach(p => { if (p.alive && P().circleCircle({ cx: f.x, cy: f.y, r: f.r }, this.circleOf(p))) this.kill(p, 'fire'); });
          if (f.y > H - GROUND_H + 20 || f.x < -30) this.fireballs.splice(i, 1);
        }
      }

      // Vật phẩm
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        it.x -= spd;
        const iy = it.y + Math.sin(this.tick / 15 + it.bob) * 5;
        let taken = false;
        this.players.forEach(p => {
          if (taken || !p.alive) return;
          if (P().circleCircle({ cx: it.x, cy: iy, r: it.r }, this.circleOf(p, 0))) { taken = true; this.applyItem(p, it.kind); }
        });
        if (taken || it.x < -30) this.items.splice(i, 1);
      }

      // Hazards
      for (let i = this.hazards.length - 1; i >= 0; i--) {
        const hz = this.hazards[i];
        hz.x += hz.vx; hz.y += hz.vy;
        if (hz.y < 40 || hz.y > H - GROUND_H - 40) hz.vy *= -1;
        this.players.forEach(p => {
          if (!p.alive) return;
          if (P().circleCircle({ cx: hz.x, cy: hz.y, r: hz.r }, this.circleOf(p))) this.kill(p, 'hazard');
        });
        if (hz.x < -30) this.hazards.splice(i, 1);
      }

      // Hiệu ứng
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const q = this.particles[i]; q.x += q.vx; q.y += q.vy; q.vy += 0.25; q.life--;
        if (q.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) { if (--this.popups[i].life <= 0) this.popups.splice(i, 1); }
      if (this.shake > 0) this.shake--;

      // Kết thúc vòng: theo đội -> còn ≤1 đội có người sống; nhiều người -> còn ≤1 sống; một người -> chết
      const alive = this.aliveCount;
      const ended = this.teamMode
        ? new Set(this.players.filter(p => p.alive).map(p => p.team)).size <= 1
        : (this.players.length >= 2 && alive <= 1) || (this.players.length === 1 && alive === 0);
      if (ended) {
        this.overTimer = (this.overTimer || 0) + 1;
        if (this.overTimer > 45) { this.over = true; this.onEvent('over', this.results()); }
      }
    }

    /** Thứ hạng cuối vòng: [{slot, name, score, alive, place}] */
    results() {
      const entries = this.players.map(p => ({ id: p.slot, alive: p.alive, score: p.score, eliminatedAt: p.eliminatedAt }));
      const places = U().placements(entries);
      return this.players.map(p => ({
        slot: p.slot, name: p.name, color: p.color, score: p.score, alive: p.alive, place: places.get(p.slot),
        reason: p.alive ? 'alive' : p.deathReason, deathAt: p.deathAt, team: p.team
      }))
        .sort((a, b) => a.place - b.place);
    }

    /**
     * Thứ hạng đội: [{team, score (tổng ống), alive, members[slot], place}].
     * Đội còn người sống thắng; nếu cùng chết thì đội có người trụ lâu nhất thắng, rồi tới tổng ống.
     */
    teamResults() {
      const teams = [...new Set(this.players.map(p => p.team))].map(team => {
        const ms = this.players.filter(p => p.team === team);
        return {
          team, members: ms.map(p => p.slot), alive: ms.some(p => p.alive),
          score: ms.reduce((a, p) => a + p.score, 0),
          lastOut: ms.some(p => p.alive) ? this.tick + 1 : Math.max(...ms.map(p => p.eliminatedAt))
        };
      });
      const better = (a, b) => (b.lastOut - a.lastOut) || (b.score - a.score);
      teams.sort((a, b) => better(a, b) || a.team - b.team);
      teams.forEach((t, i) => { t.place = i > 0 && better(teams[i - 1], t) === 0 ? teams[i - 1].place : i + 1; });
      return teams.map(({ lastOut, ...t }) => t);
    }

    /* ---------------------------------- VẼ ---------------------------------- */
    draw(ctx, t = 0) {
      const L = this.level, T = L.theme, mirror = !!L.mechanics.mirror;
      ctx.save();
      if (this.shake > 0) ctx.translate(this.rand(-this.shake / 2, this.shake / 2), this.rand(-this.shake / 2, this.shake / 2));
      // Màn Gương: logic vẫn trái → phải, chỉ lật hình để ống tới từ bên trái. Chữ vẽ sau khi lật lại.
      ctx.save();
      if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }

      // Trời
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, T.sky[0]); sky.addColorStop(1, T.sky[1]);
      ctx.fillStyle = sky; ctx.fillRect(-10, -10, W + 20, H + 20);
      this.drawBackdrop(ctx, T.backdrop);

      // Ống
      const visible = this.flash < 0.55;
      if (visible) this.pipes.forEach(p => this.drawPipe(ctx, p, T));

      // Hazards, nhũ băng, cầu lửa, vật phẩm
      this.hazards.forEach(h => this.drawHazard(ctx, h));
      if (visible) this.pipes.forEach(p => { if (p.icicle && p.icicle.state !== 'gone') this.drawIcicle(ctx, p); });
      this.fireballs.forEach(f => this.drawFireball(ctx, f));
      this.items.forEach(it => this.drawItem(ctx, it));

      // Mặt đất
      this.drawGround(ctx, T);

      // Cảnh báo gió
      if (!mirror && (this.windWarn > 0 || this.wind !== 0)) this.drawWind(ctx);

      // Người chơi
      this.players.forEach(p => this.drawPlayer(ctx, p));

      // Hạt
      this.particles.forEach(q => { ctx.globalAlpha = Math.min(1, q.life / 20); ctx.fillStyle = q.color; ctx.fillRect(q.x, q.y, 5, 5); });
      ctx.globalAlpha = 1;

      // Chớp sét
      if (this.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.9})`; ctx.fillRect(-10, -10, W + 20, H + 20); }
      ctx.restore();
      if (mirror && (this.windWarn > 0 || this.wind !== 0)) this.drawWind(ctx);

      if (this.flipIn != null && this.level.mechanics.flipDelay) this.drawFlipCountdown(ctx);

      // Popup chữ
      this.popups.forEach(pp => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, pp.life / 20);
        ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.lineWidth = 5; ctx.strokeStyle = '#1b1b2f'; ctx.fillStyle = '#ffd166';
        const px = mirror ? W - pp.x : pp.x;
        const text = tr(pp.text);
        ctx.strokeText(text, px, pp.y); ctx.fillText(text, px, pp.y);
        ctx.restore();
      });

      // Gợi ý bắt đầu (còn người chưa nhấn thì vẫn hiện)
      if (!this.started || this.players.some(p => p.wait > 0)) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
        ctx.lineWidth = 5; ctx.strokeStyle = '#1b1b2f'; ctx.fillStyle = '#fff';
        const touch = DF.input && DF.input.isTouch();
        const msg = tr(!touch ? 'Nhấn phím nhảy để bắt đầu' : this.players.length > 1 ? 'Chạm cột của mình để bắt đầu' : 'Chạm để bắt đầu');
        ctx.strokeText(msg, W / 2, H * 0.72); ctx.fillText(msg, W / 2, H * 0.72);
        ctx.restore();
      }
      ctx.restore();
    }

    /** Cảnh xa phủ bề ngang `w` (mặc định bằng sân chơi). Rộng hơn thì thêm mây, toà nhà... cho đủ, không kéo giãn. */
    /** Chỉ cảnh nền (trời, cảnh xa, mặt đất) của màn, rộng `w`, cao như sân chơi và tràn thêm trên dưới. Dùng để lấp hai bên khung chơi trên màn hình rộng. */
    drawScenery(ctx, w) {
      const T = this.level.theme;
      ctx.save();
      if (this.level.mechanics.mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, T.sky[0]); sky.addColorStop(1, T.sky[1]);
      ctx.fillStyle = sky; ctx.fillRect(0, -H, w, 3 * H);
      this.drawBackdrop(ctx, T.backdrop, w);
      this.drawGround(ctx, T, w);
      ctx.fillStyle = T.ground; ctx.fillRect(0, H, w, H);
      ctx.restore();
    }

    drawBackdrop(ctx, kind, w = W) {
      const off = this.distance;
      const many = (n, pad) => Math.ceil(n * (w + pad) / (W + pad));
      ctx.save();
      if (kind === 'hills' || kind === 'sunset') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < many(4, 160); i++) {
          const x = ((i * 140 - off * 0.15) % (w + 160) + w + 160) % (w + 160) - 80;
          const y = 70 + (i % 2) * 50;
          this.cloud(ctx, x, y, 1 + (i % 3) * 0.25);
        }
        this.drawBirds(ctx, w, kind === 'sunset' ? 'rgba(60,30,40,0.35)' : 'rgba(40,55,70,0.3)');
        ctx.fillStyle = kind === 'sunset' ? '#b86b4b' : '#5fae5a';
        ctx.beginPath(); ctx.moveTo(0, H - GROUND_H);
        for (let x = 0; x <= w; x += 20) ctx.lineTo(x, H - GROUND_H - 40 - Math.sin((x + off * 0.3) / 60) * 25);
        ctx.lineTo(w, H - GROUND_H); ctx.closePath(); ctx.fill();
        ctx.fillStyle = kind === 'sunset' ? '#8f4a3d' : '#3d8a46';
        ctx.beginPath(); ctx.moveTo(0, H - GROUND_H);
        for (let x = 0; x <= w; x += 20) ctx.lineTo(x, H - GROUND_H - 20 - Math.sin((x + off * 0.6) / 40 + 2) * 15);
        ctx.lineTo(w, H - GROUND_H); ctx.closePath(); ctx.fill();
      } else if (kind === 'city') {
        for (let layer = 0; layer < 2; layer++) {
          const par = 0.2 + layer * 0.25;
          ctx.fillStyle = layer === 0 ? '#1f2545' : '#141830';
          for (let i = 0; i < many(10, 120); i++) {
            const bw = 50 + (i * 37) % 40, bh = 80 + (i * 53) % 160 + layer * 40;
            const x = ((i * 85 - off * par) % (w + 120) + w + 120) % (w + 120) - 60;
            ctx.fillRect(x, H - GROUND_H - bh, bw, bh);
            ctx.fillStyle = 'rgba(255,230,120,0.5)';
            for (let wy = 0; wy < bh - 10; wy += 18) for (let wx = 6; wx < bw - 8; wx += 14) if ((i + wx + wy + Math.floor((this.tick + i * 97 + wx * 13 + wy * 7) / 420)) % 5 < 2) ctx.fillRect(x + wx, H - GROUND_H - bh + 8 + wy, 6, 8);
            if (i % 3 === 0) { ctx.fillStyle = `rgba(255,80,80,${0.25 + 0.25 * Math.sin(this.tick * 0.05 + i)})`; ctx.fillRect(x + bw / 2 - 1, H - GROUND_H - bh - 3, 3, 3); ctx.fillStyle = 'rgba(255,230,120,0.5)'; }
            ctx.fillStyle = layer === 0 ? '#1f2545' : '#141830';
          }
        }
      } else if (kind === 'harbor') {
        this.drawHarbor(ctx, off, w);
      } else if (kind === 'cave') {
        // Ánh sáng đất đá dâng lên rồi dịu xuống rất chậm ở chân trời; vài đốm lấp lánh trên trần (màn có cầu lửa thì bỏ, khỏi nhầm)
        const T = this.level.theme, glow = ctx.createLinearGradient(0, H - GROUND_H - 140, 0, H - GROUND_H);
        glow.addColorStop(0, 'rgba(0,0,0,0)'); glow.addColorStop(1, T.groundTop);
        ctx.globalAlpha = 0.1 + 0.05 * Math.sin(this.tick * 0.012); ctx.fillStyle = glow; ctx.fillRect(0, H - GROUND_H - 140, w, 140); ctx.globalAlpha = 1;
        if (!this.level.mechanics.fireballs) for (let i = 0; i < many(7, 80); i++) {
          const x = ((i * 113 - off * 0.3) % (w + 80) + w + 80) % (w + 80) - 40, y = 18 + (i * 29) % 40;
          ctx.fillStyle = `rgba(170,220,255,${0.12 + 0.12 * Math.sin(this.tick * 0.04 + i * 2.1)})`; ctx.fillRect(x, y, 2, 2);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (let i = 0; i < many(12, 80); i++) {
          const x = ((i * 70 - off * 0.3) % (w + 80) + w + 80) % (w + 80) - 40;
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 18, 0); ctx.lineTo(x + 9, 40 + (i * 29) % 50); ctx.closePath(); ctx.fill();
        }
      } else if (kind === 'stars') {
        ctx.fillStyle = '#fff';
        for (let i = 0; i < many(60, 0); i++) {
          const x = ((i * 97 - off * (0.05 + (i % 3) * 0.05)) % w + w) % w;
          const y = (i * 61) % (H - GROUND_H);
          ctx.globalAlpha = (0.4 + ((i * 13) % 6) / 10) * (0.75 + 0.25 * Math.sin(this.tick * 0.05 + i * 1.7));   // lấp lánh nhẹ
          ctx.fillRect(x, y, 2, 2);
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#dcdcdc'; ctx.beginPath(); ctx.arc(w - 70, 90, 34, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#bdbdbd'; ctx.beginPath(); ctx.arc(w - 80, 80, 8, 0, Math.PI * 2); ctx.arc(w - 58, 100, 6, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'storm') {
        ctx.fillStyle = 'rgba(40,40,60,0.6)';
        for (let i = 0; i < many(5, 200); i++) {
          const x = ((i * 120 - off * 0.4) % (w + 200) + w + 200) % (w + 200) - 100;
          this.cloud(ctx, x, 50 + (i % 2) * 40, 1.6);
        }
        ctx.fillStyle = 'rgba(200,210,230,0.07)';   // sương trôi sát mặt đất
        for (let i = 0; i < many(3, 300); i++) { const x = ((i * 260 - off * 0.25 - this.tick * 0.2) % (w + 300) + w + 300) % (w + 300) - 150; ctx.beginPath(); ctx.ellipse(x, H - GROUND_H - 18, 150, 26, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.strokeStyle = 'rgba(200,200,255,0.25)'; ctx.lineWidth = 1;
        for (let i = 0; i < many(40, 0); i++) {
          const x = ((i * 53 - off * 1.2) % w + w) % w, y = (i * 71 + this.tick * 6) % H;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 12); ctx.stroke();
        }
      }
      ctx.restore();
    }

    /** Thanh's City: mặt trời lặn, dãy công trình (mỗi toà 10 ô cửa), biển và cầu tàu có vòng đu quay. */
    drawHarbor(ctx, off, w = W) {
      const g = H - GROUND_H, sea = g - 46;
      const wrap = (x, span) => ((x % span) + span) % span;
      ctx.fillStyle = 'rgba(255,236,179,0.9)'; ctx.beginPath(); ctx.arc(w - 100, 190, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < Math.ceil(3 * (w + 160) / (W + 160)); i++) this.cloud(ctx, wrap(i * 190 - off * 0.1, w + 160) - 80, 90 + (i % 2) * 55, 1 + (i % 2) * 0.3);
      const nb = Math.ceil((w + 140) / 66);
      for (let i = 0; i < nb; i++) {
        const bw = 44 + (i * 17) % 22, bh = 90 + (i * 47) % 110, x = wrap(i * 66 - off * 0.2, nb * 66) - 70, y = sea - bh;
        ctx.fillStyle = i % 2 ? '#9a86cc' : '#8d79c2';
        ctx.fillRect(x, y, bw, bh);
        if (i % 3 === 0) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + bw / 2, y - 22); ctx.lineTo(x + bw, y); ctx.closePath(); ctx.fill(); }
        else if (i % 3 === 1) ctx.fillRect(x + bw / 2 - 2, y - 20, 4, 20);
        for (let k = 0; k < 10; k++) { ctx.fillStyle = (k * 7 + i + Math.floor((this.tick + i * 131 + k * 53) / 480)) % 4 ? 'rgba(255,236,190,0.5)' : 'rgba(255,255,255,0.14)'; ctx.fillRect(x + bw / 2 - 13 + (k % 2) * 16, y + 10 + (k >> 1) * 15, 9, 9); }
      }
      ctx.fillStyle = '#3f6fa8'; ctx.fillRect(0, sea, w, 46);
      // Thuyền nhỏ trôi trên biển, lắc nhẹ
      for (let i = 0; i < Math.ceil(2 * (w + 200) / (W + 200)); i++) {
        const bx = wrap(i * 300 + 80 - off * 0.3 - this.tick * 0.15, w + 200) - 100, by = sea + 22 + Math.sin(this.tick * 0.05 + i) * 1.5;
        ctx.fillStyle = 'rgba(60,40,60,0.55)'; ctx.beginPath(); ctx.moveTo(bx - 16, by); ctx.lineTo(bx + 16, by); ctx.lineTo(bx + 11, by + 7); ctx.lineTo(bx - 11, by + 7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,245,230,0.6)'; ctx.beginPath(); ctx.moveTo(bx, by - 1); ctx.lineTo(bx, by - 20); ctx.lineTo(bx + 11, by - 3); ctx.closePath(); ctx.fill();
      }
      this.drawBirds(ctx, w, 'rgba(60,40,70,0.3)');
      ctx.strokeStyle = 'rgba(255,220,180,0.55)'; ctx.lineWidth = 2;
      for (let i = 0; i < Math.ceil(12 * (w + 40) / (W + 40)); i++) { const x = wrap(i * 41 - off * 0.45, w + 40) - 20, y = sea + 9 + (i * 13) % 28; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14, y); ctx.stroke(); }
      // Cầu tàu vui chơi trôi ngang, cứ một đoạn lại gặp vòng đu quay
      const px = wrap(470 - off * 0.45, Math.max(640, w + 240)) - 120, cy = g - 108, r = 58;
      ctx.fillStyle = '#4a2f3a'; ctx.fillRect(px - 90, g - 30, 180, 7);
      for (let i = 0; i < 7; i++) ctx.fillRect(px - 84 + i * 27, g - 24, 5, 24);
      ctx.strokeStyle = '#4a2f3a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(px - 30, g - 30); ctx.lineTo(px, cy); ctx.lineTo(px + 30, g - 30); ctx.stroke();
      ctx.strokeStyle = '#fff1d6'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 8; i++) {
        const a = this.tick * 0.006 + i * Math.PI / 4, x = px + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0'][i % 4]; ctx.fillRect(x - 7, y, 14, 11);
      }
    }

    /** Chim xa: nhỏ, mờ, bay chậm ở phần trời cao, chỉ để cảnh có sức sống (màn có dơi không dùng). */
    drawBirds(ctx, w, color) {
      ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 1.5;
      for (let i = 0; i < Math.ceil(3 * (w + 120) / (W + 120)); i++) {
        const x = (((i * 170 - this.distance * 0.08 - this.tick * (0.12 + (i % 3) * 0.03)) % (w + 120)) + w + 120) % (w + 120) - 60;
        const y = 40 + (i * 37) % 70 + Math.sin(this.tick * 0.02 + i) * 6, flap = 2.5 + 2 * Math.sin(this.tick * 0.15 + i * 2);
        ctx.beginPath(); ctx.moveTo(x - 5, y - flap); ctx.lineTo(x, y); ctx.lineTo(x + 5, y - flap); ctx.stroke();
      }
      ctx.restore();
    }

    cloud(ctx, x, y, s) {
      ctx.beginPath();
      ctx.arc(x, y, 16 * s, 0, Math.PI * 2); ctx.arc(x + 18 * s, y - 8 * s, 20 * s, 0, Math.PI * 2);
      ctx.arc(x + 40 * s, y, 16 * s, 0, Math.PI * 2); ctx.fill();
    }

    drawPipe(ctx, p, T) {
      const groundY = H - GROUND_H;
      const topH = p.gapY, botY = p.gapY + p.gapH;
      const style = T.pipeStyle || 'pipe';
      if (style === 'rock') {
        ctx.fillStyle = T.pipe; ctx.strokeStyle = T.pipeDark; ctx.lineWidth = 3;
        this.jagged(ctx, p.x, 0, p.w, topH, true); this.jagged(ctx, p.x, botY, p.w, groundY - botY, false);
      } else if (style === 'building') {
        ctx.fillStyle = T.pipe; ctx.fillRect(p.x, 0, p.w, topH); ctx.fillRect(p.x, botY, p.w, groundY - botY);
        ctx.fillStyle = T.pipeDark; ctx.fillRect(p.x, topH - 10, p.w, 10); ctx.fillRect(p.x, botY, p.w, 10);
        ctx.fillStyle = 'rgba(255,240,150,0.7)';
        for (let y = 12; y < topH - 14; y += 20) for (let x = 8; x < p.w - 10; x += 16) if ((x + y) % 3) ctx.fillRect(p.x + x, y, 8, 10);
        for (let y = botY + 16; y < groundY - 10; y += 20) for (let x = 8; x < p.w - 10; x += 16) if ((x + y) % 3) ctx.fillRect(p.x + x, y, 8, 10);
      } else {
        // ống cổ điển với nắp
        const grad = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
        grad.addColorStop(0, T.pipeDark); grad.addColorStop(0.3, T.pipe); grad.addColorStop(1, T.pipeDark);
        ctx.fillStyle = grad; ctx.strokeStyle = '#1f2a1f'; ctx.lineWidth = 2;
        ctx.fillRect(p.x + 3, 0, p.w - 6, topH - 24); ctx.strokeRect(p.x + 3, -2, p.w - 6, topH - 22);
        ctx.fillRect(p.x, topH - 26, p.w, 26); ctx.strokeRect(p.x, topH - 26, p.w, 26);
        ctx.fillRect(p.x + 3, botY + 24, p.w - 6, groundY - botY); ctx.strokeRect(p.x + 3, botY + 24, p.w - 6, groundY - botY + 2);
        ctx.fillRect(p.x, botY, p.w, 26); ctx.strokeRect(p.x, botY, p.w, 26);
      }
      if (p.boss) this.drawBossEyes(ctx, p);
    }

    /** Mắt giận dữ trên hai nắp ống khổng lồ, nhìn theo người chơi. */
    drawBossEyes(ctx, p) {
      const target = this.players.find(q => q.alive) || this.players[0];
      const ty = target ? target.y + target.h / 2 : H / 2;
      [p.gapY - 46, p.gapY + p.gapH + 34].forEach(ey => {
        [p.x + p.w * 0.3, p.x + p.w * 0.6].forEach(ex => {
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#c1121f'; ctx.beginPath(); ctx.arc(ex - 4, ey + U().clamp((ty - ey) / 40, -5, 5), 5, 0, Math.PI * 2); ctx.fill();
        });
        ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 4; ctx.beginPath();
        ctx.moveTo(p.x + p.w * 0.18, ey - 16); ctx.lineTo(p.x + p.w * 0.4, ey - 9);
        ctx.moveTo(p.x + p.w * 0.72, ey - 16); ctx.lineTo(p.x + p.w * 0.5, ey - 9); ctx.stroke();
      });
    }

    jagged(ctx, x, y, w, h, top) {
      if (h <= 0) return;
      ctx.beginPath();
      if (top) {
        ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - 18);
        ctx.lineTo(x + w * 0.7, y + h); ctx.lineTo(x + w * 0.5, y + h - 12); ctx.lineTo(x + w * 0.25, y + h); ctx.lineTo(x, y + h - 14);
      } else {
        ctx.moveTo(x, y + 14); ctx.lineTo(x + w * 0.25, y); ctx.lineTo(x + w * 0.5, y + 12); ctx.lineTo(x + w * 0.7, y); ctx.lineTo(x + w, y + 18);
        ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    drawHazard(ctx, h) {
      ctx.save();
      ctx.translate(h.x, h.y);
      if (h.kind === 'bat') {
        ctx.fillStyle = '#2b2b3a';
        const f = Math.sin(this.tick * 0.4) * 6;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-16, -6 + f); ctx.lineTo(-8, 4); ctx.lineTo(0, 8); ctx.lineTo(8, 4); ctx.lineTo(16, -6 + f); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff5050'; ctx.fillRect(-4, -2, 2, 2); ctx.fillRect(2, -2, 2, 2);
      } else {
        ctx.rotate(this.tick * 0.05);
        ctx.fillStyle = '#8d7b68'; ctx.strokeStyle = '#4b4036'; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, r = h.r * (0.8 + (i % 2) * 0.3); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    drawIcicle(ctx, pipe) {
      const ic = pipe.icicle, x = pipe.x + pipe.w / 2;
      ctx.save();
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1f6b9c'; ctx.lineWidth = 2.5;
      const hw = ic.thick ? 14 : 8; if (ic.thick) ctx.fillStyle = '#4aa3d8';
      ctx.beginPath(); ctx.moveTo(x - hw, ic.y); ctx.lineTo(x + hw, ic.y); ctx.lineTo(x, ic.y + ic.len); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (ic.state === 'hang' && !ic.thick && this.players.some(p => p.alive && p.x + p.w > pipe.x - 140)) {
        ctx.globalAlpha = Math.sin(this.tick * 0.4) > 0 ? 1 : 0.3; ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', x, ic.y + ic.len + 16);
      }
      ctx.restore();
    }

    /** Đếm ngược trước khi đảo trọng lực: chữ chiều sắp đổi (cùng chỗ, cùng kiểu chữ popup lúc đảo) và vạch ngắn dần. */
    drawFlipCountdown(ctx) {
      const left = this.flipIn / this.level.mechanics.flipDelay, bw = 160, y = 120;
      const text = tr(this.gravityDir === 1 ? '⬆ ĐẢO NGƯỢC' : '⬇ TRỌNG LỰC');
      ctx.save();
      ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = '#1b1b2f'; ctx.fillStyle = '#ffd166';
      ctx.strokeText(text, W / 2, y); ctx.fillText(text, W / 2, y);
      ctx.fillStyle = 'rgba(27,27,47,0.8)'; ctx.fillRect(W / 2 - bw / 2 - 2, y + 10, bw + 4, 12);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(W / 2 - bw / 2, y + 12, bw * left, 8);
      ctx.restore();
    }

    /** Cầu lửa lên thấp (1), vừa (2) hay cao (3): chia đều khoảng độ cao đỉnh có thể có. Chỉ báo áng chừng, không cho biết đỉnh chính xác. */
    fireLevel(f) {
      const lo = FIRE_MARGIN, third = (H - GROUND_H - 2 * FIRE_MARGIN) / 3;
      return f.top < lo + third ? 3 : f.top < lo + 2 * third ? 2 : 1;
    }

    drawFireball(ctx, f) {
      ctx.save();
      if (f.warn > 0) {
        ctx.globalAlpha = Math.sin(this.tick * 0.5) > 0 ? 0.95 : 0.35;
        ctx.fillStyle = '#ff6b35'; ctx.beginPath(); ctx.moveTo(f.x - 12, H - GROUND_H - 4); ctx.lineTo(f.x + 12, H - GROUND_H - 4); ctx.lineTo(f.x, H - GROUND_H - 22); ctx.closePath(); ctx.fill();
        // 1-3 mũi tên trên miệng phun: cầu lửa sẽ lên thấp, vừa hay cao
        ctx.strokeStyle = '#ff6b35'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (let i = 0, n = this.fireLevel(f); i < n; i++) {
          const y = H - GROUND_H - 30 - i * 9;
          ctx.beginPath(); ctx.moveTo(f.x - 8, y + 5); ctx.lineTo(f.x, y); ctx.lineTo(f.x + 8, y + 5); ctx.stroke();
        }
      } else {
        const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, f.r + 6);
        g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ff8c00'); g.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,120,0,0.5)';
        for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.arc(f.x + Math.sin(this.tick / 3 + i) * 4, f.y + i * 12, f.r - i * 3, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
    }

    drawItem(ctx, it) {
      const y = it.y + Math.sin(this.tick / 15 + it.bob) * 5;
      const ICON = { shield: '🛡️', feather: '🪶', small: '🍄', big: '🎈' };
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(it.x, y, it.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '18px system-ui, "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.translate(it.x, y + 1);
      if (this.level.mechanics.mirror) ctx.scale(-1, 1);
      ctx.fillStyle = '#000'; ctx.fillText(ICON[it.kind] || '?', 0, 0);
      ctx.restore();
    }

    drawGround(ctx, T, w = W) {
      const y = H - GROUND_H;
      ctx.fillStyle = T.ground; ctx.fillRect(0, y, w, GROUND_H);
      ctx.fillStyle = T.groundTop;
      const off = this.distance % 24;
      for (let x = -24; x < w + 24; x += 24) {
        ctx.beginPath(); ctx.moveTo(x - off, y); ctx.lineTo(x - off + 12, y); ctx.lineTo(x - off + 6, y + 10); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(0, y, w, 3);
    }

    drawWind(ctx) {
      ctx.save();
      const warn = this.windWarn > 0;
      const dir = warn ? this.pendingWind : this.wind;
      ctx.globalAlpha = warn ? (Math.sin(this.tick * 0.5) > 0 ? 0.9 : 0.3) : 0.5;
      ctx.fillStyle = warn ? '#ffd166' : '#ffffff';
      ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'center';
      const arrow = dir > 0 ? '⬇' : '⬆';
      ctx.fillText(warn ? `${arrow} ${tr('GIÓ')} ${arrow}` : arrow + ' ' + arrow + ' ' + arrow, W / 2, 60);
      if (!warn) {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
        for (let i = 0; i < 12; i++) {
          const x = (i * 37 + this.tick * 2) % W, y0 = (i * 53 + this.tick * 5 * Math.sign(dir)) % H;
          const y = ((y0 % H) + H) % H;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 14 * Math.sign(dir)); ctx.stroke();
        }
      }
      ctx.restore();
    }

    drawPlayer(ctx, p) {
      const cx = p.x + p.w / 2, cy = p.y + p.h / 2, r = p.w / 2;
      if (p.y > H + 60) return;
      ctx.save();
      ctx.translate(cx, cy);
      if (p.inv > 0 && Math.floor(this.tick / 4) % 2 === 0) ctx.globalAlpha = 0.45;
      if (p.shield) {
        ctx.strokeStyle = 'rgba(125,249,255,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -this.tick;
        ctx.beginPath(); ctx.arc(0, 0, r * p.size + 7, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      }
      if (p.feather > 0) { ctx.font = '14px system-ui, "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🪶', 0, -r * p.size - 12); }
      ctx.scale(p.size, p.size);
      ctx.rotate(p.tilt);
      // cánh nhỏ phía sau
      ctx.fillStyle = p.color;
      const wing = p.flap > 0 ? -8 : 4;
      ctx.beginPath(); ctx.ellipse(-r + 4, wing, 12, 6, -0.4, 0, Math.PI * 2); ctx.fill();
      // bóng
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(2, 3, r, 0, Math.PI * 2); ctx.fill();
      // mặt
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, Math.PI * 2); ctx.clip();
      if (p.img) ctx.drawImage(p.img, -r, -r, p.w, p.h);
      else {
        ctx.fillStyle = '#ffe9c7'; ctx.fillRect(-r, -r, p.w, p.h);
        ctx.font = `${Math.floor(p.w * 0.72)}px system-ui, "Segoe UI Emoji", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(p.emoji, 0, 2);
      }
      if (!p.alive) { ctx.fillStyle = 'rgba(80,0,0,0.45)'; ctx.fillRect(-r, -r, p.w, p.h); }
      ctx.restore();
      // viền màu
      ctx.lineWidth = 4; ctx.strokeStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(0, 0, r - 4, 0, Math.PI * 2); ctx.stroke();
      // mỏ
      ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.moveTo(r - 4, -4); ctx.lineTo(r + 10, 1); ctx.lineTo(r - 4, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
      // nhãn tên nhỏ phía trên
      ctx.save();
      ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = p.color; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3;
      const ny = cy - r * p.size - 8 - (p.feather > 0 ? 14 : 0);
      ctx.translate(cx, ny);
      if (this.level.mechanics.mirror) ctx.scale(-1, 1);
      ctx.strokeText(p.name, 0, 0); ctx.fillText(p.name, 0, 0);
      ctx.restore();
      // Vạch đếm giờ vật phẩm dưới mặt (không nhấp nháy vì khiên đã dùng): mỗi hiệu ứng một vạch xếp chồng, sắp hết thì đỏ
      const timers = [['small', '🍄'], ['big', '🎈'], ['feather', '🪶']].filter(([k]) => p[k] > 0);
      if (p.alive && timers.length) {
        const bw = 30;
        ctx.save();
        ctx.translate(cx, cy + r * p.size + 13);   // dưới vòng khiên (bán kính + 7)
        if (this.level.mechanics.mirror) ctx.scale(-1, 1);
        ctx.font = '11px system-ui, "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        timers.forEach(([k, icon], i) => {
          const y = i * 10;
          ctx.fillStyle = '#000'; ctx.fillText(icon, -bw / 2 - 9, y);
          ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(-bw / 2 - 1, y - 3.5, bw + 2, 7);
          ctx.fillStyle = p[k] <= ITEM_WARN ? '#ef476f' : '#ffd166'; ctx.fillRect(-bw / 2, y - 2.5, bw * Math.min(1, p[k] / ITEM_TICKS[k]), 5);
        });
        ctx.restore();
      }
    }
  }

  Flappy.W = W; Flappy.H = H; Flappy.GROUND_H = GROUND_H; Flappy.DEFAULTS = DEFAULTS;
  DF.Flappy = Flappy;
  if (typeof module !== 'undefined' && module.exports) module.exports = Flappy;
})(typeof window !== 'undefined' ? window : globalThis);
