/* DualFace - danh sách màn chơi. Mỗi màn = cấu hình cho DF.Flappy.
 * Mở khoá: màn kế tiếp mở khi có người đạt `goal` ống ở màn hiện tại (hoặc bật "mở tất cả" trong cài đặt).
 * music: kiểu nhạc nền trong DF.audio.music.STYLES (màn mới dùng lại kiểu có sẵn cũng được).
 * name/tagline/tips là tiếng Việt, `en` là bản tiếng Anh (chọn qua DF.i18n.level).
 * items: { chance, kinds } – xác suất xuất hiện vật phẩm giữa hai ống (khiên 🛡️, lông vũ 🪶, thu nhỏ 🍄, phình to đối thủ 🎈).
 */
(function (root) {
  'use strict';
  const DF = root.DF || (root.DF = {});

  const ITEMS = { chance: 0.28 };

  DF.LEVELS = [
    {
      id: 'meadow', order: 1, name: 'Đồng cỏ', icon: '🌱', difficulty: 1, music: 'meadow',
      tagline: 'Màn làm quen. Ống đứng yên, khe rộng.',
      tips: 'Nhấn nhẹ, đều tay. Đừng giữ phím. Màn này chưa có vật phẩm.',
      en: {
        name: 'Meadow', tagline: 'A warm-up level. Still pipes, wide gaps.',
        tips: 'Tap lightly and steadily. Do not hold the key. This level has no items yet.'
      },
      gravity: 0.3, jump: -6, speed: 2.3, speedRamp: 0.02, maxSpeed: 3.2,
      gap: 180, gapMin: 150, gapShrink: 1.5, spawnDist: 240, goal: 10,
      theme: { sky: ['#6fd3e6', '#c9f0f7'], pipe: '#7bc043', pipeDark: '#4e8a2a', ground: '#d9c87a', groundTop: '#8bc34a', backdrop: 'hills', pipeStyle: 'pipe' }
    },
    {
      id: 'sunset', order: 2, name: 'Hoàng hôn', icon: '🌇', difficulty: 2, music: 'sunset',
      tagline: 'Nhanh hơn, khe hẹp dần. Bắt đầu có vật phẩm.',
      tips: 'Vòng tròn vàng là vật phẩm: 🛡️ đỡ 1 lần, 🪶 bay nhẹ, 🍄 thu nhỏ, 🎈 phình to đối thủ.',
      en: {
        name: 'Sunset', tagline: 'Faster, with gaps that narrow. Items start to appear.',
        tips: 'Golden circles are items: 🛡️ blocks one hit, 🪶 lighter flight, 🍄 shrinks you, 🎈 inflates your rivals.'
      },
      gravity: 0.34, jump: -6.3, speed: 2.8, speedRamp: 0.05, maxSpeed: 4.2,
      gap: 165, gapMin: 125, gapShrink: 2.5, spawnDist: 225, goal: 12, items: ITEMS,
      theme: { sky: ['#ff8c42', '#ffd166'], pipe: '#d9534f', pipeDark: '#9c2f2c', ground: '#c98b5a', groundTop: '#e3a76d', backdrop: 'sunset', pipeStyle: 'pipe' }
    },
    {
      id: 'mirror', order: 3, name: 'Gương', icon: '🪞', difficulty: 2, music: 'mirror',
      tagline: 'Thế giới lật ngược: bay từ phải sang trái.',
      tips: 'Ống tới từ bên trái. Nhìn sang trái trước khi nhảy, mắt sẽ quen sau vài ống.',
      en: {
        name: 'Mirror', tagline: 'A flipped world: you fly from right to left.',
        tips: 'The pipes come from the left. Look left before you jump; your eyes get used to it after a few pipes.'
      },
      gravity: 0.32, jump: -6.2, speed: 2.6, speedRamp: 0.03, maxSpeed: 3.8,
      gap: 180, gapMin: 145, gapShrink: 2, spawnDist: 240, goal: 12, items: ITEMS,
      mechanics: { mirror: true, movingPipes: { amp: 20, freq: 0.03 } },
      theme: { sky: ['#c3b1e1', '#f1e9ff'], pipe: '#b8c4d6', pipeDark: '#7d8aa3', ground: '#a99bc9', groundTop: '#d6ccf0', backdrop: 'hills', pipeStyle: 'pipe' }
    },
    {
      id: 'city', order: 4, name: 'Thành phố đêm', icon: '🌃', difficulty: 3, music: 'city',
      tagline: 'Các toà nhà trượt lên xuống. Canh nhịp!',
      tips: 'Khe di chuyển theo hình sin, nhìn hướng đang trượt trước khi lao vào.',
      en: {
        name: 'Night City', tagline: 'The buildings slide up and down. Time it!',
        tips: 'The gap moves in a smooth wave. Check which way it is sliding before you dive in.'
      },
      gravity: 0.32, jump: -6.2, speed: 2.7, speedRamp: 0.03, maxSpeed: 3.8,
      gap: 175, gapMin: 140, gapShrink: 2, spawnDist: 250, goal: 12, items: ITEMS,
      mechanics: { movingPipes: { amp: 40, freq: 0.035 } },
      theme: { sky: ['#0f1535', '#2b2f6b'], pipe: '#3a3f73', pipeDark: '#23264a', ground: '#2d2d3a', groundTop: '#4a4a63', backdrop: 'city', pipeStyle: 'building' }
    },
    {
      id: 'boss', order: 5, name: 'Ống khổng lồ', icon: '👹', difficulty: 3, music: 'boss',
      tagline: 'Cứ 3 ống có một ống khổng lồ. Khe của nó chạy trốn rồi còn trượt.',
      tips: 'Khe chạy ngược hướng bạn khi còn ở xa, tới gần thì trượt chậm một chiều. Xem nó đang trượt lên hay xuống rồi bay theo suốt đường hầm.',
      en: {
        name: 'Giant Pipe', tagline: 'Every 3rd pipe is a giant. Its gap runs away, then keeps sliding.',
        tips: 'The gap runs away from you while it is far, then slides slowly one way. See whether it is going up or down and follow it through the tunnel.'
      },
      gravity: 0.32, jump: -6.2, speed: 2.7, speedRamp: 0.03, maxSpeed: 3.9,
      gap: 180, gapMin: 145, gapShrink: 1.5, spawnDist: 250, goal: 12, items: ITEMS,
      mechanics: { boss: { every: 3, w: 150, extraGap: 0, drift: 2.4, lockX: 230, slide: 1.1 } },
      theme: { sky: ['#1a0b2e', '#5c1a3a'], pipe: '#7a2e3a', pipeDark: '#3f1520', ground: '#2b1020', groundTop: '#9d2f4a', backdrop: 'cave', pipeStyle: 'pipe' }
    },
    {
      id: 'cave', order: 6, name: 'Hang động', icon: '🪨', difficulty: 3, music: 'cave',
      tagline: 'Nhũ đá sát nhau, có dơi bay qua khe.',
      tips: 'Dơi bay lượn sóng. Đợi nó đi qua rồi mới chui.',
      en: {
        name: 'Cave', tagline: 'Rock columns stand close together, and bats fly through the gaps.',
        tips: 'Bats fly in waves. Wait for one to pass, then go through.'
      },
      gravity: 0.33, jump: -6.1, speed: 2.5, speedRamp: 0.03, maxSpeed: 3.6,
      gap: 170, gapMin: 135, gapShrink: 2, spawnDist: 200, goal: 12, items: ITEMS,
      mechanics: { hazards: { chance: 0.45, kind: 'bat' } },
      theme: { sky: ['#2a1f1a', '#4a3528'], pipe: '#7a6553', pipeDark: '#3f3129', ground: '#3b2d24', groundTop: '#5c4636', backdrop: 'cave', pipeStyle: 'rock' }
    },
    {
      id: 'ice', order: 7, name: 'Băng giá', icon: '🧊', difficulty: 3, music: 'ice',
      tagline: 'Nhũ băng mảnh rơi ngay trước mặt, nhũ băng to thì chắn khe.',
      tips: 'Nhũ mảnh có dấu ! sẽ rơi trước khi bạn tới: bay cao. Nhũ to màu xanh không rơi: bay thấp để chui qua.',
      en: {
        name: 'Deep Freeze', tagline: 'Thin icicles drop right in front of you, thick ones block the gap.',
        tips: 'A thin icicle with a ! sign drops before you arrive: fly high. A thick blue one stays up: fly low to slip under it.'
      },
      gravity: 0.31, jump: -6.1, speed: 2.6, speedRamp: 0.03, maxSpeed: 3.7,
      gap: 180, gapMin: 145, gapShrink: 2, spawnDist: 245, goal: 12, items: ITEMS,
      mechanics: { icicles: { chance: 0.6 } },
      theme: { sky: ['#9fd8ef', '#eaf8ff'], pipe: '#bfe8f7', pipeDark: '#6fb5d6', ground: '#dfe9ee', groundTop: '#ffffff', backdrop: 'hills', pipeStyle: 'rock' }
    },
    {
      id: 'moon', order: 8, name: 'Mặt trăng', icon: '🌙', difficulty: 4, music: 'moon',
      tagline: 'Trọng lực thấp, bay nhanh, thiên thạch trôi.',
      tips: 'Rơi chậm nhưng nhảy cũng bay xa. Nhấn thưa thôi.',
      en: {
        name: 'Moon', tagline: 'Low gravity, fast flight, drifting meteors.',
        tips: 'You fall slowly, but every jump carries you far. Tap less often.'
      },
      gravity: 0.18, jump: -4.6, maxVy: 6, speed: 3.3, speedRamp: 0.03, maxSpeed: 4.4,
      gap: 165, gapMin: 135, gapShrink: 1.5, spawnDist: 230, goal: 12, items: ITEMS,
      mechanics: { hazards: { chance: 0.5, kind: 'rock' } },
      theme: { sky: ['#05060f', '#1b1f3a'], pipe: '#9aa5b1', pipeDark: '#5d6773', ground: '#8a8f99', groundTop: '#b3b8c2', backdrop: 'stars', pipeStyle: 'rock' }
    },
    {
      id: 'volcano', order: 9, name: 'Núi lửa', icon: '🌋', difficulty: 4, music: 'volcano',
      tagline: 'Cầu lửa phun lên giữa hai ống, đúng lúc bạn bay qua.',
      tips: 'Tam giác cam nhấp nháy là miệng phun; 1, 2 hay 3 mũi tên trên nó nghĩa là cầu lửa lên thấp, vừa hay cao. Cầu lửa bay lên rồi rơi xuống: chọn bay trên hay bay dưới nó.',
      en: {
        name: 'Volcano', tagline: 'Fireballs shoot up between the pipes just as you fly past.',
        tips: 'A flashing orange triangle marks a vent; 1, 2 or 3 arrows above it mean the fireball goes low, middle or high. It goes up and comes down: choose to fly over or under it.'
      },
      gravity: 0.33, jump: -6.2, speed: 2.8, speedRamp: 0.04, maxSpeed: 4.1,
      gap: 175, gapMin: 140, gapShrink: 2, spawnDist: 240, goal: 12, items: ITEMS,
      mechanics: { fireballs: { chance: 0.45 } },
      theme: { sky: ['#2b0a0a', '#8a2a1a'], pipe: '#4a2c2a', pipeDark: '#2a1716', ground: '#5a1e12', groundTop: '#ff6b35', backdrop: 'cave', pipeStyle: 'rock' }
    },
    {
      id: 'wind', order: 10, name: 'Gió lốc', icon: '🌬️', difficulty: 4, music: 'wind',
      tagline: 'Gió thổi lên/xuống bất chợt, có báo trước.',
      tips: 'Thấy mũi tên vàng nhấp nháy là gió sắp tới: ⬆ thì bớt nhảy, ⬇ thì nhảy dày hơn.',
      en: {
        name: 'Gale', tagline: 'Sudden gusts push you up or down, with a warning.',
        tips: 'A flashing yellow arrow means wind is coming: ⬆ jump less, ⬇ jump more often.'
      },
      gravity: 0.32, jump: -6.2, speed: 2.7, speedRamp: 0.03, maxSpeed: 3.9,
      gap: 180, gapMin: 145, gapShrink: 2, spawnDist: 240, goal: 12, items: ITEMS,
      mechanics: { wind: { strength: 0.145, period: 300, duration: 110 } },
      theme: { sky: ['#8fb8de', '#dfeeff'], pipe: '#5f9ea0', pipeDark: '#3b6d6e', ground: '#a9b7a0', groundTop: '#c7d6bd', backdrop: 'hills', pipeStyle: 'pipe' }
    },
    {
      id: 'thanhcity', order: 11, name: 'Thanh City', icon: '🎡', difficulty: 4, music: 'thanhcity',
      tagline: 'Bay dọc cầu tàu lúc chiều tím. Toà nhà trượt nhẹ, có gió biển.',
      tips: 'Khe trượt chậm nhưng không đứng yên. Thấy mũi tên vàng là gió biển sắp tới: ⬆ thì bớt nhảy, ⬇ thì nhảy dày hơn.',
      en: {
        name: 'Thanh City', tagline: 'Fly along the pier at dusk. Buildings slide gently in the sea breeze.',
        tips: 'The gaps slide slowly but never stop. A yellow arrow means the sea breeze is coming: ⬆ jump less, ⬇ jump more often.'
      },
      gravity: 0.32, jump: -6.2, speed: 2.7, speedRamp: 0.03, maxSpeed: 3.8,
      gap: 180, gapMin: 145, gapShrink: 2, spawnDist: 245, goal: 15, items: ITEMS,
      mechanics: { movingPipes: { amp: 22, freq: 0.028 }, wind: { strength: 0.09, period: 320, duration: 90 } },
      theme: { sky: ['#5a55c4', '#ffb38a'], pipe: '#17657a', pipeDark: '#0b3a49', ground: '#8a5a3c', groundTop: '#c98f5f', backdrop: 'harbor', pipeStyle: 'building' }
    },
    {
      id: 'storm', order: 12, name: 'Bão tố', icon: '⛈️', difficulty: 5, music: 'storm',
      tagline: 'Sét chớp che mất ống trong tích tắc. Gió mạnh.',
      tips: 'Ghi nhớ vị trí khe trước khi chớp. Nghe tiếng sét là chớp sắp xong.',
      en: {
        name: 'Storm', tagline: 'Lightning hides the pipes for a split second. Strong wind.',
        tips: 'Remember where the gap is before the flash. When you hear the thunder, the flash is almost over.'
      },
      gravity: 0.33, jump: -6.2, speed: 2.9, speedRamp: 0.04, maxSpeed: 4.2,
      gap: 170, gapMin: 135, gapShrink: 2, spawnDist: 235, goal: 15, items: ITEMS,
      mechanics: { wind: { strength: 0.18, period: 260, duration: 90 }, lightning: { chance: 0.006 } },
      theme: { sky: ['#1c1f2b', '#3a4058'], pipe: '#4f5b66', pipeDark: '#2f363d', ground: '#3d4350', groundTop: '#5a6273', backdrop: 'storm', pipeStyle: 'pipe' }
    },
    {
      id: 'chaos', order: 13, name: 'Hỗn loạn', icon: '🌀', difficulty: 5, music: 'chaos',
      tagline: 'Cứ 5 ống đảo trọng lực một lần. Ống còn trượt.',
      tips: 'Thấy chữ SẮP ĐẢO là qua ống kế tiếp trọng lực sẽ đảo: phím nhảy đẩy bạn XUỐNG. Trần cũng gây chết.',
      en: {
        name: 'Chaos', tagline: 'Gravity flips every 5 pipes. The gaps slide too.',
        tips: 'FLIP NEXT means gravity flips after the next pipe: the jump key then pushes you DOWN. The ceiling is deadly too.'
      },
      gravity: 0.3, jump: -5.8, speed: 2.8, speedRamp: 0.04, maxSpeed: 4.3,
      gap: 185, gapMin: 150, gapShrink: 1.5, spawnDist: 240, goal: 15, items: ITEMS,
      mechanics: { flipEvery: 5, flipDelay: 30, movingPipes: { amp: 25, freq: 0.03 } },
      theme: { sky: ['#3a0ca3', '#f72585'], pipe: '#4cc9f0', pipeDark: '#2a7fa6', ground: '#240046', groundTop: '#5a189a', backdrop: 'stars', pipeStyle: 'pipe' }
    }
  ];

  DF.levelById = id => DF.LEVELS.find(l => l.id === id);
  DF.nextLevel = id => { const l = DF.levelById(id); return l ? DF.LEVELS.find(x => x.order === l.order + 1) || null : null; };

  if (typeof module !== 'undefined' && module.exports) module.exports = DF.LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);
