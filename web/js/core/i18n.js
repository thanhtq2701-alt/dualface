/* DualFace - đa ngôn ngữ: tiếng Việt (mặc định) và tiếng Anh.
 *
 * Câu tiếng Việt chính là khoá: t('⚡ Chơi nhanh') trả '⚡ Quick play' khi chọn tiếng Anh.
 * Câu chưa có bản dịch thì hiện nguyên tiếng Việt, game không hỏng (tests/i18n.test.js sẽ báo câu thiếu).
 * Chỗ chèn số/tên dùng {tên}: t('Màn {n}: {name}', { n: 3, name: 'Gương' }).
 * Câu cần chia số ít/nhiều thì bản dịch là hàm nhận vars.
 *
 * HTML tĩnh: gắn `data-i18n` (không cần giá trị) vào thẻ chứa trọn một câu; `title` và `aria-label` tự được dịch.
 * Tên, mô tả, mẹo của màn nằm trong levels.js (`en: {name, tagline, tips}`).
 */
(function (root) {
  'use strict';
  const DF = root.DF || (root.DF = {});

  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  const EN = {
    /* ---- index.html: khung chung ---- */
    'Dual Face · Flappy bằng mặt bạn': 'Dual Face · Flappy with your own face',
    'Sân chơi': 'Playfield',
    'Bật/tắt âm thanh': 'Sound on/off',
    'Bật tắt âm thanh': 'Sound on or off',
    'Toàn màn hình': 'Full screen',
    'Nhạc và tiếng động đang bật. Bấm để chỉ giữ tiếng động.': 'Music and sound effects are on. Click to keep only sound effects.',
    'Chỉ có tiếng động, không có nhạc. Bấm để tắt hết.': 'Sound effects only, no music. Click to mute everything.',
    'Đang tắt tiếng. Bấm để bật nhạc và tiếng động.': 'Muted. Click to turn music and sound effects on.',

    /* ---- Trang chủ ---- */
    'Trang chủ': 'Home',
    'Flappy Bird bằng chính khuôn mặt bạn · 1-4 người cùng một máy': 'Flappy Bird with your own face · 1-4 players on one device',
    'Kỷ lục của bạn sẽ được gửi lên bảng xếp hạng chung (chỉ tên, biểu tượng và số ống; không gửi ảnh mặt)': 'Your best scores go to the shared leaderboard (name, icon and pipe count only, never your face photo)',
    '🌍 Online · tạm': '🌍 Online · temporary',
    'Bảng xếp hạng chung đang ở chế độ tạm: sẽ xoá khi máy chủ khởi động lại. Chỉ gửi tên, biểu tượng và số ống.': 'The shared leaderboard is temporary: it is cleared when the server restarts. Only your name, icon and pipe count are sent.',
    'Số người chơi': 'Number of players',
    'Người chơi · bấm vào ảnh để chụp mặt': 'Players · click a picture to add your face',
    '🗺️ CHỌN MÀN CHƠI': '🗺️ CHOOSE A LEVEL',
    '⚡ Chơi nhanh': '⚡ Quick play',
    '🏆 Xếp hạng': '🏆 Leaderboard',
    '📈 Lịch sử & tiến bộ': '📈 History & progress',
    '❓ Hướng dẫn chơi': '❓ How to play',
    'Mở sẵn tất cả màn (không cần qua màn trước)': 'Unlock all levels (no need to clear the previous one)',
    'Bạn {n}': 'Player {n}',
    'Chụp mặt bằng webcam': 'Take a face photo with the webcam',
    'Chụp mặt cho {name}': 'Take a face photo for {name}',
    'Tên người chơi {n}': 'Name of player {n}',
    'Chọn biểu tượng thay cho mặt': 'Use an icon instead of a face',
    'Bỏ ảnh mặt': 'Remove the face photo',
    '✖ Ảnh': '✖ Photo',
    'Một công trình của {city} · {place}': 'Part of {city} · {place}',
    'Trong {city} còn có:': 'Also in {city}:',

    /* ---- Đổi phím nhảy ---- */
    'Bấm rồi nhấn phím mới để đổi phím nhảy': 'Click, then press a new key to change the jump key',
    'Đổi phím nhảy của {name}': 'Change the jump key of {name}',
    'Dùng lại phím mặc định': 'Go back to the default keys',
    '↺ Phím': '↺ Keys',
    '↺ {name} dùng lại phím mặc định': '↺ {name} is back to the default keys',
    'Nhấn phím mới… (Esc huỷ)': 'Press a new key… (Esc cancels)',
    'Không dùng được phím {key}': 'The {key} key cannot be used',
    '⌨️ {name}: {key} (đã lấy từ {owner})': '⌨️ {name}: {key} (taken from {owner})',
    'chưa có phím': 'no key yet',
    'Shift trái': 'Left Shift', 'Shift phải': 'Right Shift',
    'Ctrl trái': 'Left Ctrl', 'Ctrl phải': 'Right Ctrl',
    'Alt trái': 'Left Alt', 'Alt phải': 'Right Alt',

    /* ---- Chọn màn & sẵn sàng ---- */
    'Chọn màn': 'Choose a level',
    'CHỌN MÀN': 'CHOOSE A LEVEL',
    'Đạt đủ số ống mục tiêu để mở màn tiếp theo. 🏆 là kỷ lục của máy này, 🌍 là kỷ lục online.': 'Pass enough pipes to unlock the next level. 🏆 is the best on this device, 🌍 is the online best.',
    'chưa mở khoá': 'locked',
    '← Quay lại': '← Back',
    'Sẵn sàng': 'Get ready',
    'Màn {n}: {name}': 'Level {n}: {name}',
    'Mục tiêu: <b>{n} ống</b>.': 'Goal: <b>{n} pipes</b>.',
    'Điều khiển': 'Controls',
    '📱 Chạm vào màn hình để bay.': '📱 Tap the screen to fly.',
    '📱 Trên màn hình cảm ứng: mỗi người chạm vào cột của mình (trái → phải).': '📱 On a touch screen, each player taps their own column (left → right).',
    'Nhiều người: vòng kết thúc khi còn 1 người bay.': 'Multiplayer: the round ends when only one player is still flying.',
    '<kbd>Esc</kbd> để tạm dừng.': '<kbd>Esc</kbd> to pause.',
    'Chế độ': 'Mode',
    'Chế độ chơi': 'Game mode',
    'Vòng đơn': 'One round',
    '🏆 Giải đấu': '🏆 Tournament',
    '👥 2 đội': '👥 Teams',
    '🏆 Giải đấu: chơi lần lượt {levels} màn từ màn 1. Nhiều người: hạng 1 được {max} điểm, hạng cuối 1 điểm. Một người: cộng dồn số ống.': v => `🏆 Tournament: play all ${v.levels} levels, starting from level 1. Multiplayer: 1st place earns ${count(v.max, 'point', 'points')}, last place earns 1. Solo: your pipes add up.`,
    '👥 {a}: {a1} + {a2} · {b}: {b1} + {b2}. Đội còn người bay cuối cùng thắng.': '👥 {a}: {a1} + {a2} · {b}: {b1} + {b2}. The last team with someone still flying wins.',
    'Đội A': 'Team A',
    'Đội B': 'Team B',
    '▶ BẮT ĐẦU': '▶ START',
    '← Đổi màn khác': '← Choose another level',

    /* ---- Trong vòng chơi ---- */
    '{level} · mục tiêu {n}': '{level} · goal {n}',
    '{name}: chạm': '{name}: tap',
    'BAY!': 'FLY!',
    '🔓 Mở khoá màn {n}: {name}': '🔓 Level {n} unlocked: {name}',
    '✔ Qua màn!': '✔ Level cleared!',
    'Tạm dừng': 'Paused',
    '⏸ TẠM DỪNG': '⏸ PAUSED',
    '▶ Tiếp tục (Esc)': '▶ Resume (Esc)',
    '🔄 Chơi lại màn': '🔄 Restart level',
    '🏠 Về trang chủ': '🏠 Back to home',

    /* ---- Chữ trên canvas (dịch trong Flappy.draw) ---- */
    'Nhấn phím nhảy để bắt đầu': 'Press your jump key to start',
    'Chạm để bắt đầu': 'Tap to start',
    'Chạm cột của mình để bắt đầu': 'Tap your column to start',
    '⚠ ỐNG KHỔNG LỒ!': '⚠ GIANT PIPE!',
    '🛡️ ĐỠ ĐƯỢC!': '🛡️ BLOCKED!',
    '🛡️ KHIÊN': '🛡️ SHIELD',
    '🪶 NHẸ TÊNH': '🪶 FEATHER',
    '🍄 THU NHỎ': '🍄 SHRINK',
    '🎈 ĐỐI THỦ PHÌNH TO': '🎈 BIG RIVALS',
    '⬇ TRỌNG LỰC': '⬇ GRAVITY',
    '⚠ SẮP ĐẢO!': '⚠ FLIP NEXT!',
    '⬆ ĐẢO NGƯỢC': '⬆ UPSIDE DOWN',
    '✔ QUA MÀN!': '✔ CLEARED!',
    'GIÓ': 'WIND',

    /* ---- Kết quả & giải đấu ---- */
    'Kết quả': 'Results',
    'Bạn đạt {score} ống': v => `You passed ${v.score} ${v.n === 1 ? 'pipe' : 'pipes'}`,
    '{name} thắng!': '{name} wins!',
    'Hoà nhau!': 'It is a tie!',
    '👥 {team} thắng!': '👥 {team} wins!',
    'Hai đội hoà!': 'The teams are tied!',
    '✔ Qua màn': '✔ Level cleared',
    '🏆 Kỷ lục mới': '🏆 New best',
    'thắng {w}/{r} vòng': 'won {w}/{r} rounds',
    '{n} ống': v => count(v.n, 'pipe', 'pipes'),
    '{n} đ': '{n} pts',
    '👥 Kết quả đội': '👥 Team result',
    '🏆 Giải đấu · vòng {i}/{n}': '🏆 Tournament · round {i}/{n}',
    '🏆 Chung cuộc: hoà!': '🏆 Final result: a tie!',
    '🏆 Vô địch: {name}': '🏆 Champion: {name}',
    '🏠 Kết thúc giải · về trang chủ': '🏠 End of tournament · home',
    'Vòng {n}: {level} (Enter)': 'Round {n}: {level} (Enter)',
    '🔄 Chơi lại (Enter)': '🔄 Play again (Enter)',
    'Vòng tiếp': 'Next round',
    'Màn tiếp': 'Next level',
    'Màn tiếp: {level}': 'Next: {level}',
    '💾 Lưu ảnh kết quả': '💾 Save result image',
    '💾 Đã lưu ảnh kết quả': '💾 Result image saved',
    '🗺️ Đổi màn': '🗺️ Levels',
    '🏠 Trang chủ': '🏠 Home',
    'Giải đấu vòng {n}': 'Tournament round {n}',
    'THẮNG VÒNG NÀY': 'WINS THIS ROUND',
    '{n} ỐNG': v => count(v.n, 'PIPE', 'PIPES'),
    'Không lưu được lịch sử trên thiết bị.': 'Could not save the history on this device.',

    /* ---- Camera & biểu tượng ---- */
    'Chụp mặt': 'Face photo',
    '📷 Chụp mặt': '📷 Face photo',
    '📷 Chụp mặt: {name}': '📷 Face photo: {name}',
    'Đưa mặt vào vòng tròn rồi bấm chụp (hoặc <kbd>Space</kbd>). Ảnh chỉ lưu trên máy này.': 'Put your face in the circle, then take the photo (or press <kbd>Space</kbd>). Photos stay on this device.',
    '📸 CHỤP': '📸 TAKE PHOTO',
    'Huỷ · dùng biểu tượng': 'Cancel · use an icon',
    'Không mở được camera ({reason}). Bạn vẫn có thể chơi bằng biểu tượng.': 'Could not open the camera ({reason}). You can still play with an icon.',
    'bạn chưa cấp quyền': 'permission not granted',
    'Trình duyệt không hỗ trợ camera': 'this browser does not support cameras',
    'lỗi': 'error',
    'Camera bị ngắt. Bấm Huỷ rồi mở lại để chụp.': 'The camera was disconnected. Press Cancel, then open it again.',
    'Camera chưa sẵn sàng, thử lại nhé.': 'The camera is not ready yet, please try again.',
    'Chọn biểu tượng': 'Choose an icon',
    '😀 Chọn biểu tượng': '😀 Choose an icon',
    'Đóng': 'Close',

    /* ---- Bảng xếp hạng ---- */
    'Bảng xếp hạng': 'Leaderboard',
    '🏆 XẾP HẠNG': '🏆 RANKING',
    'Người chơi trên mọi máy. Đặt tên riêng ở trang chủ để được lên bảng.': 'Players from every device. Set your own name on the home screen to get on the board.',
    'Bảng': 'Board',
    '← Quay lại (Esc)': '← Back (Esc)',
    'Kỳ xếp hạng': 'Ranking period',
    'Tuần này': 'This week',
    'Mọi lúc': 'All time',
    '🌍 Bảng xếp hạng online': '🌍 Online leaderboard',
    'Đang gửi điểm...': 'Sending scores...',
    'Đang tải...': 'Loading...',
    'Không kết nối được máy chủ.': 'Could not reach the server.',
    'Cần kết nối máy chủ để xem bảng xếp hạng chung.': 'The shared leaderboard needs a server connection.',
    '✏️ {name}: đặt tên riêng để điểm vòng này lên bảng.': '✏️ {name}: pick your own name to put this score on the board.',
    'Tên của bạn': 'Your name',
    '🌍 Lên bảng': '🌍 Add to board',
    'Tên này chưa dùng được, chọn tên khác nhé.': 'That name cannot be used. Please pick another one.',
    'Tên này đã có người dùng trong vòng này.': 'Someone in this round already has that name.',
    'Chưa gửi được điểm. Tên đã được lưu, từ vòng sau điểm sẽ tự lên bảng.': 'Could not send the score. Your name is saved, so your next rounds will go on the board.',
    'Vòng có bot không lên bảng xếp hạng.': 'Rounds with bots do not go on the leaderboard.',
    'Bảng tạm thời, sẽ xoá khi máy chủ khởi động lại.': 'Temporary board, cleared when the server restarts.',
    'Chưa có ai. Đặt tên riêng để thành người đầu tiên!': 'Nobody here yet. Set your own name and be the first!',
    'Chưa có ai. Bạn là người đầu tiên!': 'Nobody here yet. You are the first!',
    'Chưa có ai. Chơi một vòng để mở hàng!': 'Nobody here yet. Play a round and be the first!',
    'Tuần này chưa có ai. Chơi một vòng để mở hàng!': 'Nobody this week yet. Play a round and be the first!',
    'Bảng tuần reset sau {time}.': 'The weekly board resets in {time}.',
    'Bảng tuần reset sau {time} (0h thứ Hai).': 'The weekly board resets in {time} (Monday 00:00, Vietnam time).',
    '{d} ngày {h} giờ': '{d}d {h}h',
    '{h} giờ': '{h}h',
    '{m} phút': '{m} min',
    '🔥 Kỷ lục tuần mới: {names}': '🔥 New weekly best: {names}',
    '🏆 Xem bảng xếp hạng đầy đủ': '🏆 See the full leaderboard',
    '🏆 Tổng {n} màn': '🏆 Total of {n} levels',
    'Điểm = tổng số ống ở {n} màn.': 'Score = total pipes over {n} levels.',
    'Điểm = số ống.': 'Score = pipes passed.',

    /* ---- Lịch sử & thống kê ---- */
    'Lịch sử và tiến bộ': 'History and progress',
    '📈 LỊCH SỬ': '📈 HISTORY',
    'Lưu trên thiết bị này · tối đa 100 vòng · không lưu ảnh mặt': 'Saved on this device · up to 100 rounds · no face photos',
    'Màn chơi': 'Level',
    'Tất cả màn': 'All levels',
    '← Trang chủ (Esc)': '← Home (Esc)',
    'Chưa có dữ liệu để vẽ biểu đồ (vòng bot không tính).': 'No data for the chart yet (bot rounds do not count).',
    'Không rõ ngày': 'Unknown date',
    'Không rõ thời gian': 'Unknown time',
    'Số ống từng người qua các vòng': 'Pipes per player, round by round',
    'Biểu đồ số ống của từng người theo vòng': 'Chart of pipes per player in each round',
    'Trục ngang: các vòng theo thứ tự thời gian. Vòng bot không tính.': 'Horizontal axis: rounds in time order. Bot rounds do not count.',
    'Chưa có vòng nào trong lịch sử. Chơi một ván để bắt đầu!': 'No rounds in the history yet. Play one to get started!',
    'Người chơi': 'Player',
    'hạng {n}': 'place {n}',
    'không rõ': 'unknown',
    'chết ở {n} ống': v => `out at ${count(v.n, 'pipe', 'pipes')}`,
    'Không có kết quả người chơi': 'No player results',
    'ống': 'pipe', 'mặt đất': 'ground', 'trần': 'ceiling', 'nhũ băng': 'icicle',
    'cầu lửa': 'fireball', 'chướng ngại': 'obstacle', 'còn sống': 'survived',
    'Thống kê độ khó': 'Difficulty stats',
    '📊 THỐNG KÊ': '📊 STATS',
    'Số liệu ẩn danh từ mọi máy, không tính vòng bot.': 'Anonymous data from every device, bot rounds excluded.',
    'Cần kết nối máy chủ để xem thống kê.': 'Stats need a server connection.',
    '{n} vòng': v => count(v.n, 'round', 'rounds'),
    'Chưa có dữ liệu': 'No data yet',
    'Chết trước ống 3: {pct}% · chết nhiều nhất ở ống {pipe} ({count})': 'Out before pipe 3: {pct}% · most deaths at pipe {pipe} ({count})',

    /* ---- Hướng dẫn ---- */
    'Hướng dẫn': 'Help',
    '❓ Cách chơi': '❓ How to play',
    'Chọn số người (1-4), mỗi người bấm vào ảnh để <b>chụp mặt</b> bằng webcam hoặc chọn biểu tượng.': 'Choose the number of players (1-4). Each player clicks their picture to <b>take a face photo</b> with the webcam, or picks an icon.',
    'Chọn màn. Màn sau mở khi có người đạt đủ số ống mục tiêu của màn trước.': 'Choose a level. The next one unlocks when someone reaches the pipe goal of the level before it.',
    'Mỗi người có phím nhảy riêng: <kbd>Space</kbd>, <kbd>↑</kbd>, <kbd>I</kbd>, <kbd>X</kbd>. Bấm nút ⌨️ dưới tên mình ở trang chủ để đổi. Trên điện thoại, chạm vào cột của mình. Có tay cầm: tay cầm thứ N điều khiển người N, nút A để nhảy.': 'Each player has their own jump key: <kbd>Space</kbd>, <kbd>↑</kbd>, <kbd>I</kbd>, <kbd>X</kbd>. Click the ⌨️ button under your name on the home screen to change it. On a phone, tap your own column. With gamepads, pad N controls player N and button A jumps.',
    'Vật phẩm trong vòng tròn vàng: 🛡️ khiên đỡ 1 lần, 🪶 bay nhẹ, 🍄 thu nhỏ, 🎈 làm đối thủ phình to.': 'Items in golden circles: 🛡️ a shield that blocks one hit, 🪶 lighter flight, 🍄 shrinks you, 🎈 inflates your rivals.',
    'Chế độ <b>Giải đấu</b>: chơi lần lượt tất cả các màn, cộng điểm theo thứ hạng, cuối giải có nhà vô địch.': '<b>Tournament</b> mode: play every level in turn, earn points by placement, and crown a champion at the end.',
    'Chế độ <b>2 đội</b> (đủ 4 người): người 1 + 2 đấu người 3 + 4. Đội còn người bay cuối cùng thắng.': '<b>Teams</b> mode (4 players): players 1 + 2 against players 3 + 4. The last team with someone still flying wins.',
    'Nhấn phím nhảy để bắt đầu bay. Chạm ống, đất, trần, dơi hay thiên thạch là bị loại.': 'Press your jump key to start flying. Touch a pipe, the ground, the ceiling, a bat or a meteor and you are out.',
    'Nhiều người: ai bay lâu nhất thắng vòng. Một người: cố đạt kỷ lục.': 'Multiplayer: whoever flies the longest wins the round. Solo: go for the record.',
    '<kbd>Esc</kbd> để tạm dừng (<kbd>P</kbd> cũng được, nếu không ai đang chơi nhảy bằng P). Nút 🎵 đổi lần lượt: nhạc và tiếng động, chỉ tiếng động (🔊), tắt hết (🔇). ⛶ để toàn màn hình.': '<kbd>Esc</kbd> pauses the game (<kbd>P</kbd> works too, unless someone playing jumps with P). The 🎵 button cycles through music and sound effects, sound effects only (🔊), and mute (🔇). ⛶ goes full screen.',
    '<b>🏆 Xếp hạng</b> (khi có 🌍 Online): bảng tuần reset 0h thứ Hai, bảng mọi lúc giữ mãi. Bảng <b>Tổng</b> cộng kỷ lục của bạn ở mọi màn.': '<b>🏆 Leaderboard</b> (when you see 🌍 Online): the weekly board resets on Monday at 00:00 Vietnam time, the all-time board is kept forever. The <b>Total</b> board adds up your best on every level.',
    'Ảnh mặt chỉ lưu trong trình duyệt của bạn (localStorage), không gửi đi đâu. Khi có 🌍 Online, chỉ tên + biểu tượng + số ống được gửi lên bảng xếp hạng chung.': 'Face photos are stored only in your browser (localStorage) and are never sent anywhere. When you see 🌍 Online, only your name, icon and pipe count go to the shared leaderboard.',
    'Đã hiểu': 'Got it',

    /* ---- Bảng bên ---- */
    'Bảng thông tin': 'Info panel',
    '🏁 Số vòng thắng': '🏁 Rounds won',
    '🏆 Kỷ lục từng màn': '🏆 Best per level',
    '⌨️ Phím': '⌨️ Keys',
    'Tạm dừng <kbd>Esc</kbd> · đổi phím ở trang chủ': 'Pause <kbd>Esc</kbd> · change keys on the home screen'
  };

  let lang = 'vi';

  function t(vi, vars) {
    let s = vi;
    if (lang === 'en' && Object.prototype.hasOwnProperty.call(EN, vi)) s = typeof EN[vi] === 'function' ? EN[vi](vars || {}) : EN[vi];
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s;
  }

  const DEFAULT_NAME_RE = /^(?:Bạn|Player) ([1-4])$/;
  let page = null;   // phần tử tĩnh của index.html kèm câu tiếng Việt gốc, gom một lần trước khi app vẽ gì

  DF.i18n = {
    EN, t,
    get lang() { return lang; },
    /** Ngôn ngữ còn lại, dùng cho nút đổi ngôn ngữ. */
    get other() { return lang === 'en' ? 'vi' : 'en'; },
    get locale() { return lang === 'en' ? 'en-GB' : 'vi-VN'; },
    /** Giá trị lạ (cài đặt hỏng, ?lang=xx) coi như tiếng Việt. */
    setLang(v) { lang = v === 'en' ? 'en' : 'vi'; },
    /** {name, tagline, tips} của màn theo ngôn ngữ đang chọn. */
    level(l) { return lang === 'en' && l.en ? l.en : l; },
    /** Tên mặc định ("Bạn 1" / "Player 1") theo ngôn ngữ đang chọn; tên tự đặt giữ nguyên. */
    playerName(name) {
      const m = DEFAULT_NAME_RE.exec(name);
      return m ? t('Bạn {n}', { n: m[1] }) : name;
    },
    /** Dịch phần tĩnh của trang. Lần gọi đầu phải trước khi app.js thêm phần tử động. */
    applyPage(doc) {
      if (!page) {
        page = { title: doc.title, texts: [], attrs: [] };
        doc.querySelectorAll('[data-i18n]').forEach(el => page.texts.push({ el, vi: el.innerHTML.trim().replace(/&amp;/g, '&') }));
        ['title', 'aria-label'].forEach(name => doc.querySelectorAll(`[${name}]`).forEach(el => page.attrs.push({ el, name, vi: el.getAttribute(name) })));
      }
      doc.documentElement.lang = lang;
      doc.title = t(page.title);
      page.texts.forEach(({ el, vi }) => { el.innerHTML = t(vi); });
      page.attrs.forEach(({ el, name, vi }) => el.setAttribute(name, t(vi)));
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DF.i18n;
})(typeof window !== 'undefined' ? window : globalThis);
