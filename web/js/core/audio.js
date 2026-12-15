/* DualFace - âm thanh tổng hợp bằng WebAudio (không cần file âm thanh): tiếng động và nhạc nền từng màn */
(function (root) {
  'use strict';
  const DF = root.DF || (root.DF = {});

  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    setTimeout(musicSync, 0);   // nhạc đã chọn trước khi trình duyệt cho phát
    return ctx;
  }

  function tone(freq, { type = 'triangle', dur = 0.12, to = null, vol = 0.25, delay = 0 } = {}) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur = 0.2, vol = 0.3) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = vol;
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
  }


  /* ---------------- Nhạc nền: tạo bằng code, mỗi màn một kiểu ----------------
   * Không dùng file nhạc: mỗi kiểu là nhịp, giọng, vòng hợp âm; giai điệu sinh từ seed nên lần nào nghe cũng giống nhau.
   * Một vòng 8 ô nhịp; vòng chẵn và lẻ khác nhau một chút cho đỡ lặp. Nhạc đi qua bộ lọc để không chói, nhỏ hơn tiếng động.
   */
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], penta: [0, 2, 4, 7, 9]
  };
  // prog: bậc hợp âm của 4 ô nhịp · arp: mỗi bao nhiêu nốt 1/16 rải một nốt · drums: 0 không trống, 1 nhẹ, 2 đủ
  const STYLES = {
    menu:      { bpm: 92,  root: 60, scale: 'major',    prog: [0, 5, 3, 4], lead: 'sine',     bass: 'triangle', drums: 0, arp: 4 },
    meadow:    { bpm: 112, root: 62, scale: 'major',    prog: [0, 3, 4, 0], lead: 'triangle', bass: 'square',   drums: 1, arp: 2 },
    sunset:    { bpm: 100, root: 57, scale: 'major',    prog: [0, 5, 1, 4], lead: 'sine',     bass: 'triangle', drums: 1, arp: 4 },
    mirror:    { bpm: 96,  root: 64, scale: 'lydian',   prog: [0, 1, 0, 4], lead: 'sine',     bass: 'sine',     drums: 0, arp: 2 },
    city:      { bpm: 104, root: 57, scale: 'dorian',   prog: [0, 3, 6, 4], lead: 'square',   bass: 'square',   drums: 2, arp: 4 },
    boss:      { bpm: 132, root: 52, scale: 'minor',    prog: [0, 5, 6, 4], lead: 'sawtooth', bass: 'sawtooth', drums: 2, arp: 2 },
    cave:      { bpm: 84,  root: 50, scale: 'minor',    prog: [0, 5, 0, 6], lead: 'triangle', bass: 'sine',     drums: 0, arp: 8 },
    ice:       { bpm: 92,  root: 67, scale: 'penta',    prog: [0, 3, 1, 4], lead: 'sine',     bass: 'triangle', drums: 0, arp: 2 },
    moon:      { bpm: 76,  root: 55, scale: 'lydian',   prog: [0, 4, 1, 0], lead: 'sine',     bass: 'sine',     drums: 0, arp: 8 },
    volcano:   { bpm: 120, root: 52, scale: 'phrygian', prog: [0, 1, 0, 6], lead: 'sawtooth', bass: 'sawtooth', drums: 2, arp: 4 },
    wind:      { bpm: 110, root: 60, scale: 'dorian',   prog: [0, 6, 3, 4], lead: 'triangle', bass: 'square',   drums: 1, arp: 2 },
    thanhcity: { bpm: 104, root: 60, scale: 'major',    prog: [0, 5, 3, 4], lead: 'triangle', bass: 'triangle', drums: 1, arp: 2 },
    storm:     { bpm: 140, root: 53, scale: 'minor',    prog: [0, 6, 5, 4], lead: 'square',   bass: 'sawtooth', drums: 2, arp: 2 },
    chaos:     { bpm: 150, root: 58, scale: 'phrygian', prog: [0, 1, 5, 1], lead: 'square',   bass: 'square',   drums: 2, arp: 2 }
  };
  const RHYTHMS = [[0, 4, 8, 12], [0, 3, 6, 8, 12], [0, 2, 4, 8, 10, 12], [0, 6, 8, 14], [0, 4, 6, 8, 12, 14], [0, 8, 10, 12]];
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  function seeded(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  const hash = str => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

  /** Các nốt của ô nhịp `bar` (đếm từ 0, liên tục): [{step 0-15, len (số 1/16), f (Hz), voice, vol}] hoặc trống {step, drum}. Hàm thuần, test được. */
  function notes(name, bar) {
    const st = STYLES[name] || STYLES.menu, sc = SCALES[st.scale], n = sc.length;
    const deg = d => st.root + sc[((d % n) + n) % n] + 12 * Math.floor(d / n);
    const b = bar % 8, chord = st.prog[b % 4] + (b >= 4 && b % 4 === 3 ? 1 : 0), loop = Math.floor(bar / 8) % 2;
    const out = [];
    // Bass: nốt gốc của hợp âm, nhịp 1 và 3 (nhạc dồn dập thêm nhịp lệch)
    [0, 8].concat(st.drums === 2 ? [6, 14] : []).forEach(step => out.push({ step, len: 3, f: midi(deg(chord) - 24), voice: st.bass, vol: 0.075 }));
    // Rải hợp âm nhỏ ở giữa
    for (let step = 0; step < 16; step += st.arp) out.push({ step, len: Math.min(st.arp, 4), f: midi(deg(chord + [0, 2, 4, 2][(step / st.arp) % 4]) - 12), voice: 'triangle', vol: 0.035 });
    // Giai điệu: đi từng bước quanh hợp âm, câu A (ô 0-3) và câu B (ô 4-7); vòng lẻ nghỉ 2 ô đầu cho đỡ lặp
    if (!(loop === 1 && b < 2)) {
      const rnd = seeded(hash(name) + b * 101 + (b >= 4 ? 7 : 0));
      const rhythm = RHYTHMS[Math.floor(rnd() * RHYTHMS.length)];
      let d = chord + [0, 2, 4][Math.floor(rnd() * 3)];
      rhythm.forEach((step, i) => {
        if (i > 0) d += [-2, -1, -1, 1, 1, 2][Math.floor(rnd() * 6)];
        d = Math.max(chord - 2, Math.min(chord + 7, d));
        let m = deg(d) + (loop ? 12 : 0);
        while (m > 88) m -= 12;   // không quá cao, khỏi chói
        out.push({ step, len: Math.min(4, (rhythm[i + 1] || 16) - step), f: midi(m), voice: st.lead, vol: 0.055 });
      });
    }
    if (st.drums) {
      for (let step = 0; step < 16; step += 2) out.push({ step, drum: 'hat' });
      [0, 8].forEach(step => out.push({ step, drum: 'kick' }));
      if (st.drums === 2) [4, 12].forEach(step => out.push({ step, drum: 'snare' }));
    }
    return out;
  }

  const noiseCache = new WeakMap();
  function noiseBuf(c) {
    if (!noiseCache.has(c)) {
      const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.25), c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      noiseCache.set(c, buf);
    }
    return noiseCache.get(c);
  }
  /** Phát một nốt hoặc tiếng trống lúc t (giây, theo đồng hồ của c) vào dest. */
  function voice(c, dest, e, t, stepSec) {
    const g = c.createGain();
    g.connect(dest);
    if (e.drum) {
      if (e.drum === 'kick') {
        const o = c.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
        g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g); o.start(t); o.stop(t + 0.18);
      } else {
        const src = c.createBufferSource(), f = c.createBiquadFilter(), long = e.drum === 'snare';
        src.buffer = noiseBuf(c); f.type = long ? 'bandpass' : 'highpass'; f.frequency.value = long ? 1800 : 6500;
        g.gain.setValueAtTime(long ? 0.05 : 0.018, t); g.gain.exponentialRampToValueAtTime(0.001, t + (long ? 0.11 : 0.035));
        src.connect(f); f.connect(g); src.start(t); src.stop(t + 0.13);
      }
      return;
    }
    const o = c.createOscillator(), end = t + e.len * stepSec * 0.92;
    o.type = e.voice; o.frequency.setValueAtTime(e.f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(e.vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(g); o.start(t); o.stop(end + 0.02);
  }
  function musicBus(c, dest) {
    const g = c.createGain(), f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 2600; g.connect(f); f.connect(dest);
    return g;
  }

  // Bộ hẹn giờ: mỗi 25 ms xếp trước các nốt của 0,12 giây tới (cách làm chuẩn để nhịp không lệch)
  const mus = { want: null, style: null, on: true, level: 1, bar: 0, step: 0, next: 0, timer: null, bus: null };
  function musicTick() {
    if (!ctx || !mus.style) return;
    const st = STYLES[mus.style], sp = 60 / st.bpm / 4;
    if (mus.next < ctx.currentTime - 0.2) mus.next = ctx.currentTime + 0.05;   // tab vừa ngủ dậy: bắt đầu lại, không dồn nốt
    while (mus.next < ctx.currentTime + 0.12) {
      notes(mus.style, mus.bar).forEach(e => { if (e.step === mus.step) voice(ctx, mus.bus, e, mus.next, sp); });
      mus.next += sp;
      if (++mus.step === 16) { mus.step = 0; mus.bar++; }
    }
  }
  function musicSync() {
    const play = !!(ctx && mus.on && !muted && mus.want);
    if (!play) { if (mus.timer) { clearInterval(mus.timer); mus.timer = null; } if (mus.bus) mus.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.08); mus.style = null; return; }
    if (!mus.bus) mus.bus = musicBus(ctx, master);
    if (mus.style !== mus.want) {
      mus.style = mus.want; mus.bar = 0; mus.step = 0; mus.next = ctx.currentTime + 0.12;
      mus.bus.gain.cancelScheduledValues(ctx.currentTime); mus.bus.gain.setValueAtTime(0, ctx.currentTime);
    }
    mus.bus.gain.setTargetAtTime(0.7 * mus.level, ctx.currentTime, 0.15);
    if (!mus.timer) mus.timer = setInterval(musicTick, 25);
  }

  const sfx = {
    /** Mỗi người chơi một cao độ nhảy khác nhau để phân biệt bằng tai. */
    jump(slot = 0) { tone(220 + slot * 70, { to: 440 + slot * 90, dur: 0.1, vol: 0.18 }); },
    score() { tone(880, { type: 'sine', dur: 0.08, vol: 0.2 }); tone(1320, { type: 'sine', dur: 0.1, vol: 0.15, delay: 0.06 }); },
    hit() { noise(0.25, 0.4); tone(120, { type: 'sawtooth', to: 40, dur: 0.25, vol: 0.25 }); },
    tick() { tone(660, { type: 'square', dur: 0.07, vol: 0.12 }); },
    go() { tone(880, { type: 'square', dur: 0.25, vol: 0.18 }); },
    click() { tone(500, { type: 'sine', dur: 0.05, vol: 0.1 }); },
    early() { tone(200, { type: 'square', to: 90, dur: 0.3, vol: 0.2 }); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.18, vol: 0.2, delay: i * 0.12 }));
    },
    step(slot = 0) { tone(150 + slot * 30, { type: 'square', dur: 0.03, vol: 0.05 }); }
  };

  DF.audio = {
    sfx,
    unlock() { ensure(); },
    get muted() { return muted; },
    setMuted(v) {
      muted = !!v;
      if (master) master.gain.value = muted ? 0 : 0.5;
      musicSync();
    },
    toggle() { DF.audio.setMuted(!muted); return muted; },
    /** Tab ẩn thì cho âm thanh ngủ (đồng hồ dừng), hiện lại thì chạy tiếp. */
    setAsleep(v) { if (ctx) { if (v) ctx.suspend(); else ctx.resume(); } },
    music: {
      STYLES, notes,
      /** Chọn kiểu nhạc (tên trong STYLES, null = im). Chưa có tương tác thì nhớ lại, phát khi trình duyệt cho phép. */
      play(name) { mus.want = name && STYLES[name] ? name : null; musicSync(); },
      /** Âm lượng tương đối 0..1 (tạm dừng thì nhỏ lại). */
      setLevel(v) { mus.level = v; musicSync(); },
      get enabled() { return mus.on; },
      setEnabled(v) { mus.on = !!v; musicSync(); },
      /** Thu `bars` ô nhịp của một kiểu ra AudioBuffer (để nghe thử / kiểm tra). */
      render(name, bars = 8, Offline = root.OfflineAudioContext) {
        const st = STYLES[name], sp = 60 / st.bpm / 4, c = new Offline(1, Math.ceil(44100 * (bars * 16 * sp + 0.5)), 44100);
        const m = c.createGain(); m.gain.value = 0.5; m.connect(c.destination);
        const bus = musicBus(c, m); bus.gain.value = 0.7;
        for (let bar = 0; bar < bars; bar++) notes(name, bar).forEach(e => voice(c, bus, e, (bar * 16 + e.step) * sp + 0.05, sp));
        return c.startRendering();
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
