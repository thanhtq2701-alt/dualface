/* DualFace - ứng dụng: máy trạng thái màn hình, vòng lặp, HUD, camera, lưu trữ */
(function (root) {
  'use strict';
  const DF = root.DF;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tr = DF.i18n.t;               // dịch câu tiếng Việt sang ngôn ngữ đang chọn
  const lv = l => DF.i18n.level(l);   // {name, tagline, tips} của màn theo ngôn ngữ
  const who = name => DF.i18n.playerName(name);
  const T = DF.tournament;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  const COLORS = ['#3b82f6', '#ef4444', '#22c55e', '#a855f7'];
  const EMOJIS = DF.util.EMOJIS;
  const DEFAULT_NAMES = ['Bạn 1', 'Bạn 2', 'Bạn 3', 'Bạn 4'];
  // Hai bảng dưới là khoá dịch: luôn dùng qua tr()
  const TEAM_NAMES = ['Đội A', 'Đội B'];
  const DEATH_NAMES = { pipe: 'ống', ground: 'mặt đất', ceiling: 'trần', icicle: 'nhũ băng', fire: 'cầu lửa', hazard: 'chướng ngại', alive: 'còn sống' };
  // Biển dẫn về Thanh's City ở cuối trang chủ. Đây là danh sách duy nhất trong mã; sau này thay bằng danh sách chung của thành phố.
  // Tên thành phố, công trình và sản phẩm không dịch. Đổi tên, địa chỉ hay thứ tự thì báo Thanh trước (xem CLAUDE.md).
  const CITY_SIGN = {
    city: "Thanh's City",
    place: 'Cầu tàu vui chơi',
    url: 'https://thanhcity.onrender.com/#khu-vui-choi',
    others: [
      { name: 'Cờ Chill', url: 'https://cochill.vn/' },
      { name: 'Science Lab', url: 'https://science-phenomenons.onrender.com/' },
      { name: 'Combina', url: 'https://combina-m17o.onrender.com/' },
      { name: 'Quote Sim', url: 'https://quote-sim.onrender.com/' },
      { name: 'The Oval', url: 'https://fleet-council.onrender.com/' }
    ]
  };
  // Logo thành phố, giữ y nguyên như các repo khác
  const CITY_LOGO = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><defs><linearGradient id="tc-logo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#36CFC0"/><stop offset="1" stop-color="#2A66D9"/></linearGradient></defs><rect width="48" height="48" rx="12" fill="url(#tc-logo)"/><circle cx="31.5" cy="16.5" r="6" fill="#FFC65A"/><path d="M10 36V26h6v10M18 36V19.5h7V36M27 36V24h6v12M35 36v-7h4.5v7" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M8 36h32" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>';

  const state = {
    screen: 'home',
    settings: DF.storage.getSettings(),
    profiles: [],
    level: null,
    game: null,
    demo: null,
    series: { wins: [0, 0, 0, 0], rounds: 0 },
    mode: 'single',            // 'single' | 'tour'
    tournament: null,          // xem core/tournament.js: người chơi = slot, vòng = id màn
    camSlot: -1,
    onlinePeriod: 'week',       // màn kết quả & màn Xếp hạng nhớ lựa chọn tuần/mọi lúc
    online: null,               // dữ liệu bảng online của vòng vừa chơi
    boardSel: { board: 'total', period: 'week', back: 'home' },
    historyLevel: 'all',
    keyCapture: null,           // slot đang chờ nhấn phím nhảy mới
    lastResults: null,
    countdownTimer: null,
    counting: false             // đang đếm 3-2-1, chưa tới "BAY!"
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
      state.profiles.push({ slot: i, name: who(s.name || DEFAULT_NAMES[i]), emoji: s.emoji || EMOJIS[i], face: s.face || null, img: null, color: COLORS[i] });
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
    syncMusic();
    if (name === 'camera') return;
    DF.camera.stop();   // cả khi camera còn đang chờ quyền
  }

  /* ---- Ngôn ngữ ---- */
  function applyLang(lang) {
    DF.i18n.setLang(lang);
    state.settings.lang = DF.i18n.lang;
    DF.i18n.applyPage(document);
    state.profiles.forEach(p => { p.name = who(p.name); });
    const b = $('#btn-lang');
    b.lang = DF.i18n.other;
    b.textContent = DF.i18n.other === 'en' ? 'English' : 'Tiếng Việt';
    renderOnlineBadge();
    renderSoundButton();
    renderCitySign();
    document.documentElement.classList.remove('loading');   // giờ mới cho hiện chữ, xem style.css
  }
  /** Biển dẫn về thành phố: chỉ là liên kết mở tab mới, không gọi mạng, không lưu gì. */
  function renderCitySign() {
    const c = CITY_SIGN;
    const link = (url, html, cls = '') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${html}</a>`;
    $('#city-sign').innerHTML =
      `<div>${link(c.url, CITY_LOGO + `<span>${tr('Một công trình của {city} · {place}', { city: esc(c.city), place: esc(c.place) })}</span>`, 'home')}</div>` +
      `<div class="others"><span>${tr('Trong {city} còn có:', { city: esc(c.city) })}</span>` +
      c.others.map(p => link(p.url, esc(p.name))).join('') + '</div>';
  }
  function switchLang() {
    applyLang(DF.i18n.other); saveSettings(); renderHome();
    // Bỏ ?lang= để tải lại trang không đổi ngược ngôn ngữ vừa chọn
    const u = new URL(location.href);
    if (!u.searchParams.has('lang')) return;
    u.searchParams.delete('lang');
    try { history.replaceState(null, '', u.href); } catch (e) { /* file:// không cho đổi URL */ }
  }
  function renderOnlineBadge() {
    if (DF.api.store !== 'memory') return;
    const b = $('#online-badge');
    b.textContent = tr('🌍 Online · tạm');
    b.title = tr('Bảng xếp hạng chung đang ở chế độ tạm: sẽ xoá khi máy chủ khởi động lại. Chỉ gửi tên, biểu tượng và số ống.');
  }

  /* ---- Âm thanh: nút 🔊 xoay vòng nhạc + tiếng động → chỉ tiếng động → tắt ---- */
  function soundMode() { return !state.settings.sound ? 'off' : state.settings.music !== false ? 'all' : 'sfx'; }
  function renderSoundButton() {
    const m = soundMode(), b = $('#btn-sound');
    const label = m === 'all' ? tr('Nhạc và tiếng động đang bật. Bấm để chỉ giữ tiếng động.')
      : m === 'sfx' ? tr('Chỉ có tiếng động, không có nhạc. Bấm để tắt hết.') : tr('Đang tắt tiếng. Bấm để bật nhạc và tiếng động.');
    b.textContent = { all: '🎵', sfx: '🔊', off: '🔇' }[m];
    b.title = label; b.setAttribute('aria-label', label);
  }
  function cycleSound() {
    const next = { all: 'sfx', sfx: 'off', off: 'all' }[soundMode()];
    state.settings.sound = next !== 'off'; state.settings.music = next === 'all';
    DF.audio.setMuted(!state.settings.sound); DF.audio.music.setEnabled(state.settings.music);
    saveSettings(); renderSoundButton(); DF.audio.unlock();
  }
  /** Nhạc theo màn hình: menu một kiểu; từ lúc chọn màn tới kết quả là nhạc của màn đó; tạm dừng thì nhỏ lại. */
  function syncMusic() {
    const s = state.screen, inLevel = state.level && ['ready', 'playing', 'pause', 'results'].includes(s);
    DF.audio.music.play(inLevel ? state.level.music : 'menu');
    DF.audio.music.setLevel(s === 'pause' ? 0.3 : s === 'results' ? 0.6 : 1);
  }

  function avatarHtml(p, cls = 'ava') {
    return p.face ? `<span class="${cls}"><img src="${esc(p.face)}" alt=""></span>` : `<span class="${cls}">${esc(p.emoji)}</span>`;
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
        <button class="ava-big" title="${tr('Chụp mặt bằng webcam')}" aria-label="${tr('Chụp mặt cho {name}', { name: esc(p.name) })}">
          ${p.face ? `<img src="${esc(p.face)}" alt="">` : esc(p.emoji)}<span class="cam">📷</span>
        </button>
        <input type="text" maxlength="10" value="${esc(p.name)}" aria-label="${tr('Tên người chơi {n}', { n: p.slot + 1 })}">
        <button class="key${state.keyCapture === p.slot ? ' wait' : ''}" data-act="key" title="${tr('Bấm rồi nhấn phím mới để đổi phím nhảy')}" aria-label="${tr('Đổi phím nhảy của {name}', { name: esc(p.name) })}">
          ${keyLabel(p.slot)}</button>
        <div class="mini">
          <button data-act="emoji" title="${tr('Chọn biểu tượng thay cho mặt')}">😀 Icon</button>
          ${p.face ? `<button data-act="clear" title="${tr('Bỏ ảnh mặt')}">${tr('✖ Ảnh')}</button>` : ''}
          ${DF.input.isCustom(p.slot) ? `<button data-act="keyreset" title="${tr('Dùng lại phím mặc định')}">${tr('↺ Phím')}</button>` : ''}
        </div>`;
      card.querySelector('.ava-big').addEventListener('click', () => openCamera(p.slot));
      card.querySelector('input').addEventListener('change', e => { p.name = e.target.value.trim() || who(DEFAULT_NAMES[p.slot]); e.target.value = p.name; saveProfiles(); });
      card.querySelector('[data-act=emoji]').addEventListener('click', () => openEmoji(p.slot));
      const clear = card.querySelector('[data-act=clear]');
      if (clear) clear.addEventListener('click', () => { p.face = null; p.img = null; saveProfiles(); renderHome(); });
      card.querySelector('[data-act=key]').addEventListener('click', () => { state.keyCapture = state.keyCapture === p.slot ? null : p.slot; renderHome(); focusKeyButton(p.slot); });
      const reset = card.querySelector('[data-act=keyreset]');
      if (reset) reset.addEventListener('click', () => { setJumpKey(p.slot, null); toast(tr('↺ {name} dùng lại phím mặc định', { name: p.name })); });
      box.appendChild(card);
    });
    $('#opt-unlock').checked = !!state.settings.unlockAll;
    renderSoundButton();
    renderSide();
  }

  /* ---- Đổi phím nhảy ---- */
  function keyLabel(slot) {
    return state.keyCapture === slot ? tr('Nhấn phím mới… (Esc huỷ)') : `⌨️ <kbd>${esc(DF.input.label(slot))}</kbd> ✏️`;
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
    if (!DF.input.canBind(e.code)) { toast(tr('Không dùng được phím {key}', { key: DF.input.keyName(e.code) })); return true; }
    const owner = DF.input.slotOf(e.code);
    setJumpKey(slot, e.code);
    const name = state.profiles[slot].name, key = DF.input.keyName(e.code);
    toast(owner >= 0 && owner !== slot ? tr('⌨️ {name}: {key} (đã lấy từ {owner})', { name, key, owner: state.profiles[owner].name }) : `⌨️ ${name}: ${key}`);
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
      b.innerHTML = `<div class="ic">${l.icon}</div><div class="nm">${l.order}. ${lv(l).name}</div>
        <div class="stars">${'★'.repeat(l.difficulty)}${'☆'.repeat(5 - l.difficulty)}</div>
        <div class="tg">${lv(l).tagline}</div>${r ? `<div class="best">🏆 ${esc(r.best)}</div>` : ''}${onlineBests[l.id] ? `<div class="best world">🌍 ${onlineBests[l.id].score} ${esc(onlineBests[l.id].name)}</div>` : ''}`;
      b.setAttribute('aria-label', `${lv(l).name}${unlocked ? '' : ` (${tr('chưa mở khoá')})`}`);
      b.disabled = !unlocked;
      b.addEventListener('click', () => { DF.audio.sfx.click(); selectLevel(l); });
      grid.appendChild(b);
    });
  }
  /** "Màn 3: Thành phố đêm" */
  function levelTitle(l) { return tr('Màn {n}: {name}', { n: l.order, name: lv(l).name }); }
  function selectLevel(l) { state.level = l; renderReady(); show('ready'); }

  /* ---- Sẵn sàng ---- */
  function renderReady() {
    const l = state.level;
    $('#ready-level').innerHTML = `<div class="ic">${l.icon}</div><div><div class="nm">${levelTitle(l)}</div><div class="tg">${lv(l).tagline} ${tr('Mục tiêu: <b>{n} ống</b>.', { n: l.goal })}</div></div>`;
    $('#ready-tip').textContent = '💡 ' + lv(l).tips;
    const c = $('#ready-controls');
    c.innerHTML = '';
    activeProfiles().forEach(p => {
      const d = el('div', 'ctl');
      d.style.setProperty('--c', p.color);
      d.innerHTML = `${avatarHtml(p)}<span class="nm">${esc(p.name)}</span><kbd>${esc(DF.input.label(p.slot))}</kbd>`;
      c.appendChild(d);
    });
    $('#ready-touch').classList.toggle('hidden', !DF.input.isTouch());
    $('#ready-touch').textContent = tr(state.settings.playerCount > 1 ? '📱 Trên màn hình cảm ứng: mỗi người chạm vào cột của mình (trái → phải).' : '📱 Chạm vào màn hình để bay.');
    const four = state.settings.playerCount === 4;
    if (state.mode === 'team' && !four) state.mode = 'single';
    $('#mode-team').classList.toggle('hidden', !four);
    $('#seg-mode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
    const note = $('#ready-tour-note');
    note.classList.toggle('hidden', state.mode === 'single');
    if (state.mode === 'tour') note.textContent = tr('🏆 Giải đấu: chơi lần lượt {levels} màn từ màn 1. Nhiều người: hạng 1 được {max} điểm, hạng cuối 1 điểm. Một người: cộng dồn số ống.', { levels: DF.LEVELS.length, max: state.settings.playerCount });
    else if (state.mode === 'team') {
      const [a1, a2, b1, b2] = state.profiles.map(p => p.name);
      note.textContent = tr('👥 {a}: {a1} + {a2} · {b}: {b1} + {b2}. Đội còn người bay cuối cùng thắng.', { a: tr(TEAM_NAMES[0]), b: tr(TEAM_NAMES[1]), a1, a2, b1, b2 });
    }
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
    $('#hud-level').textContent = tr('{level} · mục tiêu {n}', { level: `${state.level.icon} ${lv(state.level).name}`, n: state.level.goal });
    const tz = $('#touch-zones');
    tz.innerHTML = '';
    game.players.forEach(p => { const z = el('div', 'zone', tr('{name}: chạm', { name: esc(p.name) })); z.style.color = p.color; tz.appendChild(z); });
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
      if (next && DF.storage.unlock(next.id)) toast(tr('🔓 Mở khoá màn {n}: {name}', { n: next.order, name: lv(next).name }));
      else toast(tr('✔ Qua màn!'));
    }
    else if (name === 'wind' || name === 'flip' || name === 'flipSoon' || name === 'shield' || name === 'icicle') S.tick();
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
    const players = activeProfiles().map(p => p.slot), rounds = DF.LEVELS.map(l => l.id);
    state.tournament = T.create({ players, rounds, scoring: players.length > 1 ? 'place' : 'score', start: rounds.indexOf(startId) }); // startId chỉ dùng để gỡ lỗi
    state.level = DF.levelById(T.current(state.tournament));
    startRound(bots);
  }
  function tournamentNext() {
    const t = state.tournament;
    if (!t) return;
    if (!T.advance(t)) { state.tournament = null; state.game = null; renderHome(); show('home'); return; }
    state.level = DF.levelById(T.current(t));
    startRound(false);
  }

  function startRound(bots = false) {
    if (!state.level) state.level = DF.LEVELS[0];
    DF.audio.unlock();
    DF.input.setPlayerCount(state.settings.playerCount);
    state.game = new DF.Flappy(state.level, makePlayers(bots), { onEvent: onGameEvent });
    // Vé của vòng này: server chỉ nhận điểm khi đã đủ thời gian bay qua chừng ấy ống
    state.roundToken = DF.api.startRound(state.level.id, state.game.players.length);
    buildHud(state.game);
    show('playing');
    countdown(3, () => { /* game tự chờ cú nhảy đầu tiên */ });
  }

  const COUNT_MS = 550;   // mỗi nhịp 3-2-1 (cả đoạn khoảng 2 giây)
  function countdown(n, done) {
    const cd = $('#countdown');
    clearTimeout(state.countdownTimer);
    state.counting = true;
    const step = k => {
      if (k === 0) { state.counting = false; cd.innerHTML = `<span>${tr('BAY!')}</span>`; DF.audio.sfx.go(); state.countdownTimer = setTimeout(() => { cd.innerHTML = ''; done(); }, COUNT_MS - 100); return; }
      cd.innerHTML = `<span>${k}</span>`; DF.audio.sfx.tick();
      state.countdownTimer = setTimeout(() => step(k - 1), COUNT_MS);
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
    if (state.tournament) T.record(state.tournament, results.map(r => ({ id: r.slot, place: r.place, score: r.score })));
    renderResults(results, cleared, newBest, teams);
    setTimeout(() => { show('results'); DF.audio.sfx.win(); }, 300);
    renderSide();
    const savedHistory = DF.storage.addMatchHistory({
      at: Date.now(), level: l.id, playerCount: results.length,
      bots: state.game.players.some(p => p.bot),
      results: results.map(r => ({ name: r.name, score: r.score, place: r.place, reason: r.reason, deathAt: r.deathAt }))
    });
    if (!savedHistory) toast(tr('Không lưu được lịch sử trên thiết bị.'));
    if (!state.game.players.some(p => p.bot)) DF.api.recordStats(l.id, results.length, results.map(r => ({
      at: r.deathAt == null ? r.score : r.deathAt, reason: r.reason
    })));
    submitOnline(results, state.game.players.some(p => p.bot));
  }

  /* ---- Bảng xếp hạng online ---- */
  async function submitOnline(results, bots = false) {
    const roundToken = state.roundToken;
    const box = $('#results-online');
    if (!DF.api.available) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    box.innerHTML = `<div class="section-label">${tr('🌍 Bảng xếp hạng online')}</div>${muted('Đang gửi điểm...')}`;
    const l = state.level;
    let data = null;
    const unnamed = [], newBests = [];
    const token = await roundToken;
    // Vòng có bot không lên bảng (giống thống kê): để bot tự bay không phải điểm thật
    for (const r of bots ? [] : results) {
      if (r.score < 1) continue;
      const prof = state.profiles[r.slot];
      // Còn tên mặc định: chưa gửi, màn kết quả hiện ô đặt tên để gửi điểm này bằng chính vé của vòng
      if (!DF.api.canSubmit(prof.name)) { unnamed.push({ slot: r.slot, name: prof.name, score: r.score, draft: '', error: '', busy: false }); continue; }
      const res = await DF.api.submit(l.id, prof.name, r.score, prof.emoji, token);
      if (res && res.top) data = res;
      if (res && res.weekImproved) newBests.push(prof.name);
    }
    if (!data) {
      const [a, w] = await Promise.all([DF.api.top(l.id, 'all'), DF.api.top(l.id, 'week')]);
      if (a && w) data = { top: a.top, topWeek: w.top, resetsAt: w.resetsAt };
    }
    if (state.level !== l) return; // đã chuyển màn khác
    state.online = { level: l, data, unnamed, newBests, token, bots };
    renderOnlineBox();
  }

  /** Ô đặt tên ngay ở màn kết quả cho người còn tên mặc định. */
  function claimForm(u) {
    return `<form class="claim" data-slot="${u.slot}" style="--c:${state.profiles[u.slot].color}">
      <label class="hint" for="claim-${u.slot}">${tr('✏️ {name}: đặt tên riêng để điểm vòng này lên bảng.', { name: `<b>${esc(u.name)}</b>` })}</label>
      <div class="row"><input id="claim-${u.slot}" type="text" maxlength="10" autocomplete="nickname" placeholder="${esc(tr('Tên của bạn'))}" value="${esc(u.draft)}"${u.busy ? ' disabled' : ''}>
        <button class="btn small" type="submit"${u.busy ? ' disabled' : ''}>${tr(u.busy ? 'Đang gửi điểm...' : '🌍 Lên bảng')}</button></div>
      ${u.error ? `<div class="hint err" role="alert">${tr(u.error)}</div>` : ''}</form>`;
  }
  /** Slot của ô đặt tên đang được gõ (để vẽ lại khung mà không mất chỗ con trỏ). */
  function focusedClaim() {
    const f = document.activeElement && document.activeElement.closest && document.activeElement.closest('#results-online .claim');
    return f ? +f.dataset.slot : null;
  }
  /** Gửi điểm vòng vừa chơi với tên mới; tên được giữ cho các vòng sau như khi đổi ở trang chủ. */
  async function claimScore(u) {
    const o = state.online;
    if (!o || u.busy) return;
    const name = u.draft.replace(/\s+/g, ' ').trim();
    u.error = '';
    if (!name || !DF.api.canSubmit(name)) u.error = 'Tên này chưa dùng được, chọn tên khác nhé.';
    else if (activeProfiles().some(p => p.slot !== u.slot && p.name === name)) u.error = 'Tên này đã có người dùng trong vòng này.';
    if (u.error) { renderOnlineBox(u.slot); return; }
    const prof = state.profiles[u.slot];
    prof.name = name; saveProfiles(); renderSide();
    u.busy = true; renderOnlineBox();
    const res = await DF.api.submit(o.level.id, name, u.score, prof.emoji, o.token);
    u.busy = false;
    if (state.online !== o) return;   // đã sang vòng khác
    if (res && res.top) {
      o.unnamed = o.unnamed.filter(x => x !== u);
      o.data = { top: res.top, topWeek: res.topWeek, resetsAt: res.resetsAt };
      if (res.weekImproved) o.newBests.push(name);
      renderOnlineBox();
    } else {
      u.error = 'Chưa gửi được điểm. Tên đã được lưu, từ vòng sau điểm sẽ tự lên bảng.';
      renderOnlineBox(u.slot);
    }
  }

  /** Dòng thông báo mờ trong bảng. `text` là khoá dịch. */
  function muted(text) { return `<div class="subtitle" style="margin:0">${tr(text)}</div>`; }

  /** Dòng bảng xếp hạng dùng chung cho màn kết quả và màn Xếp hạng. */
  function boardRows(top, emptyMsg) {
    if (!top.length) return muted(emptyMsg);
    return top.map((t, i) => `<div class="srow${t.me ? ' me' : ''}"><span class="pos">${['🥇', '🥈', '🥉'][i] || i + 1}</span><span class="em">${esc(t.emoji || '🙂')}</span><span class="nm">${esc(t.name)}</span><span class="w">${t.score}</span></div>`).join('');
  }

  /** "còn 2 ngày 5 giờ" tới lúc bảng tuần reset. */
  function untilReset(ms) {
    const d = Math.max(0, ms - Date.now()), h = Math.floor(d / 3600000), days = Math.floor(h / 24);
    if (days > 0) return tr('{d} ngày {h} giờ', { d: days, h: h % 24 });
    if (h > 0) return tr('{h} giờ', { h });
    return tr('{m} phút', { m: Math.max(1, Math.ceil(d / 60000)) });
  }

  function periodSeg(id, period) {
    return `<div id="${id}" class="seg small" role="group" aria-label="${tr('Kỳ xếp hạng')}">
      <button data-period="week" aria-pressed="${period === 'week'}">${tr('Tuần này')}</button>
      <button data-period="all" aria-pressed="${period === 'all'}">${tr('Mọi lúc')}</button></div>`;
  }

  function tempBoardNote() {
    return DF.api.store === 'memory' ? `<div class="hint muted">${tr('Bảng tạm thời, sẽ xoá khi máy chủ khởi động lại.')}</div>` : '';
  }

  function renderOnlineBox(focusSlot = focusedClaim()) {
    const box = $('#results-online'), o = state.online;
    if (!o) return;
    const l = o.level, period = state.onlinePeriod;
    const claims = o.unnamed.map(claimForm).join('');
    const botNote = o.bots ? `<div class="hint muted">${tr('Vòng có bot không lên bảng xếp hạng.')}</div>` : '';
    if (!o.data) { box.innerHTML = `<div class="section-label">${tr('🌍 Bảng xếp hạng online')}</div>${muted('Không kết nối được máy chủ.')}`; return; }
    const tempNote = tempBoardNote();
    const top = period === 'week' ? o.data.topWeek || [] : o.data.top || [];
    const empty = o.unnamed.length ? 'Chưa có ai. Đặt tên riêng để thành người đầu tiên!' : 'Chưa có ai. Bạn là người đầu tiên!';
    const weekNote = period === 'week' && o.data.resetsAt ? `<div class="hint muted">${tr('Bảng tuần reset sau {time}.', { time: untilReset(o.data.resetsAt) })}</div>` : '';
    const nb = o.newBests.length && period === 'week' ? `<div class="hint">${tr('🔥 Kỷ lục tuần mới: {names}', { names: o.newBests.map(esc).join(', ') })}</div>` : '';
    box.innerHTML = `<div class="online-head"><div class="section-label">🌍 ${l.icon} ${lv(l).name}</div>${periodSeg('seg-online', period)}</div>` +
      boardRows(top, empty) + nb + claims + botNote + weekNote + tempNote +
      `<button id="btn-open-board" class="btn ghost small block">${tr('🏆 Xem bảng xếp hạng đầy đủ')}</button>`;
    box.querySelectorAll('.claim').forEach(f => {
      const u = o.unnamed.find(x => x.slot === +f.dataset.slot), input = f.querySelector('input');
      input.addEventListener('input', () => { u.draft = input.value; });
      f.addEventListener('submit', e => { e.preventDefault(); claimScore(u); });
    });
    const input = focusSlot != null && box.querySelector(`#claim-${focusSlot}`);
    if (input && !input.disabled) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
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
    pick.innerHTML = `<option value="total">${tr('🏆 Tổng {n} màn', { n: DF.LEVELS.length })}</option>` + DF.LEVELS.map(l => `<option value="${l.id}">${l.icon} ${levelTitle(l)}</option>`).join('');
    pick.value = sel.board;
  }
  async function loadBoard() {
    const sel = state.boardSel, list = $('#board-list');
    if (!DF.api.available) { list.innerHTML = muted('Cần kết nối máy chủ để xem bảng xếp hạng chung.'); return; }
    list.innerHTML = muted('Đang tải...');
    const want = `${sel.board}|${sel.period}`;
    const r = await DF.api.top(sel.board, sel.period);
    if (`${state.boardSel.board}|${state.boardSel.period}` !== want) return; // người chơi đã đổi lựa chọn
    if (!r) { list.innerHTML = muted('Không kết nối được máy chủ.'); return; }
    const unit = sel.board === 'total' ? tr('Điểm = tổng số ống ở {n} màn.', { n: DF.LEVELS.length }) : tr('Điểm = số ống.');
    list.innerHTML = boardRows(r.top, sel.period === 'week' ? 'Tuần này chưa có ai. Chơi một vòng để mở hàng!' : 'Chưa có ai. Chơi một vòng để mở hàng!') +
      `<div class="hint muted">${unit}${sel.period === 'week' && r.resetsAt ? ' ' + tr('Bảng tuần reset sau {time} (0h thứ Hai).', { time: untilReset(r.resetsAt) }) : ''}</div>` +
      tempBoardNote();
  }

  /** Biểu đồ tiến bộ: mỗi đường là một tên người chơi, trục ngang là thứ tự vòng (chung cho mọi đường). Bỏ vòng bot. */
  function historyChart(history) {
    const palette = ['#3b82f6', '#ef4444', '#22c55e', '#a855f7', '#f59e0b', '#06b6d4'];
    const rounds = history.filter(m => !m.bots);
    const counts = new Map();
    // who(): "Bạn 1" và "Player 1" là cùng một người chơi mặc định, gộp chung một đường
    rounds.forEach(m => m.results.forEach(r => { if (typeof r.name === 'string') counts.set(who(r.name), (counts.get(who(r.name)) || 0) + 1); }));
    // Tối đa 6 người chơi nhiều nhất để biểu đồ không rối
    const names = [...counts].sort((a, b) => b[1] - a[1]).slice(0, palette.length).map(([name]) => name);
    if (!names.length) return muted('Chưa có dữ liệu để vẽ biểu đồ (vòng bot không tính).');

    const n = rounds.length;
    const series = names.map((name, ci) => ({
      name, color: palette[ci],
      points: rounds.map((m, i) => {
        const r = m.results.find(x => who(x.name) === name);
        return r ? { i, at: Number.isFinite(m.at) ? m.at : null, score: Number.isInteger(r.score) && r.score >= 0 ? r.score : 0 } : null;
      }).filter(Boolean)
    }));
    const maxScore = Math.max(1, ...series.flatMap(s => s.points.map(p => p.score)));
    const x = i => n === 1 ? 180 : 28 + i * 304 / (n - 1);
    const y = score => 130 - score * 108 / maxScore;
    const lines = series.map(s => {
      const pts = s.points.map(p => `${x(p.i)},${y(p.score)}`).join(' ');
      const dots = s.points.map(p => {
        const date = p.at == null ? tr('Không rõ ngày') : new Date(p.at).toLocaleDateString(DF.i18n.locale);
        return `<circle cx="${x(p.i)}" cy="${y(p.score)}" r="3" fill="${s.color}"><title>${esc(s.name)} · ${esc(date)} · ${tr('{n} ống', { n: p.score })}</title></circle>`;
      }).join('');
      return `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2"/>${dots}`;
    }).join('');
    const legend = series.map(s => `<span style="color:${s.color}">● ${esc(s.name)}</span>`).join(' · ');
    return `<div class="section-label">${tr('Số ống từng người qua các vòng')}</div>` +
      `<svg viewBox="0 0 360 150" role="img" aria-label="${tr('Biểu đồ số ống của từng người theo vòng')}" style="width:100%;height:auto">` +
      `<line x1="28" y1="130" x2="340" y2="130" stroke="#64748b"/><line x1="28" y1="22" x2="28" y2="130" stroke="#64748b"/>` +
      `<text x="2" y="25" fill="#94a3b8" font-size="10">${maxScore}</text><text x="16" y="133" fill="#94a3b8" font-size="10">0</text>${lines}</svg>` +
      `<div class="hint muted">${tr('Trục ngang: các vòng theo thứ tự thời gian. Vòng bot không tính.')}</div>` +
      `<div class="hint">${legend}</div>`;
  }

  function renderHistory() {
    const history = DF.storage.getMatchHistory().filter(m =>
      m && typeof m === 'object' && DF.LEVELS.some(l => l.id === m.level) &&
      Array.isArray(m.results) && m.results.every(r => r && typeof r === 'object')
    );
    const pick = $('#history-level');
    pick.innerHTML = `<option value="all">${tr('Tất cả màn')}</option>` +
      DF.LEVELS.map(l => `<option value="${l.id}">${l.icon} ${lv(l).name}</option>`).join('');
    if (state.historyLevel !== 'all' && !DF.LEVELS.some(l => l.id === state.historyLevel)) state.historyLevel = 'all';
    pick.value = state.historyLevel;

    const filtered = history.filter(m => state.historyLevel === 'all' || m.level === state.historyLevel);
    $('#history-chart').innerHTML = historyChart(filtered);
    const list = $('#history-list');
    if (!filtered.length) {
      list.innerHTML = `<div class="subtitle">${tr('Chưa có vòng nào trong lịch sử. Chơi một ván để bắt đầu!')}</div>`;
      return;
    }
    list.innerHTML = filtered.slice().reverse().map(match => {
      const level = DF.LEVELS.find(l => l.id === match.level);
      const date = Number.isFinite(match.at) ? new Date(match.at).toLocaleString(DF.i18n.locale) : tr('Không rõ thời gian');
      const players = match.results.filter(r => r && typeof r === 'object').map(r => {
        const score = Number.isInteger(r.score) && r.score >= 0 ? r.score : 0;
        const name = esc(typeof r.name === 'string' ? who(r.name) : tr('Người chơi'));
        const place = Number.isInteger(r.place) && r.place > 0 ? ` · ${tr('hạng {n}', { n: r.place })}` : '';
        const reason = tr(DEATH_NAMES[r.reason] || 'không rõ');
        const deathAt = Number.isInteger(r.deathAt) ? ` · ${tr('chết ở {n} ống', { n: r.deathAt })}` : '';
        return `${name}: ${tr('{n} ống', { n: score })}${place} · ${reason}${deathAt}`;
      }).join('<br>');
      return `<div class="online" style="margin-bottom:8px"><strong>${level.icon} ${lv(level).name}</strong>` +
        `${match.bots ? ' · 🤖 Bot' : ''}<div class="hint muted">${esc(date)}</div><div class="hint">${players || tr('Không có kết quả người chơi')}</div></div>`;
    }).join('');
  }

  /* ---- Thống kê độ khó (gỡ lỗi, ?screen=stats) ---- */
  async function renderStats() {
    const list = $('#stats-list');
    if (!DF.api.available) { list.innerHTML = muted('Cần kết nối máy chủ để xem thống kê.'); return; }
    list.innerHTML = muted('Đang tải...');
    const r = await DF.api.stats();
    if (!r || !r.stats) { list.innerHTML = muted('Không kết nối được máy chủ.'); return; }
    list.innerHTML = DF.LEVELS.map(l => {
      const s = r.stats[l.id] || { plays: 0, reasons: {}, pipes: {} };
      const deaths = Object.entries(s.reasons).filter(([k]) => k !== 'alive').reduce((a, [, v]) => a + v, 0);
      const reasons = Object.entries(s.reasons).sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${DEATH_NAMES[k] ? tr(DEATH_NAMES[k]) : esc(k)} ${v}`).join(' · ');
      const early = ['0', '1', '2'].reduce((a, k) => a + (s.pipes[k] || 0), 0);
      const worst = Object.entries(s.pipes).sort((a, b) => b[1] - a[1])[0];
      return `<div class="online" style="margin-bottom:8px"><strong>${l.icon} ${l.order}. ${lv(l).name}</strong> · ${tr('{n} vòng', { n: s.plays })}` +
        `<div class="hint">${reasons || tr('Chưa có dữ liệu')}</div>` +
        (deaths ? `<div class="hint muted">${tr('Chết trước ống 3: {pct}% · chết nhiều nhất ở ống {pipe} ({count})', { pct: Math.round(early * 100 / deaths), pipe: esc(worst[0]), count: worst[1] })}</div>` : '') +
        `</div>`;
    }).join('');
  }

  function renderResults(results, cleared, newBest, teams = null) {
    const top = results.filter(r => r.place === 1);
    const multi = results.length > 1;
    const title = $('#results-title');
    const topTeams = teams ? teams.filter(t => t.place === 1) : [];
    if (teams) title.textContent = topTeams.length === 1 ? tr('👥 {team} thắng!', { team: tr(TEAM_NAMES[topTeams[0].team]) }) : tr('Hai đội hoà!');
    else if (!multi) title.innerHTML = tr('Bạn đạt {score} ống', { n: results[0].score, score: `<span style="color:var(--accent)">${results[0].score}</span>` });
    else if (top.length === 1) { title.innerHTML = tr('{name} thắng!', { name: `<span style="color:${top[0].color}">${esc(top[0].name)}</span>` }); }
    else title.textContent = tr('Hoà nhau!');
    const badges = $('#results-badges');
    badges.innerHTML = '';
    if (cleared) badges.appendChild(el('span', 'badge', tr('✔ Qua màn')));
    if (newBest) badges.appendChild(el('span', 'badge warn', tr('🏆 Kỷ lục mới')));
    const rank = $('#results-rank');
    rank.innerHTML = '';
    const medals = ['🥇', '🥈', '🥉', '4'];
    results.forEach(r => {
      const prof = state.profiles[r.slot];
      const row = el('div', 'rk' + (r.place === 1 ? ' first' : ''));
      row.style.setProperty('--c', r.color);
      row.innerHTML = `<span class="pl">${medals[r.place - 1] || r.place}</span>${avatarHtml(prof)}<span class="nm">${esc(r.name)}<div class="wins">${multi ? tr('thắng {w}/{r} vòng', { w: state.series.wins[r.slot], r: state.series.rounds }) : ''}</div></span><span class="sc">${r.score} 🟢</span>`;
      rank.appendChild(row);
    });
    const next = DF.nextLevel(state.level.id);
    const btnNext = $('#btn-next-level');
    const t = state.tournament;
    btnNext.classList.toggle('hidden', !!t || !(next && isUnlocked(next)));
    if (next) btnNext.textContent = tr('Màn tiếp: {level}', { level: `${next.icon} ${lv(next).name}` });
    $('#btn-again').classList.toggle('hidden', !!t);
    $('#btn-change-level').classList.toggle('hidden', !!t);
    $('#btn-tour-next').classList.toggle('hidden', !t);
    const tourBox = $('#results-tour');
    tourBox.classList.toggle('hidden', !t && !teams);
    if (teams) {
      tourBox.innerHTML = `<div class="section-label">${tr('👥 Kết quả đội')}</div>` + teams.map(tm =>
        `<div class="srow"><span>${tm.place === 1 ? '🏆' : '·'} ${tr(TEAM_NAMES[tm.team])}: ${tm.members.map(s => esc(state.profiles[s].name)).join(' + ')}</span><span class="w">${tr('{n} ống', { n: tm.score })}</span></div>`).join('');
    }
    if (t) {
      const last = T.isLast(t);
      tourBox.innerHTML = `<div class="section-label">${tr('🏆 Giải đấu · vòng {i}/{n}', { i: t.index + 1, n: t.rounds.length })}</div>` +
        T.standings(t).map(s => `<div class="srow" style="--c:${state.profiles[s.id].color}"><span class="dot"></span>${s.place}. ${esc(state.profiles[s.id].name)}<span class="w">${tr('{n} đ', { n: s.pts })}</span></div>`).join('');
      if (last) {
        const leaders = T.leaders(t), champ = state.profiles[leaders[0]];
        title.innerHTML = leaders.length > 1 ? tr('🏆 Chung cuộc: hoà!') : tr('🏆 Vô địch: {name}', { name: `<span style="color:${champ.color}">${esc(champ.name)}</span>` });
        $('#btn-tour-next').textContent = tr('🏠 Kết thúc giải · về trang chủ');
      } else {
        const nl = DF.levelById(T.upcoming(t));
        $('#btn-tour-next').textContent = tr('Vòng {n}: {level} (Enter)', { n: t.index + 2, level: `${nl.icon} ${lv(nl).name}` });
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
    g.fillText(`${l.icon} ${levelTitle(l)}` + (state.tournament ? ' · ' + tr('Giải đấu vòng {n}', { n: state.tournament.index + 1 }) : ''), 360, 104);
    const top = results[0];
    const prof = state.profiles[top.slot];
    const drawFace = (pr, x, y, r) => {
      g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.closePath(); g.fillStyle = '#ffe9c7'; g.fill(); g.clip();
      if (pr.img) g.drawImage(pr.img, x - r, y - r, r * 2, r * 2);
      else { g.font = `${Math.floor(r * 1.3)}px system-ui, "Segoe UI Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(pr.emoji, x, y + 2); }
      g.restore(); g.lineWidth = 6; g.strokeStyle = pr.color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
    };
    drawFace(prof, 200, 260, 90);
    g.font = '60px system-ui, "Segoe UI Emoji", sans-serif'; g.fillStyle = '#fff'; g.fillText('👑', 200, 150);
    g.font = '900 30px "Segoe UI", system-ui, sans-serif'; g.fillStyle = top.color; g.fillText(top.name, 200, 395);
    g.font = '700 18px "Segoe UI", system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(results.length > 1 ? tr('THẮNG VÒNG NÀY') : tr('{n} ỐNG', { n: top.score }), 200, 422);
    g.textAlign = 'left';
    results.forEach((r, i) => {
      const y = 170 + i * 68, pr = state.profiles[r.slot];
      drawFace(pr, 380, y, 24);
      g.font = '800 22px "Segoe UI", system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(`${i + 1}. ${r.name}`, 418, y + 8);
      g.textAlign = 'right'; g.fillStyle = '#ffd166'; g.fillText(`${r.score} 🟢`, 672, y + 8); g.textAlign = 'left';
    });
    g.font = '14px "Segoe UI", system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.7)'; g.textAlign = 'center';
    g.fillText(new Date().toLocaleString(DF.i18n.locale), 360, 444);
    c.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], `dualface-${l.id}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Dual Face' }); return; } catch (e) { /* người dùng huỷ → tải về */ }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast(tr('💾 Đã lưu ảnh kết quả'));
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
      r.innerHTML = `<span class="dot"></span>${esc(p.name)}<span class="w">${state.series.wins[p.slot]}</span>`;
      s.appendChild(r);
    });
    $('#side-keys').innerHTML = state.profiles.map(p => `P${p.slot + 1} <kbd>${esc(DF.input.label(p.slot))}</kbd>`).join('<br>');
    const rec = DF.storage.getRecords();
    const list = $('#side-records');
    list.innerHTML = DF.LEVELS.map(l => { const r = rec[l.id]; return `<div class="srow"><span>${l.icon} ${lv(l).name}</span><span class="w">${r ? `${esc(r.best)} <small style="color:var(--muted)">${esc(who(r.by))}</small>` : '–'}</span></div>`; }).join('');
  }

  /* ---- Camera ---- */
  async function openCamera(slot) {
    state.camSlot = slot;
    const p = state.profiles[slot];
    $('#cam-title').textContent = tr('📷 Chụp mặt: {name}', { name: p.name });
    $('#cam-title').style.color = p.color;
    $('#cam-error').textContent = '';
    $('#btn-capture').disabled = true;
    show('camera');
    try {
      const opened = await DF.camera.open($('#cam-video'), () => {
        $('#btn-capture').disabled = true;   // khung hình đã đen, chụp nữa chỉ được ảnh đen
        $('#cam-error').textContent = tr('Camera bị ngắt. Bấm Huỷ rồi mở lại để chụp.');
      });
      if (!opened) return;   // đã rời màn chụp hoặc camera bị ngắt
      $('#btn-capture').disabled = false;
      $('#btn-capture').focus();
    } catch (err) {
      const reason = tr(err && err.name === 'NotAllowedError' ? 'bạn chưa cấp quyền' : (err.message || 'lỗi'));
      $('#cam-error').textContent = tr('Không mở được camera ({reason}). Bạn vẫn có thể chơi bằng biểu tượng.', { reason });
    }
  }
  function capture() {
    const v = $('#cam-video');
    const data = DF.camera.capture(v, 128, 0.6);
    if (!data) { $('#cam-error').textContent = tr('Camera chưa sẵn sàng, thử lại nhé.'); return; }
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

  /* Màn hình rộng: cảnh của màn đang hiện tràn ra hai bên khung chơi, mờ và tối hơn.
   * Ống và vật cản chỉ nằm trong khung 400×600 nên không ai được lợi. Vẽ ở nửa độ phân giải cho nhẹ. */
  const amb = $('#ambient'), actx = amb.getContext('2d');
  const calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
  let ambTick = 0;
  function drawAmbient(g) {
    if (calm && calm.matches && ambTick++ % 60) return;   // giảm chuyển động: gần như đứng yên
    const w = Math.ceil(root.innerWidth / 2), h = Math.ceil(root.innerHeight / 2);
    if (amb.width !== w || amb.height !== h) { amb.width = w; amb.height = h; }
    const r = stage.getBoundingClientRect(), k = r.height / 600 / 2;
    actx.setTransform(k, 0, 0, k, 0, r.top / 2);
    g.drawScenery(actx, w / k);
    actx.setTransform(1, 0, 0, 1, 0, 0);
    actx.fillStyle = 'rgba(8, 10, 26, 0.45)'; actx.fillRect(0, 0, w, h);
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
      if (state.screen === 'playing' && state.game) {
        // Nhiều người: chỉ nhận phím từ "BAY!", không ai bấm sớm làm vòng chạy trước. Một người thì bấm là bay ngay.
        state.game.update(state.counting && state.game.players.length > 1 ? noInput : DF.input);
      }
      else if (state.screen !== 'pause' && state.screen !== 'results') { ensureDemo(); state.demo.update(noInput); }
      DF.input.flush();
      acc -= STEP; steps++;
    }
    const g = (state.screen === 'playing' || state.screen === 'pause' || state.screen === 'results') && state.game ? state.game : state.demo;
    if (g) { g.draw(ctx, now); drawAmbient(g); }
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
    $('#btn-lang').addEventListener('click', () => { DF.audio.sfx.click(); switchLang(); });
    $('#btn-board').addEventListener('click', () => { DF.audio.unlock(); DF.audio.sfx.click(); openBoard('total', state.onlinePeriod, 'home'); });
    $('#btn-history').addEventListener('click', () => { state.historyLevel = 'all'; renderHistory(); show('history'); });
    $('#history-level').addEventListener('change', e => { state.historyLevel = e.target.value; renderHistory(); });
    $('#btn-history-back').addEventListener('click', () => { renderHome(); show('home'); });
    $('#btn-stats-back').addEventListener('click', () => { renderHome(); show('home'); });
    $('#board-pick').addEventListener('change', e => { state.boardSel.board = e.target.value; DF.audio.sfx.click(); loadBoard(); });
    $('#btn-board-back').addEventListener('click', () => { const back = state.boardSel.back; if (back === 'home') renderHome(); show(back); });
    $('#btn-help-close').addEventListener('click', () => show('home'));
    $('#opt-unlock').addEventListener('change', e => { state.settings.unlockAll = e.target.checked; saveSettings(); });
    $('#btn-sound').addEventListener('click', () => { cycleSound(); DF.audio.sfx.click(); });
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
      // Enter trong ô đặt tên là gửi tên, không phải chơi lại
      if (state.screen === 'results' && e.code === 'Enter' && !(e.target.closest && e.target.closest('.claim'))) { e.preventDefault(); if (state.tournament) tournamentNext(); else startRound(false); }
    });
    root.addEventListener('blur', () => { if (state.screen === 'playing') pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && state.screen === 'playing') pause(); DF.audio.setAsleep(document.hidden); });
    root.addEventListener('resize', resize);
  }

  async function init() {
    const q = new URLSearchParams(location.search);
    applyLang(q.get('lang') || state.settings.lang);
    if (q.get('lang')) saveSettings();
    DF.audio.setMuted(!state.settings.sound);
    DF.audio.music.setEnabled(state.settings.music !== false);
    DF.api.health().then(h => {
      const b = $('#online-badge');
      b.classList.toggle('hidden', !h);
      $('#btn-board').classList.toggle('hidden', !h);
      renderOnlineBadge();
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
