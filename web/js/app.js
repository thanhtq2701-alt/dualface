/* DualFace - ứng dụng: máy trạng thái màn hình, vòng lặp, HUD, camera, lưu trữ */
(function (root) {
  'use strict';
  const DF = root.DF;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  const COLORS = ['#3b82f6', '#ef4444', '#22c55e', '#a855f7'];
  const EMOJIS = ['🙂', '😎', '🤪', '😺', '🐥', '🐸', '🐼', '🦊', '👻', '🤖', '👽', '🦄', '🐧', '🐯', '🍕', '⚽', '🌟', '💀'];
  const DEFAULT_NAMES = ['Bạn 1', 'Bạn 2', 'Bạn 3', 'Bạn 4'];
  const TEAM_NAMES = ['Đội A', 'Đội B'];
  const DEATH_NAMES = { pipe: 'ống', ground: 'mặt đất', ceiling: 'trần', icicle: 'nhũ băng', fire: 'cầu lửa', hazard: 'chướng ngại', alive: 'còn sống' };

  const state = {
    screen: 'home',
    settings: DF.storage.getSettings(),
    profiles: [],
    level: null,
    game: null,
    demo: null,
    series: { wins: [0, 0, 0, 0], rounds: 0 },
    mode: 'single',            // 'single' | 'tour'
    tournament: null,          // { index, levels, points[4], history[] }
    camSlot: -1,
    onlinePeriod: 'week',       // màn kết quả & màn Xếp hạng nhớ lựa chọn tuần/mọi lúc
    online: null,               // dữ liệu bảng online của vòng vừa chơi
    boardSel: { board: 'total', period: 'week', back: 'home' },
    historyLevel: 'all',
    keyCapture: null,           // slot đang chờ nhấn phím nhảy mới
    lastResults: null,
    countdownTimer: null
  };

  /* ------------------------------------------------------------------ */
  /* Khởi tạo                                                            */
  /* ------------------------------------------------------------------ */
  const stage = $('#stage');
  const canvas = $('#game');
  const ctx = canvas.getContext('2d');

  function loadProfiles() {
    const saved = DF.storage.getProfiles();
    state.profiles = [];
    for (let i = 0; i < DF.input.MAX; i++) {
      const s = saved[i] || {};
      state.profiles.push({ slot: i, name: s.name || DEFAULT_NAMES[i], emoji: s.emoji || EMOJIS[i], face: s.face || null, img: null, color: COLORS[i] });
    }
    return Promise.all(state.profiles.map(p => DF.camera.load(p.face).then(img => { p.img = img; }).catch(() => { p.face = null; })));
  }
  function saveProfiles() {
    DF.storage.saveProfiles(state.profiles.map(p => ({ name: p.name, emoji: p.emoji, face: p.face })));
  }
  function activeProfiles() { return state.profiles.slice(0, state.settings.playerCount); }
  function saveSettings() { DF.storage.saveSettings(state.settings); }

  function resize() {
    const side = $('#side');
    const sideW = side && getComputedStyle(side).display !== 'none' ? 260 + 24 : 0;
    const availW = root.innerWidth - 16 - sideW, availH = root.innerHeight - 16;
    const s = Math.max(0.3, Math.min(availW / 400, availH / 600));
    stage.style.transform = `scale(${s})`;
    $('#stage-wrap').style.width = 400 * s + 'px';
    $('#stage-wrap').style.height = 600 * s + 'px';
  }

  /* ------------------------------------------------------------------ */
  /* Màn hình                                                            */
  /* ------------------------------------------------------------------ */
  const SCREENS = ['home', 'levels', 'ready', 'pause', 'results', 'camera', 'emoji', 'help', 'board', 'history', 'stats'];
  function show(name) {
    cancelKeyCapture();
    state.screen = name;
    SCREENS.forEach(s => $('#screen-' + s).classList.toggle('hidden', s !== name));
    const playing = name === 'playing';
    DF.input.setEnabled(playing);
    $('#hud').classList.toggle('hidden', !(playing || name === 'pause'));
    $('#hud-level').classList.toggle('hidden', !(playing || name === 'pause'));
    $('#touch-zones').classList.toggle('show', playing && DF.input.isTouch());
    if (name !== 'playing') {
      const card = $('#screen-' + name + ' .overlay-card');
      const first = card && card.querySelector('[data-autofocus]');
      if (first) setTimeout(() => { first.focus({ preventScroll: true }); const ov = $('#screen-' + name); if (ov) ov.scrollTop = 0; }, 30);
    }
    if (name === 'camera') return;
    if (DF.camera.active) DF.camera.stop();
  }

  function avatarHtml(p, cls = 'ava') {
    return p.face ? `<span class="${cls}"><img src="${p.face}" alt=""></span>` : `<span class="${cls}">${p.emoji}</span>`;
  }

  /* ---- Trang chủ ---- */
  function renderHome() {
    const seg = $('#seg-count');
    seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.n === state.settings.playerCount)));
    const box = $('#players');
    box.innerHTML = '';
    activeProfiles().forEach(p => {
      const card = el('div', 'pcard');
      card.style.setProperty('--c', p.color);
      card.innerHTML = `
        <button class="ava-big" title="Chụp mặt bằng webcam" aria-label="Chụp mặt cho ${p.name}">
          ${p.face ? `<img src="${p.face}" alt="">` : p.emoji}<span class="cam">📷</span>
        </button>
        <input type="text" maxlength="10" value="${p.name.replace(/"/g, '&quot;')}" aria-label="Tên người chơi ${p.slot + 1}">
        <button class="key${state.keyCapture === p.slot ? ' wait' : ''}" data-act="key" title="Bấm rồi nhấn phím mới để đổi phím nhảy" aria-label="Đổi phím nhảy của ${esc(p.name)}">
          ${keyLabel(p.slot)}</button>
        <div class="mini">
          <button data-act="emoji" title="Chọn biểu tượng thay cho mặt">😀 Icon</button>
          <button data-act="clear" title="Bỏ ảnh mặt" ${p.face ? '' : 'disabled'}>✖ Ảnh</button>
          ${DF.input.isCustom(p.slot) ? '<button data-act="keyreset" title="Dùng lại phím mặc định">↺ Phím</button>' : ''}
        </div>`;
      card.querySelector('.ava-big').addEventListener('click', () => openCamera(p.slot));
      card.querySelector('input').addEventListener('change', e => { p.name = e.target.value.trim() || DEFAULT_NAMES[p.slot]; e.target.value = p.name; saveProfiles(); });
      card.querySelector('[data-act=emoji]').addEventListener('click', () => openEmoji(p.slot));
      card.querySelector('[data-act=clear]').addEventListener('click', () => { p.face = null; p.img = null; saveProfiles(); renderHome(); });
      card.querySelector('[data-act=key]').addEventListener('click', () => { state.keyCapture = state.keyCapture === p.slot ? null : p.slot; renderHome(); focusKeyButton(p.slot); });
      const reset = card.querySelector('[data-act=keyreset]');
      if (reset) reset.addEventListener('click', () => { setJumpKey(p.slot, null); toast(`↺ ${p.name} dùng lại phím mặc định`); });
      box.appendChild(card);
    });
    $('#opt-unlock').checked = !!state.settings.unlockAll;
    $('#btn-sound').textContent = DF.audio.muted ? '🔇' : '🔊';
    renderSide();
  }

  /* ---- Đổi phím nhảy ---- */
  function keyLabel(slot) {
    return state.keyCapture === slot ? 'Nhấn phím mới… (Esc huỷ)' : `⌨️ <kbd>${esc(DF.input.label(slot))}</kbd> ✏️`;
  }
  /** Thôi chờ phím mới. Chỉ đổi chữ trên nút, không vẽ lại thẻ, để ô tên đang gõ không mất con trỏ. */
  function cancelKeyCapture() {
    const slot = state.keyCapture;
    if (slot == null) return;
    state.keyCapture = null;
    const btn = $('#players .key.wait');
    if (btn) { btn.classList.remove('wait'); btn.innerHTML = keyLabel(slot); }
  }
  function focusKeyButton(slot) {
    const btn = $('#players').children[slot];
    if (btn) btn.querySelector('[data-act=key]').focus({ preventScroll: true });
  }
  function setJumpKey(slot, code) {
    state.settings.keys = DF.input.setKey(slot, code);
    state.keyCapture = null;
    saveSettings(); renderHome(); focusKeyButton(slot);
  }
  /** Đang chờ phím mới: nhận phím đầu tiên (trừ phím dành riêng). Trả true nếu đã xử lý. */
  function captureKey(e) {
    if (state.keyCapture == null || state.screen !== 'home') return false;
    if (e.target && e.target.tagName === 'INPUT') { cancelKeyCapture(); return false; } // đang gõ tên thì huỷ chờ phím
    e.preventDefault();
    const slot = state.keyCapture;
    if (e.code === 'Escape') { state.keyCapture = null; renderHome(); focusKeyButton(slot); return true; }
    if (!DF.input.canBind(e.code)) { toast(`Không dùng được phím ${DF.input.keyName(e.code)}`); return true; }
    const owner = DF.input.slotOf(e.code);
    setJumpKey(slot, e.code);
    const p = state.profiles[slot];
    toast(owner >= 0 && owner !== slot ? `⌨️ ${p.name}: ${DF.input.keyName(e.code)} (đã lấy từ ${state.profiles[owner].name})` : `⌨️ ${p.name}: ${DF.input.keyName(e.code)}`);
    return true;
  }

  /* ---- Chọn màn ---- */
  function isUnlocked(level) {
    return level.order === 1 || state.settings.unlockAll || DF.storage.getUnlocked().includes(level.id);
  }
  /** Màn thêm ở bản mới: mở sẵn cho ai đã đạt mục tiêu màn ngay trước từ bản cũ. */
  function unlockFromRecords() {
    const rec = DF.storage.getRecords();
    DF.LEVELS.forEach(l => { const next = DF.nextLevel(l.id); if (next && rec[l.id] && rec[l.id].best >= l.goal) DF.storage.unlock(next.id); });
  }
  let onlineBests = {};
  function renderLevels() {
    const grid = $('#levels');
    grid.innerHTML = '';
    const rec = DF.storage.getRecords();
    // Lấy kỷ lục online tối đa 1 lần / 30 giây (tránh gọi lặp khi vẽ lại lưới)
    if (DF.api.available && Date.now() - (renderLevels._at || 0) > 30000) {
      renderLevels._at = Date.now();
      DF.api.bests().then(r => { if (r && r.bests) { onlineBests = r.bests; if (state.screen === 'levels') renderLevels(); } });
    }
    DF.LEVELS.forEach(l => {
      const b = el('button', 'lcard');
      b.style.setProperty('--sky0', l.theme.sky[0]); b.style.setProperty('--sky1', l.theme.sky[1]);
      const unlocked = isUnlocked(l);
      const r = rec[l.id];
      if (!unlocked) b.classList.add('locked');
      if (r && r.best >= l.goal) b.classList.add('done');
      if (state.level && state.level.id === l.id) b.classList.add('selected');
      b.innerHTML = `<div class="ic">${l.icon}</div><div class="nm">${l.order}. ${l.name}</div>
        <div class="stars">${'★'.repeat(l.difficulty)}${'☆'.repeat(5 - l.difficulty)}</div>
        <div class="tg">${l.tagline}</div>${r ? `<div class="best">🏆 ${r.best}</div>` : ''}${onlineBests[l.id] ? `<div class="best world">🌍 ${onlineBests[l.id].score} ${esc(onlineBests[l.id].name)}</div>` : ''}`;
      b.setAttribute('aria-label', `${l.name}${unlocked ? '' : ' (chưa mở khoá)'}`);
      b.disabled = !unlocked;
      b.addEventListener('click', () => { DF.audio.sfx.click(); selectLevel(l); });
      grid.appendChild(b);
    });
  }
  function selectLevel(l) { state.level = l; renderReady(); show('ready'); }

  /* ---- Sẵn sàng ---- */
  function renderReady() {
    const l = state.level;
    $('#ready-level').innerHTML = `<div class="ic">${l.icon}</div><div><div class="nm">Màn ${l.order}: ${l.name}</div><div class="tg">${l.tagline} Mục tiêu: <b>${l.goal} ống</b>.</div></div>`;
    $('#ready-tip').textContent = '💡 ' + l.tips;
    const c = $('#ready-controls');
    c.innerHTML = '';
    activeProfiles().forEach(p => {
      const d = el('div', 'ctl');
      d.style.setProperty('--c', p.color);
      d.innerHTML = `${avatarHtml(p)}<span class="nm">${p.name}</span><kbd>${DF.input.label(p.slot)}</kbd>`;
      c.appendChild(d);
    });
    $('#ready-touch').classList.toggle('hidden', !DF.input.isTouch());
    const four = state.settings.playerCount === 4;
    if (state.mode === 'team' && !four) state.mode = 'single';
    $('#mode-team').classList.toggle('hidden', !four);
    $('#seg-mode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
    const note = $('#ready-tour-note');
    note.classList.toggle('hidden', state.mode === 'single');
    if (state.mode === 'tour') note.textContent = `🏆 Giải đấu: chơi lần lượt ${DF.LEVELS.length} màn từ màn 1. Nhiều người: hạng 1 được ${state.settings.playerCount} điểm, hạng cuối 1 điểm. Một người: cộng dồn số ống.`;
    else if (state.mode === 'team') note.textContent = `👥 ${TEAM_NAMES[0]}: ${state.profiles[0].name} + ${state.profiles[1].name} · ${TEAM_NAMES[1]}: ${state.profiles[2].name} + ${state.profiles[3].name}. Đội còn người bay cuối cùng thắng.`;
  }

  /* ---- Vòng chơi ---- */
  function buildHud(game) {
    const hud = $('#hud');
    hud.innerHTML = '';
    game.players.forEach(p => {
      const c = el('div', 'chip');
      c.style.setProperty('--c', p.color);
      c.dataset.slot = p.slot;
      c.innerHTML = `${p.team != null ? `<span class="tm">${'AB'[p.team]}</span>` : ''}${avatarHtml(p)}<span class="sc">0</span>`;
      hud.appendChild(c);
    });
    $('#hud-level').textContent = `${state.level.icon} ${state.level.name} · mục tiêu ${state.level.goal}`;
    const tz = $('#touch-zones');
    tz.innerHTML = '';
    game.players.forEach(p => { const z = el('div', 'zone', `${p.name}: chạm`); z.style.color = p.color; tz.appendChild(z); });
  }

  function onGameEvent(name, p, extra) {
    const S = DF.audio.sfx;
    if (name === 'jump') S.jump(p.slot);
    else if (name === 'score') {
      S.score();
      const chip = $(`#hud .chip[data-slot="${p.slot}"]`);
      if (chip) { chip.querySelector('.sc').textContent = p.score; chip.classList.add('pop'); setTimeout(() => chip.classList.remove('pop'), 150); }
    }
    else if (name === 'hit') { S.hit(); const chip = $(`#hud .chip[data-slot="${p.slot}"]`); if (chip) chip.classList.add('dead'); }
    else if (name === 'clear') {
      S.win();
      const next = DF.nextLevel(state.level.id);
      if (next && DF.storage.unlock(next.id)) toast(`🔓 Mở khoá màn ${next.order}: ${next.name}`);
      else toast('✔ Qua màn!');
    }
    else if (name === 'wind' || name === 'flip' || name === 'shield' || name === 'icicle') S.tick();
    else if (name === 'item') S.score();
    else if (name === 'fire' || name === 'boss') S.early();
    else if (name === 'lightning') S.hit();
    else if (name === 'over') finishRound(p);
  }

  function makePlayers(bots) {
    const teams = state.mode === 'team' && state.settings.playerCount === 4 && !state.tournament;
    return activeProfiles().map(p => ({ slot: p.slot, name: p.name, color: p.color, img: p.img, emoji: p.emoji, bot: !!bots, team: teams ? (p.slot < 2 ? 0 : 1) : null }));
  }

  function startTournament(bots = false, startId = null) {
    state.tournament = { index: 0, levels: DF.LEVELS.slice(), points: [0, 0, 0, 0], history: [] };
    const i = startId ? state.tournament.levels.findIndex(l => l.id === startId) : 0; // startId chỉ dùng để gỡ lỗi
    state.tournament.index = Math.max(0, i);
    state.level = state.tournament.levels[state.tournament.index];
    startRound(bots);
  }
  function tournamentNext() {
    const t = state.tournament;
    if (!t) return;
    if (t.index + 1 >= t.levels.length) { state.tournament = null; state.game = null; renderHome(); show('home'); return; }
    t.index++;
    state.level = t.levels[t.index];
    startRound(false);
  }

  function startRound(bots = false) {
    if (!state.level) state.level = DF.LEVELS[0];
    DF.audio.unlock();
    DF.input.setPlayerCount(state.settings.playerCount);
    state.game = new DF.Flappy(state.level, makePlayers(bots), { onEvent: onGameEvent });
    buildHud(state.game);
    show('playing');
    countdown(3, () => { /* game tự chờ cú nhảy đầu tiên */ });
  }

  function countdown(n, done) {
    const cd = $('#countdown');
    clearTimeout(state.countdownTimer);
    const step = k => {
      if (k === 0) { cd.innerHTML = '<span>BAY!</span>'; DF.audio.sfx.go(); state.countdownTimer = setTimeout(() => { cd.innerHTML = ''; done(); }, 700); return; }
      cd.innerHTML = `<span>${k}</span>`; DF.audio.sfx.tick();
      state.countdownTimer = setTimeout(() => step(k - 1), 800);
    };
    step(n);
  }

  function pause() {
    if (state.screen !== 'playing' || !state.game || state.game.over) return;
    show('pause');
  }
  function resume() { if (state.screen === 'pause') show('playing'); }

  function finishRound(results) {
    state.online = null;
    state.lastResults = results;
    state.series.rounds++;
    const l = state.level;
    let cleared = false, newBest = false;
    const teams = state.game.teamMode ? state.game.teamResults() : null;
    const winners = teams ? new Set(teams.filter(t => t.place === 1).flatMap(t => t.members)) : null;
    results.forEach(r => {
      if (winners ? winners.has(r.slot) : r.place === 1) state.series.wins[r.slot]++;
      if (r.score >= l.goal) cleared = true;
      if (DF.storage.saveRecord(l.id, r.score, r.name)) newBest = true;
    });
    if (cleared) { const next = DF.nextLevel(l.id); if (next) DF.storage.unlock(next.id); }
    const t = state.tournament;
    if (t) {
      const n = results.length;
      results.forEach(r => { t.points[r.slot] += n > 1 ? (n - r.place + 1) : r.score; });
      t.history.push({ level: l.id, results });
    }
    renderResults(results, cleared, newBest, teams);
    setTimeout(() => { show('results'); DF.audio.sfx.win(); }, 300);
    renderSide();
    const savedHistory = DF.storage.addMatchHistory({
      at: Date.now(), level: l.id, playerCount: results.length,
      bots: state.game.players.some(p => p.bot),
      results: results.map(r => ({ name: r.name, score: r.score, place: r.place, reason: r.reason, deathAt: r.deathAt }))
    });
    if (!savedHistory) toast('Không lưu được lịch sử trên thiết bị.');
    if (!state.game.players.some(p => p.bot)) DF.api.recordStats(l.id, results.length, results.map(r => ({
      at: r.deathAt == null ? r.score : r.deathAt, reason: r.reason
    })));
    submitOnline(results);
  }

  /* ---- Bảng xếp hạng online ---- */
  async function submitOnline(results) {
    const box = $('#results-online');
    if (!DF.api.available) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    box.innerHTML = '<div class="section-label">🌍 Bảng xếp hạng online</div><div class="subtitle" style="margin:0">Đang gửi điểm...</div>';
    const l = state.level;
    let data = null;
    const unnamed = [], newBests = [];
    for (const r of results) {
      if (r.score < 1) continue;
      const prof = state.profiles[r.slot];
      if (!DF.api.canSubmit(prof.name)) { unnamed.push(prof.name); continue; }
      const res = await DF.api.submit(l.id, prof.name, r.score, prof.emoji);
      if (res && res.top) data = res;
      if (res && res.weekImproved) newBests.push(prof.name);
    }
    if (!data) {
      const [a, w] = await Promise.all([DF.api.top(l.id, 'all'), DF.api.top(l.id, 'week')]);
      if (a && w) data = { top: a.top, topWeek: w.top, resetsAt: w.resetsAt };
    }
    if (state.level !== l) return; // đã chuyển màn khác
    state.online = { level: l, data, unnamed, newBests };
    renderOnlineBox();
  }

  /** Dòng bảng xếp hạng dùng chung cho màn kết quả và màn Xếp hạng. */
  function boardRows(top, emptyMsg) {
    if (!top.length) return `<div class="subtitle" style="margin:0">${emptyMsg}</div>`;
    return top.map((t, i) => `<div class="srow${t.me ? ' me' : ''}"><span class="pos">${['🥇', '🥈', '🥉'][i] || i + 1}</span><span class="em">${esc(t.emoji || '🙂')}</span><span class="nm">${esc(t.name)}</span><span class="w">${t.score}</span></div>`).join('');
  }

  /** "còn 2 ngày 5 giờ" tới lúc bảng tuần reset. */
  function untilReset(ms) {
    const d = Math.max(0, ms - Date.now()), h = Math.floor(d / 3600000), days = Math.floor(h / 24);
    if (days > 0) return `${days} ngày ${h % 24} giờ`;
    if (h > 0) return `${h} giờ`;
    return `${Math.max(1, Math.ceil(d / 60000))} phút`;
  }

  function periodSeg(id, period) {
    return `<div id="${id}" class="seg small" role="group" aria-label="Kỳ xếp hạng">
      <button data-period="week" aria-pressed="${period === 'week'}">Tuần này</button>
      <button data-period="all" aria-pressed="${period === 'all'}">Mọi lúc</button></div>`;
  }

  function renderOnlineBox() {
    const box = $('#results-online'), o = state.online;
    if (!o) return;
    const l = o.level, period = state.onlinePeriod;
    const note = o.unnamed.length
      ? `<div class="hint">✏️ ${o.unnamed.map(esc).join(', ')} chưa đặt tên riêng nên chưa lên bảng. Đổi tên ở trang chủ nhé.</div>` : '';
    if (!o.data) { box.innerHTML = '<div class="section-label">🌍 Bảng xếp hạng online</div><div class="subtitle" style="margin:0">Không kết nối được máy chủ.</div>'; return; }
    const tempNote = DF.api.store === 'memory' ? '<div class="hint muted">Bảng tạm thời, sẽ xoá khi máy chủ khởi động lại.</div>' : '';
    const top = period === 'week' ? o.data.topWeek || [] : o.data.top || [];
    const empty = o.unnamed.length ? 'Chưa có ai. Đặt tên riêng để thành người đầu tiên!' : 'Chưa có ai. Bạn là người đầu tiên!';
    const weekNote = period === 'week' && o.data.resetsAt ? `<div class="hint muted">Bảng tuần reset sau ${untilReset(o.data.resetsAt)}.</div>` : '';
    const nb = o.newBests.length && period === 'week' ? `<div class="hint">🔥 Kỷ lục tuần mới: ${o.newBests.map(esc).join(', ')}</div>` : '';
    box.innerHTML = `<div class="online-head"><div class="section-label">🌍 ${l.icon} ${l.name}</div>${periodSeg('seg-online', period)}</div>` +
      boardRows(top, empty) + nb + note + weekNote + tempNote +
      `<button id="btn-open-board" class="btn ghost small block">🏆 Xem bảng xếp hạng đầy đủ</button>`;
    box.querySelector('#seg-online').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      state.onlinePeriod = b.dataset.period; DF.audio.sfx.click(); renderOnlineBox();
    });
    box.querySelector('#btn-open-board').addEventListener('click', () => openBoard(l.id, period, 'results'));
  }

  /* ---- Màn Xếp hạng ---- */
  function openBoard(board = 'total', period = state.onlinePeriod, back = 'home') {
    state.boardSel = { board, period, back };
    renderBoardControls();
    show('board');
    loadBoard();
  }
  function renderBoardControls() {
    const sel = state.boardSel;
    $('#board-period').innerHTML = periodSeg('seg-board', sel.period);
    $('#seg-board').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      sel.period = b.dataset.period; state.onlinePeriod = sel.period; DF.audio.sfx.click(); renderBoardControls(); loadBoard();
    });
    const pick = $('#board-pick');
    pick.innerHTML = `<option value="total">🏆 Tổng ${DF.LEVELS.length} màn</option>` + DF.LEVELS.map(l => `<option value="${l.id}">${l.icon} Màn ${l.order}: ${l.name}</option>`).join('');
    pick.value = sel.board;
  }
  async function loadBoard() {
    const sel = state.boardSel, list = $('#board-list');
    if (!DF.api.available) { list.innerHTML = '<div class="subtitle" style="margin:0">Cần kết nối máy chủ để xem bảng xếp hạng chung.</div>'; return; }
    list.innerHTML = '<div class="subtitle" style="margin:0">Đang tải...</div>';
    const want = `${sel.board}|${sel.period}`;
    const r = await DF.api.top(sel.board, sel.period);
    if (`${state.boardSel.board}|${state.boardSel.period}` !== want) return; // người chơi đã đổi lựa chọn
    if (!r) { list.innerHTML = '<div class="subtitle" style="margin:0">Không kết nối được máy chủ.</div>'; return; }
    const isTotal = sel.board === 'total';
    const unit = isTotal ? `tổng số ống ở ${DF.LEVELS.length} màn` : 'số ống';
    list.innerHTML = boardRows(r.top, sel.period === 'week' ? 'Tuần này chưa có ai. Chơi một vòng để mở hàng!' : 'Chưa có ai. Chơi một vòng để mở hàng!') +
      `<div class="hint muted">Điểm = ${unit}.${sel.period === 'week' && r.resetsAt ? ` Bảng tuần reset sau ${untilReset(r.resetsAt)} (0h thứ Hai).` : ''}</div>` +
      (DF.api.store === 'memory' ? '<div class="hint muted">Bảng tạm thời, sẽ xoá khi máy chủ khởi động lại.</div>' : '');
  }

  /** Biểu đồ tiến bộ: mỗi đường là một tên người chơi, trục ngang là thứ tự vòng (chung cho mọi đường). Bỏ vòng bot. */
  function historyChart(history) {
    const palette = ['#3b82f6', '#ef4444', '#22c55e', '#a855f7', '#f59e0b', '#06b6d4'];
    const rounds = history.filter(m => !m.bots);
    const counts = new Map();
    rounds.forEach(m => m.results.forEach(r => { if (typeof r.name === 'string') counts.set(r.name, (counts.get(r.name) || 0) + 1); }));
    // Tối đa 6 người chơi nhiều nhất để biểu đồ không rối
    const names = [...counts].sort((a, b) => b[1] - a[1]).slice(0, palette.length).map(([name]) => name);
    if (!names.length) return '<div class="subtitle" style="margin:0">Chưa có dữ liệu để vẽ biểu đồ (vòng bot không tính).</div>';

    const n = rounds.length;
    const series = names.map((name, ci) => ({
      name, color: palette[ci],
      points: rounds.map((m, i) => {
        const r = m.results.find(x => x.name === name);
        return r ? { i, at: Number.isFinite(m.at) ? m.at : null, score: Number.isInteger(r.score) && r.score >= 0 ? r.score : 0 } : null;
      }).filter(Boolean)
    }));
    const maxScore = Math.max(1, ...series.flatMap(s => s.points.map(p => p.score)));
    const x = i => n === 1 ? 180 : 28 + i * 304 / (n - 1);
    const y = score => 130 - score * 108 / maxScore;
    const lines = series.map(s => {
      const pts = s.points.map(p => `${x(p.i)},${y(p.score)}`).join(' ');
      const dots = s.points.map(p => {
        const date = p.at == null ? 'Không rõ ngày' : new Date(p.at).toLocaleDateString('vi-VN');
        return `<circle cx="${x(p.i)}" cy="${y(p.score)}" r="3" fill="${s.color}"><title>${esc(s.name)} · ${esc(date)} · ${p.score} ống</title></circle>`;
      }).join('');
      return `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2"/>${dots}`;
    }).join('');
    const legend = series.map(s => `<span style="color:${s.color}">● ${esc(s.name)}</span>`).join(' · ');
    return `<div class="section-label">Số ống từng người qua các vòng</div>` +
      `<svg viewBox="0 0 360 150" role="img" aria-label="Biểu đồ số ống của từng người theo vòng" style="width:100%;height:auto">` +
      `<line x1="28" y1="130" x2="340" y2="130" stroke="#64748b"/><line x1="28" y1="22" x2="28" y2="130" stroke="#64748b"/>` +
      `<text x="2" y="25" fill="#94a3b8" font-size="10">${maxScore}</text><text x="16" y="133" fill="#94a3b8" font-size="10">0</text>${lines}</svg>` +
      `<div class="hint muted">Trục ngang: các vòng theo thứ tự thời gian. Vòng bot không tính.</div>` +
      `<div class="hint">${legend}</div>`;
  }

  function renderHistory() {
    const history = DF.storage.getMatchHistory().filter(m =>
      m && typeof m === 'object' && DF.LEVELS.some(l => l.id === m.level) &&
      Array.isArray(m.results) && m.results.every(r => r && typeof r === 'object')
    );
    const pick = $('#history-level');
    pick.innerHTML = `<option value="all">Tất cả màn</option>` +
      DF.LEVELS.map(l => `<option value="${l.id}">${l.icon} ${l.name}</option>`).join('');
    if (state.historyLevel !== 'all' && !DF.LEVELS.some(l => l.id === state.historyLevel)) state.historyLevel = 'all';
    pick.value = state.historyLevel;

    const filtered = history.filter(m => state.historyLevel === 'all' || m.level === state.historyLevel);
    $('#history-chart').innerHTML = historyChart(filtered);
    const list = $('#history-list');
    if (!filtered.length) {
      list.innerHTML = '<div class="subtitle">Chưa có vòng nào trong lịch sử. Chơi một ván để bắt đầu!</div>';
      return;
    }
    const reasons = DEATH_NAMES;
    list.innerHTML = filtered.slice().reverse().map(match => {
      const level = DF.LEVELS.find(l => l.id === match.level);
      const date = Number.isFinite(match.at) ? new Date(match.at).toLocaleString('vi-VN') : 'Không rõ thời gian';
      const players = match.results.filter(r => r && typeof r === 'object').map(r => {
        const score = Number.isInteger(r.score) && r.score >= 0 ? r.score : 0;
        const name = esc(typeof r.name === 'string' ? r.name : 'Người chơi');
        const place = Number.isInteger(r.place) && r.place > 0 ? ` · hạng ${r.place}` : '';
        const reason = reasons[r.reason] || 'không rõ';
        const deathAt = Number.isInteger(r.deathAt) ? ` · chết ở ${r.deathAt} ống` : '';
        return `${name}: ${score} ống${place} · ${reason}${deathAt}`;
      }).join('<br>');
      return `<div class="online" style="margin-bottom:8px"><strong>${level.icon} ${level.name}</strong>` +
        `${match.bots ? ' · 🤖 Bot' : ''}<div class="hint muted">${esc(date)}</div><div class="hint">${players || 'Không có kết quả người chơi'}</div></div>`;
    }).join('');
  }

  /* ---- Thống kê độ khó (gỡ lỗi, ?screen=stats) ---- */
  async function renderStats() {
    const list = $('#stats-list');
    if (!DF.api.available) { list.innerHTML = '<div class="subtitle" style="margin:0">Cần kết nối máy chủ để xem thống kê.</div>'; return; }
    list.innerHTML = '<div class="subtitle" style="margin:0">Đang tải...</div>';
    const r = await DF.api.stats();
    if (!r || !r.stats) { list.innerHTML = '<div class="subtitle" style="margin:0">Không kết nối được máy chủ.</div>'; return; }
    list.innerHTML = DF.LEVELS.map(l => {
      const s = r.stats[l.id] || { plays: 0, reasons: {}, pipes: {} };
      const deaths = Object.entries(s.reasons).filter(([k]) => k !== 'alive').reduce((a, [, v]) => a + v, 0);
      const reasons = Object.entries(s.reasons).sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${DEATH_NAMES[k] || esc(k)} ${v}`).join(' · ');
      const early = ['0', '1', '2'].reduce((a, k) => a + (s.pipes[k] || 0), 0);
      const worst = Object.entries(s.pipes).sort((a, b) => b[1] - a[1])[0];
      return `<div class="online" style="margin-bottom:8px"><strong>${l.icon} ${l.order}. ${l.name}</strong> · ${s.plays} vòng` +
        `<div class="hint">${reasons || 'Chưa có dữ liệu'}</div>` +
        (deaths ? `<div class="hint muted">Chết trước ống 3: ${Math.round(early * 100 / deaths)}% · chết nhiều nhất ở ống ${esc(worst[0])} (${worst[1]})</div>` : '') +
        `</div>`;
    }).join('');
  }

  function renderResults(results, cleared, newBest, teams = null) {
    const top = results.filter(r => r.place === 1);
    const multi = results.length > 1;
    const title = $('#results-title');
    const topTeams = teams ? teams.filter(t => t.place === 1) : [];
    if (teams) title.textContent = topTeams.length === 1 ? `👥 ${TEAM_NAMES[topTeams[0].team]} thắng!` : 'Hai đội hoà!';
    else if (!multi) title.innerHTML = `Bạn đạt <span style="color:var(--accent)">${results[0].score}</span> ống`;
    else if (top.length === 1) { title.innerHTML = `<span style="color:${top[0].color}">${top[0].name}</span> thắng!`; }
    else title.textContent = 'Hoà nhau!';
    const badges = $('#results-badges');
    badges.innerHTML = '';
    if (cleared) badges.appendChild(el('span', 'badge', '✔ Qua màn'));
    if (newBest) badges.appendChild(el('span', 'badge warn', '🏆 Kỷ lục mới'));
    const rank = $('#results-rank');
    rank.innerHTML = '';
    const medals = ['🥇', '🥈', '🥉', '4'];
    results.forEach(r => {
      const prof = state.profiles[r.slot];
      const row = el('div', 'rk' + (r.place === 1 ? ' first' : ''));
      row.style.setProperty('--c', r.color);
      row.innerHTML = `<span class="pl">${medals[r.place - 1] || r.place}</span>${avatarHtml(prof)}<span class="nm">${r.name}<div class="wins">${multi ? `thắng ${state.series.wins[r.slot]}/${state.series.rounds} vòng` : ''}</div></span><span class="sc">${r.score} 🟢</span>`;
      rank.appendChild(row);
    });
    const next = DF.nextLevel(state.level.id);
    const btnNext = $('#btn-next-level');
    const t = state.tournament;
    btnNext.classList.toggle('hidden', !!t || !(next && isUnlocked(next)));
    if (next) btnNext.textContent = `Màn tiếp: ${next.icon} ${next.name}`;
    $('#btn-again').classList.toggle('hidden', !!t);
    $('#btn-change-level').classList.toggle('hidden', !!t);
    $('#btn-tour-next').classList.toggle('hidden', !t);
    const tourBox = $('#results-tour');
    tourBox.classList.toggle('hidden', !t && !teams);
    if (teams) {
      tourBox.innerHTML = `<div class="section-label">👥 Kết quả đội</div>` + teams.map(tm =>
        `<div class="srow"><span>${tm.place === 1 ? '🏆' : '·'} ${TEAM_NAMES[tm.team]}: ${tm.members.map(s => esc(state.profiles[s].name)).join(' + ')}</span><span class="w">${tm.score} ống</span></div>`).join('');
    }
    if (t) {
      const last = t.index + 1 >= t.levels.length;
      const standings = activeProfiles().map(p => ({ p, pts: t.points[p.slot] })).sort((a, b) => b.pts - a.pts);
      tourBox.innerHTML = `<div class="section-label">🏆 Giải đấu · vòng ${t.index + 1}/${t.levels.length}</div>` +
        standings.map((s, i) => `<div class="srow" style="--c:${s.p.color}"><span class="dot"></span>${i + 1}. ${s.p.name}<span class="w">${s.pts} đ</span></div>`).join('');
      if (last) {
        const champ = standings[0];
        const tie = standings.length > 1 && standings[1].pts === champ.pts;
        title.innerHTML = tie ? '🏆 Chung cuộc: hoà!' : `🏆 Vô địch: <span style="color:${champ.p.color}">${champ.p.name}</span>`;
        $('#btn-tour-next').textContent = '🏠 Kết thúc giải · về trang chủ';
      } else {
        const nl = t.levels[t.index + 1];
        $('#btn-tour-next').textContent = `Vòng ${t.index + 2}: ${nl.icon} ${nl.name} (Enter)`;
      }
    }
    $('#btn-tour-next').onclick = tournamentNext;
    $('#btn-share').onclick = () => shareResult(results);
  }

  /* ---- Ảnh kết quả ---- */
  function shareResult(results) {
    const c = document.createElement('canvas');
    c.width = 720; c.height = 480;
    const g = c.getContext('2d');
    const l = state.level;
    const grad = g.createLinearGradient(0, 0, 0, 480);
    grad.addColorStop(0, l.theme.sky[0]); grad.addColorStop(1, l.theme.sky[1]);
    g.fillStyle = grad; g.fillRect(0, 0, 720, 480);
    g.fillStyle = 'rgba(10,12,30,0.6)'; g.fillRect(24, 24, 672, 432);
    g.textAlign = 'center'; g.fillStyle = '#fff';
    g.font = '900 40px "Segoe UI", system-ui, sans-serif'; g.fillText('DUAL FACE', 360, 72);
    g.font = '700 20px "Segoe UI", system-ui, sans-serif'; g.fillStyle = '#ffd166';
    g.fillText(`${l.icon} Màn ${l.order}: ${l.name}` + (state.tournament ? ` · Giải đấu vòng ${state.tournament.index + 1}` : ''), 360, 104);
    const top = results[0];
    const prof = state.profiles[top.slot];
    const drawFace = (pr, x, y, r) => {
      g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.closePath(); g.fillStyle = '#ffe9c7'; g.fill(); g.clip();
      if (pr.img) g.drawImage(pr.img, x - r, y - r, r * 2, r * 2);
      else { g.font = `${Math.floor(r * 1.3)}px system-ui, "Segoe UI Emoji", sans-serif`; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(pr.emoji, x, y + 2); g.textBaseline = 'alphabetic'; }
      g.restore(); g.lineWidth = 6; g.strokeStyle = pr.color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
    };
    drawFace(prof, 200, 260, 90);
    g.font = '60px system-ui, "Segoe UI Emoji", sans-serif'; g.fillStyle = '#fff'; g.fillText('👑', 200, 150);
    g.font = '900 30px "Segoe UI", system-ui, sans-serif'; g.fillStyle = top.color; g.fillText(top.name, 200, 395);
    g.font = '700 18px "Segoe UI", system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(results.length > 1 ? 'THẮNG VÒNG NÀY' : `${top.score} ỐNG`, 200, 422);
    g.textAlign = 'left';
    results.forEach((r, i) => {
      const y = 170 + i * 68, pr = state.profiles[r.slot];
      drawFace(pr, 380, y, 24);
      g.font = '800 22px "Segoe UI", system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(`${i + 1}. ${r.name}`, 418, y + 8);
      g.textAlign = 'right'; g.fillStyle = '#ffd166'; g.fillText(`${r.score} 🟢`, 672, y + 8); g.textAlign = 'left';
    });
    g.font = '14px "Segoe UI", system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.7)'; g.textAlign = 'center';
    g.fillText(new Date().toLocaleString('vi-VN'), 360, 444);
    c.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], `dualface-${l.id}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Dual Face' }); return; } catch (e) { /* người dùng huỷ → tải về */ }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('💾 Đã lưu ảnh kết quả');
    }, 'image/png');
  }

  /* ---- Bảng bên ---- */
  function renderSide() {
    const s = $('#side-series');
    if (!s) return;
    s.innerHTML = '';
    activeProfiles().forEach(p => {
      const r = el('div', 'srow');
      r.style.setProperty('--c', p.color);
      r.innerHTML = `<span class="dot"></span>${p.name}<span class="w">${state.series.wins[p.slot]}</span>`;
      s.appendChild(r);
    });
    $('#side-keys').innerHTML = state.profiles.map(p => `P${p.slot + 1} <kbd>${esc(DF.input.label(p.slot))}</kbd>`).join('<br>');
    const rec = DF.storage.getRecords();
    const list = $('#side-records');
    list.innerHTML = DF.LEVELS.map(l => { const r = rec[l.id]; return `<div class="srow"><span>${l.icon} ${l.name}</span><span class="w">${r ? `${r.best} <small style="color:var(--muted)">${r.by}</small>` : '–'}</span></div>`; }).join('');
  }

  /* ---- Camera ---- */
  async function openCamera(slot) {
    state.camSlot = slot;
    const p = state.profiles[slot];
    $('#cam-title').textContent = `📷 Chụp mặt: ${p.name}`;
    $('#cam-title').style.color = p.color;
    $('#cam-error').textContent = '';
    $('#btn-capture').disabled = true;
    show('camera');
    try {
      await DF.camera.open($('#cam-video'));
      $('#btn-capture').disabled = false;
      $('#btn-capture').focus();
    } catch (err) {
      $('#cam-error').textContent = 'Không mở được camera (' + (err && err.name === 'NotAllowedError' ? 'bạn chưa cấp quyền' : (err.message || 'lỗi')) + '). Bạn vẫn có thể chơi bằng biểu tượng.';
    }
  }
  function capture() {
    const v = $('#cam-video');
    const data = DF.camera.capture(v, 128, 0.6);
    if (!data) { $('#cam-error').textContent = 'Camera chưa sẵn sàng, thử lại nhé.'; return; }
    const flash = $('#cam-flash'); flash.style.opacity = 1; setTimeout(() => flash.style.opacity = 0, 120);
    DF.audio.sfx.score();
    const p = state.profiles[state.camSlot];
    p.face = data;
    DF.camera.load(data).then(img => { p.img = img; saveProfiles(); renderHome(); });
    // chụp xong tự chuyển sang người kế tiếp (nếu còn) để nhanh gọn
    const nextSlot = state.camSlot + 1;
    if (nextSlot < state.settings.playerCount && !state.profiles[nextSlot].face) { openCamera(nextSlot); }
    else { show('home'); renderHome(); }
  }

  function openEmoji(slot) {
    state.camSlot = slot;
    const g = $('#emoji-grid');
    g.innerHTML = '';
    EMOJIS.forEach(e => {
      const b = el('button', '', e);
      b.addEventListener('click', () => { const p = state.profiles[slot]; p.emoji = e; p.face = null; p.img = null; saveProfiles(); renderHome(); show('home'); });
      g.appendChild(b);
    });
    show('emoji');
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ------------------------------------------------------------------ */
  /* Vòng lặp                                                            */
  /* ------------------------------------------------------------------ */
  const STEP = 1000 / 60;
  let acc = 0, last = performance.now();
  const noInput = { pressed: () => 0 };

  function ensureDemo() {
    if (state.demo && !state.demo.over) return;
    const lvl = state.level || DF.LEVELS[Math.floor(Math.random() * 3)];
    state.demo = new DF.Flappy(lvl, [{ slot: 0, name: 'Bot A', color: COLORS[0], emoji: '🤖', bot: true }, { slot: 1, name: 'Bot B', color: COLORS[1], emoji: '👾', bot: true }], {});
    state.demo.started = true;
  }

  function frame(now) {
    acc += Math.min(250, now - last); last = now;
    if (state.screen === 'playing') DF.input.pollGamepads();
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      if (state.screen === 'playing' && state.game) { state.game.update(DF.input); }
      else if (state.screen !== 'pause' && state.screen !== 'results') { ensureDemo(); state.demo.update(noInput); }
      DF.input.flush();
      acc -= STEP; steps++;
    }
    const g = (state.screen === 'playing' || state.screen === 'pause' || state.screen === 'results') && state.game ? state.game : state.demo;
    if (g) g.draw(ctx, now);
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ */
  /* Sự kiện UI                                                          */
  /* ------------------------------------------------------------------ */
  function bind() {
    $('#seg-count').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      cancelKeyCapture(); state.settings.playerCount = +b.dataset.n; saveSettings(); DF.audio.sfx.click(); renderHome();
    });
    $('#btn-go-levels').addEventListener('click', () => { DF.audio.unlock(); DF.audio.sfx.click(); renderLevels(); show('levels'); });
    $('#btn-quick').addEventListener('click', () => { DF.audio.unlock(); state.level = state.level || DF.LEVELS[0]; renderReady(); show('ready'); });
    $('#btn-help').addEventListener('click', () => show('help'));
    $('#btn-board').addEventListener('click', () => { DF.audio.unlock(); DF.audio.sfx.click(); openBoard('total', state.onlinePeriod, 'home'); });
    $('#btn-history').addEventListener('click', () => { state.historyLevel = 'all'; renderHistory(); show('history'); });
    $('#history-level').addEventListener('change', e => { state.historyLevel = e.target.value; renderHistory(); });
    $('#btn-history-back').addEventListener('click', () => { renderHome(); show('home'); });
    $('#btn-stats-back').addEventListener('click', () => { renderHome(); show('home'); });
    $('#board-pick').addEventListener('change', e => { state.boardSel.board = e.target.value; DF.audio.sfx.click(); loadBoard(); });
    $('#btn-board-back').addEventListener('click', () => { const back = state.boardSel.back; if (back === 'home') renderHome(); show(back); });
    $('#btn-help-close').addEventListener('click', () => show('home'));
    $('#opt-unlock').addEventListener('change', e => { state.settings.unlockAll = e.target.checked; saveSettings(); });
    $('#btn-sound').addEventListener('click', () => { const m = DF.audio.toggle(); state.settings.sound = !m; saveSettings(); $('#btn-sound').textContent = m ? '🔇' : '🔊'; });
    $('#btn-full').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    });
    $('#btn-levels-back').addEventListener('click', () => show('home'));
    $('#btn-ready-back').addEventListener('click', () => { renderLevels(); show('levels'); });
    $('#btn-start').addEventListener('click', () => state.mode === 'tour' ? startTournament(false) : startRound(false));
    $('#seg-mode').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      state.mode = b.dataset.mode; DF.audio.sfx.click(); renderReady();
    });
    $('#btn-resume').addEventListener('click', resume);
    $('#btn-restart').addEventListener('click', () => startRound(false));
    $('#btn-quit').addEventListener('click', () => { state.game = null; state.tournament = null; renderHome(); show('home'); });
    $('#btn-again').addEventListener('click', () => startRound(false));
    $('#btn-next-level').addEventListener('click', () => { state.level = DF.nextLevel(state.level.id) || state.level; startRound(false); });
    $('#btn-change-level').addEventListener('click', () => { state.tournament = null; renderLevels(); show('levels'); });
    $('#btn-home').addEventListener('click', () => { state.game = null; state.tournament = null; renderHome(); show('home'); });
    $('#btn-capture').addEventListener('click', capture);
    $('#btn-cam-cancel').addEventListener('click', () => { show('home'); renderHome(); });
    $('#btn-emoji-cancel').addEventListener('click', () => show('home'));

    root.addEventListener('keydown', e => {
      if (captureKey(e)) return;
      // P chỉ tạm dừng khi không phải phím nhảy của người đang chơi (mặc định người 3 nhảy bằng I / P)
      if (e.code === 'Escape' || (e.code === 'KeyP' && state.screen === 'playing' && DF.input.slotOf('KeyP') < 0)) {
        if (state.screen === 'playing') { e.preventDefault(); pause(); }
        else if (state.screen === 'pause') { e.preventDefault(); resume(); }
        else if (state.screen === 'camera' || state.screen === 'emoji' || state.screen === 'help') { show('home'); renderHome(); }
        else if (state.screen === 'board') { const back = state.boardSel.back; if (back === 'home') renderHome(); show(back); }
        else if (state.screen === 'history' || state.screen === 'stats') { renderHome(); show('home'); }
        return;
      }
      if (state.screen === 'camera' && (e.code === 'Space' || e.code === 'Enter') && !$('#btn-capture').disabled) { e.preventDefault(); capture(); }
      if (state.screen === 'results' && e.code === 'Enter') { e.preventDefault(); if (state.tournament) tournamentNext(); else startRound(false); }
    });
    root.addEventListener('blur', () => { if (state.screen === 'playing') pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && state.screen === 'playing') pause(); });
    root.addEventListener('resize', resize);
  }

  async function init() {
    DF.audio.setMuted(!state.settings.sound);
    DF.api.health().then(h => {
      const b = $('#online-badge');
      b.classList.toggle('hidden', !h);
      $('#btn-board').classList.toggle('hidden', !h);
      if (h && h.store === 'memory') {
        b.textContent = '🌍 Online · tạm';
        b.title = 'Bảng xếp hạng chung đang ở chế độ tạm: sẽ xoá khi máy chủ khởi động lại. Chỉ gửi tên, biểu tượng và số ống.';
      }
    });
    DF.input.attach(stage);
    DF.input.loadKeys(state.settings.keys);
    DF.input.setPlayerCount(state.settings.playerCount);
    await loadProfiles();
    unlockFromRecords();
    bind();
    renderHome();
    resize();
    show('home');
    requestAnimationFrame(frame);

    // Tham số gỡ lỗi / chụp ảnh tự động: ?level=cave&bots=1&screen=levels
    const q = new URLSearchParams(location.search);
    if (q.get('level')) state.level = DF.levelById(q.get('level')) || DF.LEVELS[0];
    if (q.get('players')) { state.settings.playerCount = Math.max(1, Math.min(4, +q.get('players'))); renderHome(); }
    if (q.get('mode') === 'team' && state.settings.playerCount === 4) state.mode = 'team';
    if (q.get('screen') === 'board') openBoard(q.get('board') || 'total', q.get('period') || 'week');
    else if (q.get('screen')) { if (q.get('screen') === 'levels') renderLevels(); if (q.get('screen') === 'ready') renderReady(); if (q.get('screen') === 'history') renderHistory(); show(q.get('screen')); }
    if (q.get('screen') === 'stats') DF.api.health().then(() => renderStats());
    if (q.get('bots')) (q.get('tour') ? startTournament(true, DF.levelById(q.get('tour')) ? q.get('tour') : null) : startRound(true));
  }

  DF.app = { state, startRound, startTournament, tournamentNext, show, toast };
  init();
})(window);
