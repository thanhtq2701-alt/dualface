# Dual Face – tài liệu dự án

## Mục tiêu
Flappy Bird nhiều người chơi trên một máy, mỗi người là chính khuôn mặt mình. Thêm chiều sâu bằng **nhiều màn** với cơ chế khác nhau và mở khoá dần, giống cách "Gà nhảy" trên 234player có nhiều màn, nhưng vẫn giữ cốt lõi Flappy.

## Kiến trúc

```
index.html
 ├─ <canvas #ambient>         cảnh nền tràn cửa sổ: DF.Flappy.drawScenery(), mờ và tối hơn
 └─ #stage (400×600, scale bằng transform)
     ├─ <canvas #game>          DF.Flappy.draw()
     ├─ #hud, #countdown        cập nhật bởi app.js theo sự kiện engine
     └─ .overlay (home, levels, ready, pause, results, camera, emoji, help, board, history)
```

| Module | Vai trò |
|---|---|
| `core/util.js` | clamp, rng có seed, xếp hạng (`placements`) |
| `core/i18n.js` | bảng dịch tiếng Anh, `DF.i18n.t()`, đổi ngôn ngữ, tên mặc định theo ngôn ngữ – có test |
| `core/physics.js` | va chạm AABB/tròn, `hitsPipe`, `fall`, `ramp` – thuần, có test |
| `core/tournament.js` | lõi giải đấu: điểm, bảng điểm, tiến trình vòng, vô địch – thuần, có test, repo khác chép về dùng được |
| `core/audio.js` | tiếng động và nhạc nền tổng hợp bằng WebAudio: mỗi màn một kiểu (`STYLES`), giai điệu sinh từ seed, `notes()` thuần có test, `render()` thu ra file để nghe thử |
| `core/input.js` | 4 slot phím (đổi được, lưu trong cài đặt `keys`), cạnh nhấn theo tick, vùng chạm chia cột |
| `core/storage.js` | localStorage: hồ sơ (tên/emoji/ảnh), kỷ lục theo màn, màn mở khoá, cài đặt, lịch sử 100 vòng |
| `core/camera.js` | mở webcam, cắt vùng giữa thành ảnh vuông 128px lật gương |
| `engine/flappy.js` | toàn bộ luật chơi: ống, khe hẹp dần, tốc độ tăng, cơ chế màn, bot, hiệu ứng, vẽ |
| `levels.js` | 13 cấu hình màn |
| `app.js` | máy trạng thái, vòng lặp fixed-step 60Hz, HUD, kết quả, giải đấu, 2 đội, đổi phím, lịch sử và biểu đồ tiến bộ |

Lịch sử dùng khoá `dualface.match-history`, lưu thời gian, màn, cờ bot và kết quả cần thiết (tên/điểm/thứ hạng/lý do chết/pipe index). Chỉ giữ 100 vòng mới nhất trên thiết bị; không lưu ảnh mặt hoặc gửi lịch sử lên server. Biểu đồ vẽ mỗi tên người chơi một đường (tối đa 6 người chơi nhiều nhất), trục ngang là thứ tự vòng chung, bỏ vòng bot.

### Màn hình rộng
Sân chơi luôn là 400×600 để ai cũng thấy như nhau (công bằng trên bảng xếp hạng). Phần trống hai bên là canvas `#ambient` phủ cả cửa sổ: mỗi khung hình `drawAmbient()` (app.js) gọi `drawScenery(ctx, w)` của màn đang hiện để vẽ trời, cảnh xa và mặt đất rộng `w`, ở nửa độ phân giải, phủ một lớp tối. `drawBackdrop()`, `drawHarbor()` và `drawGround()` nhận thêm bề ngang `w`, thêm mây và toà nhà cho đủ thay vì kéo giãn; với `w = 400` hình vẽ giống hệt trước. Bật "giảm chuyển động" thì cảnh nền chỉ vẽ lại mỗi giây một lần.

### Nhạc và âm thanh
- Không có file âm thanh: tiếng động và nhạc đều tạo bằng WebAudio. Mỗi kiểu nhạc là nhịp, giọng, thang âm và vòng hợp âm; giai điệu sinh từ seed nên lần nào nghe cũng giống nhau, vòng 16 ô nhịp, nửa sau khác nửa trước.
- `syncMusic()` (app.js) chọn nhạc theo màn hình: menu một kiểu; từ màn Sẵn sàng tới Kết quả là nhạc của màn; tạm dừng nhỏ lại; ẩn tab thì âm thanh ngủ.
- Nút 🎵 / 🔊 / 🔇 xoay vòng: nhạc và tiếng động → chỉ tiếng động → tắt hết. Nhạc nhỏ hơn tiếng nhảy một chút.

### Vòng lặp
`requestAnimationFrame` + accumulator 1000/60 ms, tối đa 5 bước/khung. Tốc độ game không phụ thuộc tần số quét màn hình (bản v1 bị nhanh gấp đôi trên màn 120Hz).

### Sự kiện engine → UI
`onEvent(name, player, extra)` với `jump | score | hit | clear | wind | flip | lightning | boss | over`. `over` mang theo kết quả đã xếp hạng.

### Luật vòng
- Bắt đầu: chim lơ lửng tới cú nhảy đầu tiên. Từ 2 người, phím chỉ có tác dụng từ lúc hiện "BAY!" (`state.counting` trong `app.js`); một người thì bấm là bay ngay.
- Cú nhảy đầu tiên chỉ làm ống chạy. Ai chưa nhấn thì lơ lửng thêm tối đa `JOIN_TICKS` (120 tick = 2 giây, `player.wait`) và chưa tính va chạm, hết giờ thì rơi. Ống đầu tiên luôn tới sau khoảng này.
- Khách mới mặc định 1 người chơi: để 2 người mà chỉ một người bấm thì vòng luôn kết thúc trước ống đầu tiên.
- ≥2 người: vòng kết thúc 0,75 s sau khi còn ≤1 người sống. Xếp hạng: còn sống > chết muộn hơn > điểm cao hơn.
- 1 người: kết thúc khi chết, mục tiêu là kỷ lục.
- 2 đội (4 người, `team` 0/1 trên từng người): kết thúc khi còn ≤1 đội có người sống. `teamResults()` xếp hạng: đội còn sống > đội có người trụ lâu nhất > tổng ống. Không dùng trong giải đấu.
- Người đạt `goal` ống → màn được tính "qua", mở khoá màn kế. Tuỳ chọn "mở sẵn tất cả màn" cho tiệc đông người.

### Ngôn ngữ (`core/i18n.js`)
- Câu tiếng Việt chính là khoá: `tr('⚡ Chơi nhanh')`. Thiếu bản dịch thì hiện tiếng Việt. Câu cần chia số ít/nhiều có bản dịch là hàm.
- HTML tĩnh gắn `data-i18n`; `title` và `aria-label` tự được dịch. `applyPage()` gom câu gốc một lần lúc mở trang, trước khi `app.js` thêm phần tử động.
- `update()` vẫn ghi câu tiếng Việt vào popup, `draw()` mới dịch, nên mô phỏng và test không phụ thuộc ngôn ngữ.
- Mặc định tiếng Việt. Nút 🌐 ở trang chủ hoặc `?lang=en` đổi ngôn ngữ, lưu ở `dualface.settings` (`lang`).
- Tên mặc định "Bạn 1" và "Player 1" là một: khi hiện (kể cả trong lịch sử, kỷ lục) đều đổi theo ngôn ngữ. Server chặn cả hai kiểu.

## Cấu hình màn (`levels.js`)

| Trường | Ý nghĩa |
|---|---|
| `music` | kiểu nhạc nền trong `DF.audio.music.STYLES` |
| `name, tagline, tips, en` | chữ tiếng Việt, và bản tiếng Anh trong `en: {name, tagline, tips}` |
| `gravity, jump, maxVy` | vật lý chim |
| `speed, speedRamp, maxSpeed` | tốc độ cuộn = min(max, speed + ramp × điểm cao nhất) |
| `gap, gapMin, gapShrink` | khe = max(gapMin, gap − shrink × điểm cao nhất) |
| `spawnDist` | khoảng cách giữa các ống |
| `maxStep` | tâm hai khe liền nhau lệch tối đa bấy nhiêu px (mặc định 200; khe trượt còn dao động thêm quanh vị trí gốc) |
| `goal` | số ống để qua màn |
| `mechanics.movingPipes {amp,freq}` | khe trượt hình sin |
| `mechanics.hazards {chance,kind}` | dơi/thiên thạch sinh cùng ống, `kind: 'bat' | 'rock'` |
| `mechanics.wind {strength,period,duration}` | gió có cảnh báo 50 tick trước; lực thật `windNow` tăng/giảm dần trong `WIND_RAMP` = 20 tick, gió lên chỉ bằng `WIND_UP` = 85% gió xuống |
| `mechanics.lightning {chance}` | mỗi tick có xác suất chớp, che ống khi flash > 0.55 |
| `mechanics.flipEvery` | đảo trọng lực mỗi N ống; báo "SẮP ĐẢO!" trước một ống, ống sau lúc đảo lùi thêm 40px cộng quãng bay lúc đếm ngược |
| `mechanics.flipDelay` | qua ống đảo thì đếm ngược bấy nhiêu tick (chữ chiều sắp đổi + vạch ngắn dần, sự kiện `flipSoon`) rồi mới đảo; không đặt thì đảo ngay. Hỗn loạn: 30 tick |
| `mechanics.icicles {chance}` | nhũ băng dưới ống trên, hai loại ngang nhau: mảnh rơi `ICE_LEAD` tick trước khi người bay đầu tới (bay cao), to không rơi tới khi mọi người đã qua (bay thấp) |
| `mechanics.fireballs {chance}` | xác suất có miệng phun giữa ống này và ống kế; cầu lửa lên tới đỉnh (quanh độ cao khe vừa chui ra) đúng lúc người bay đầu tới, rồi rơi xuống; lúc cảnh báo có 1-3 mũi tên trên miệng phun báo đỉnh thấp/vừa/cao (`fireLevel()`, chia đều khoảng độ cao, không cho biết đỉnh chính xác) |
| `mechanics.mirror` | chỉ lật hình trong `draw()` (ống tới từ bên trái); `update()` giữ nguyên nên bot/test không đổi. Chữ (tên, popup, vật phẩm) được lật lại cho đọc được |
| `mechanics.boss {every,w,extraGap,drift,lockX,slide}` | ống thứ `every` là ống khổng lồ rộng `w`, khe rộng thêm `extraGap`; khi `x > lockX` khe trôi `drift` px/tick ra xa tâm người chơi còn sống, sau đó trượt `slide` px/tick một chiều, chạm biên thì quay lại. Ống sau được lùi thêm `w − pipeW` để giữ khoảng trống |
| `items {chance,kinds}` | vật phẩm giữa hai ống: `shield` (đỡ 1 lần + 45 tick bất tử), `feather` (trọng lực ×0.55, nhảy ×0.78, 360 tick), `small` (size 0.65, 420 tick), `big` (đối thủ size 1.4, 300 tick); thời lượng ở hằng `ITEM_TICKS`, đang có hiệu ứng thì dưới mặt có vạch đếm giờ, 90 tick cuối chuyển đỏ |
| `theme` | `sky[2], pipe, pipeDark, ground, groundTop, backdrop (hills|sunset|city|cave|stars|storm|harbor), pipeStyle (pipe|rock|building)` |

### Giải đấu (`core/tournament.js` + `app.js`)
`state.tournament` là giải do `DF.tournament.create()` tạo: người chơi = slot, vòng = id màn. Sau mỗi vòng `record()` cộng điểm: nhiều người (`scoring: 'place'`) → `N - hạng + 1`; một người (`'score'`) → số ống. `standings()` xếp hạng, bằng điểm thì đồng hạng. Vòng cuối hiện vô địch, hoặc hoà nếu `leaders()` có nhiều người.

Lõi không biết gì về Flappy hay giao diện. Muốn dùng ở repo khác thì chép file này kèm `VERSION`. Chưa có ghép cặp và lịch thi đấu: làm khi biết luật giải của Cờ Chill.
 Rời về trang chủ/đổi màn sẽ huỷ giải. Gỡ lỗi: `?bots=1&players=3&tour=volcano` bắt đầu giải từ màn đó.

### Ảnh kết quả
`shareResult()` vẽ canvas 720×480 (nền theo theme màn, mặt người thắng + vương miện, bảng xếp hạng), ưu tiên `navigator.share` với file (điện thoại), không có thì tải về `dualface-<level>.png`.

### Tay cầm
`DF.input.pollGamepads()` gọi mỗi khung khi đang chơi; tay cầm thứ i → người chơi i; nút 0-3 là nhảy (cạnh nhấn).

### Bảng xếp hạng & thống kê online (`server/`, `web/js/core/api.js`)
- Server Node thuần: phục vụ `index.html` + `web/` (whitelist, không lộ `server/`, `tests/`), API `/api/*`, giới hạn 60 req/phút/IP. IP lấy từ `CF-Connecting-IP` khi chạy trên Render (biến `RENDER` do Render tự đặt), nơi khác lấy từ kết nối; không tin `X-Forwarded-For`. Mọi câu trả lời kèm `SAFETY_HEADERS` (CSP, `nosniff`, `Referrer-Policy`, `Permissions-Policy`); CSP lặp lại trong thẻ `<meta>` của `index.html` cho GitHub Pages.
- Kho điểm và thống kê: Upstash Redis REST hoặc bộ nhớ khi thiếu biến môi trường. Store có interface `submit/top/bests/recordStats/stats`; test dùng một Redis giả nói giao thức REST nên không cần mạng.
- Bảng (`board`) = một màn hoặc `total`; kỳ (`period`) = `all` hoặc `week` (tuần ISO theo giờ Việt Nam, reset 0h thứ Hai).
- Khoá: `df:v2:scores:<board>` (mọi lúc, member = `<pid>:<tên>`), `df:v2:wk:<YYYY-Www>:<board>` (tuần, EXPIRE 21 ngày), `df:v2:meta:<board>` (hash member → `{name, emoji, at}`), `df:v2:built:total` (cờ đã dựng bảng tổng), `df:v2:stats:<level>` (hash lượt chơi, reason và pipe index).
- Gửi điểm: đọc kỷ lục cũ mọi lúc + tuần, rồi trong một pipeline `ZADD GT` từng màn và `ZINCRBY` bảng tổng đúng phần tăng. Các lần gửi của cùng một người chạy lần lượt để không cộng trùng; hàng đợi nằm trong bộ nhớ nên chỉ đúng khi có một server chạy, nhiều server thì phải chuyển sang script Lua.
- Server khởi động gọi `rebuildTotal()` một lần để dựng bảng tổng từ kỷ lục có trước tính năng; có cờ nên không chạy lại.
- Danh tính: mỗi trình duyệt tự sinh `pid` (localStorage `dualface.pid`). Một dòng = một tên trên một máy, giống kiểu slither.io/snake.io: không cần tài khoản, trùng tên khác máy vẫn là hai dòng. Server không trả `pid` ra ngoài, chỉ trả cờ `me`.
- Tên: bỏ ký tự điều khiển/ẩn, tối đa 10 ký tự, chặn tên mặc định (`Bạn N`, `Player N`, `P N`, `Người chơi`). Client escape HTML mọi dữ liệu người chơi khi hiện (tên, biểu tượng, ảnh, phím, kỷ lục), kể cả dữ liệu đọc từ localStorage.
- Client: `DF.api` tự tắt khi chạy từ `file://`, trên `*.github.io`, hoặc khi `/api/health` không trả lời. Sau mỗi vòng, điểm > 0 của từng người được gửi với tên + emoji; màn kết quả hiện top 10, lưới chọn màn hiện 🌍 kỷ lục thế giới.
- Thống kê cân bằng: sau mỗi vòng (trừ vòng có bot) client gửi level, số người và `{at, reason}` của từng kết quả; payload không có pid, tên hay ảnh. Server cộng `plays`, `r:<reason>` và `p:<index>`; người sống có reason `alive`, pipe index từ 30 trở lên vào chung bucket `30+`. `GET /api/stats` chỉ trả số liệu tổng hợp cho mọi màn, đọc bằng một lần gọi pipeline (`hgetallMany`). Xem nhanh: `?screen=stats`.
- Chống gian lận một phần: điểm phải kèm vé có chữ ký HMAC và đủ thời gian chơi (v3.0.2). Ai xin vé rồi chờ đủ giờ vẫn gửi được điểm giả; chặn hẳn thì cần tài khoản.

## Đã làm
- v2.0: 8 màn, 1-4 người, HUD, kết quả, kỷ lục, mở khoá, test, CI. (16/11/2026)
- v2.1: vật phẩm, màn Băng giá & Núi lửa (10 màn), giải đấu, lưu ảnh kết quả, tay cầm. (16/11/2026)
- v2.2: server + Upstash, bảng xếp hạng online, render.yaml. (16/11/2026)
- v2.3: kỷ lục theo mã máy + tên, chặn tên mặc định, chống chèn HTML. Deploy Render không Upstash (BXH tạm). Sửa CI cho Node 22, README có ảnh. (17/11/2026)
- Live: https://dualface.onrender.com, BXH trên Upstash dùng chung DB với Hackathon. (21/11/2026)
- v2.4: bảng xếp hạng tuần + tổng 10 màn, màn hình Xếp hạng, màn kết quả chuyển tuần/mọi lúc. (21/11/2026)
- Thống kê độ khó theo màn và lịch sử trận/biểu đồ điểm cục bộ; không lưu ảnh mặt. (22/11/2026)
- v2.5: màn Gương & Ống khổng lồ (12 màn), chế độ 2 đội, đổi phím nhảy (sửa lỗi P vừa nhảy vừa tạm dừng), biểu đồ theo từng người, trang `?screen=stats`, bỏ vòng bot khỏi thống kê. (24/11/2026)
- v2.6: giao diện tiếng Anh cho mọi màn hình, chữ trên canvas, ảnh kết quả và 12 màn; tiếng Việt vẫn là mặc định. (12/12/2026)
- v2.6.1: bắt đầu vòng công bằng: khách mới mặc định 1 người, không nhận phím lúc đếm 3-2-1 khi chơi từ 2 người, người bấm chậm có 2 giây để vào cuộc. (14/12/2026)
- v2.6.2: mọi nút cao ít nhất 44px; 🔊 và ⛶ giữ hình 38px, vùng bấm 44px để không chạm HUD 4 người. (14/12/2026)
- v2.7: màn 13 Thành phố của Thanh: nền cầu tàu của Thanh's City (`drawHarbor()`), dùng lại cơ chế khe trượt và gió. (14/12/2026)
- v2.7.1: tách lõi giải đấu ra `core/tournament.js`, có test; người bằng điểm trong giải được ghi đồng hạng. (14/12/2026)
- v2.8: cân bằng theo lần chơi thật đầu tiên: nhũ băng và cầu lửa nguy hiểm thật mà luôn né được, Ống khổng lồ khó hơn, gió yếu đi khoảng 10%, Hỗn loạn báo trước khi đảo, xếp lại thứ tự màn (`id` giữ nguyên), màn Thành phố của Thanh đổi tên thành Thanh City. (14/12/2026)
- v2.9: màn hình rộng có cảnh của màn tràn ra hai bên khung chơi; đếm 3-2-1 nhanh hơn (khoảng 2 giây thay vì 3,1). (15/12/2026)
- v3.0: nhạc riêng từng màn (tạo bằng code), nút âm thanh ba chế độ, cảnh nền thêm chi tiết nhỏ chuyển động chậm. (15/12/2026)
- v3.0.1: biển dẫn về Thanh's City ở cuối trang chủ (logo, liên kết tới Cầu tàu vui chơi và bốn sản phẩm khác, mở tab mới); danh sách nằm ở hằng số `CITY_SIGN` trong `app.js`. (15/12/2026)
- v3.0.2: chặn gửi điểm giả. Mỗi vòng xin vé `POST /api/round` (HMAC, khoá `SCORE_SECRET`); `POST /api/scores` bắt buộc có vé đúng màn, còn hạn, mỗi tên một lần, và đủ thời gian chơi thật cho số ống; giới hạn xin vé và gửi điểm theo IP. (18/12/2026)
- `tools/purge-scores.js`: chủ dự án chạy trên máy với 2 biến Upstash để dọn điểm giả; mặc định chỉ liệt kê dòng có điểm từ 500 trở lên, `--apply` mới xoá (`ZREM`/`HDEL` ở bảng mọi lúc, 4 tuần gần nhất, bảng tổng và meta). (19/12/2026)
- v3.0.3: người còn tên mặc định đặt tên ngay ở màn kết quả (`claimForm`/`claimScore` trong `app.js`), điểm vòng vừa chơi gửi bằng vé của vòng và tên được giữ cho vòng sau; Enter trong ô tên không mở vòng mới; vòng có bot không gửi điểm online. (19/12/2026)
- v3.0.4: giới hạn độ lệch tâm giữa hai khe liền nhau (`maxStep`, mặc định 200px) trong `spawnPipe()`, vẫn gọi số ngẫu nhiên một lần như cũ. Đo bằng bot 300 ván mỗi màn: lệch từ 200px trở lên làm bot chết 21-100% mỗi ống. Sau sửa, tỉ lệ bot qua màn: Hoàng hôn 62,7% → 71,0%, Hỗn loạn 78,0% → 82,7%, các màn khác lệch không quá 3 điểm. (19/12/2026)
- v3.0.5: gió dịu hơn theo góp ý chơi thử: lực gió thật (`windNow`) tăng/giảm dần trong 20 tick thay vì ập tới trong một tick, gió lên chỉ bằng 85% gió xuống; `wind` vẫn là gió đã báo để vẽ mũi tên. Đo bằng bot: gần như mọi cái chết ở ba màn có gió xảy ra lúc gió lên (gấp 10-30 lần lúc lặng). Tỉ lệ bot qua màn: Gió lốc 21,7% → 26,7%, Thanh City 44,3% → 54,0%, Bão tố 11,7% → 14,0%. (19/12/2026)
- v3.0.6: Hỗn loạn đếm ngược 0,5 giây (`mechanics.flipDelay: 30`) trước khi đảo trọng lực, có vạch và tiếng "tích"; ống sau ống đảo lùi thêm quãng bay lúc đếm nên thời gian sau khi đảo giữ như cũ. Đo bằng bot có thời gian phản xạ: không đếm thì người phản xạ 0,5 giây chết 66% ở ống ngay sau lúc đảo, đếm 0,5 giây còn khoảng 1%; đếm ngắn hơn chưa đủ cho người phản xạ chậm, dài hơn không giảm thêm. Bản tiếng Anh của "⬆ ĐẢO NGƯỢC" đổi thành "⬆ UPSIDE DOWN" để đọc đúng cả lúc đang đếm. (19/12/2026)
- v3.0.7: chỉ thêm phần vẽ theo góp ý chơi thử. Núi lửa: lúc cảnh báo có 1-3 mũi tên trên miệng phun báo cầu lửa lên thấp/vừa/cao; chủ dự án không muốn vạch ngang đúng độ cao vì người chơi canh theo được, giảm độ khó nhiều. Vật phẩm thu nhỏ/phình to/nhẹ tênh: vạch đếm giờ dưới mặt, hai hiệu ứng thì hai vạch xếp chồng, 1,5 giây cuối chuyển đỏ (không nhấp nháy vì trùng khiên). Thời lượng vật phẩm gom vào `ITEM_TICKS`, giá trị không đổi. (19/12/2026)
- Server: địa chỉ hỏng (`//`, `/%`) trả 400 thay vì làm dừng tiến trình; đường dẫn tĩnh được giải mã và gộp `..` trước khi so với danh sách được phép (`parseTarget()`). (25/12/2026)
- README tiếng Anh; bản tiếng Việt chuyển sang `README.vi.md`, API có bản tiếng Anh ở `docs/API.md`. (25/12/2026)
- v3.0.8: sửa chỗ người chơi bằng điện thoại dễ hiểu lầm. Chữ nhắc bắt đầu trên canvas theo loại màn hình (`DF.input.isTouch()`), nhiều người thì nhắc chạm cột của mình; màn Sẵn sàng cũng nhắc theo số người; câu giới thiệu ở trang chủ đổi "cùng một bàn phím" thành "cùng một máy"; ô đổi phím ẩn bằng `@media (pointer: coarse)`; nút bỏ ảnh chỉ có khi đã chụp; ảnh mặt lấp đầy vòng tròn vì bỏ khoảng đệm mặc định của nút. Luật chơi không đổi. (25/12/2026)
- Server: giới hạn tần suất không còn né được bằng cách đổi `X-Forwarded-For` mỗi lần gửi (`senderIp()`). Trước đây 70 yêu cầu liền nhau qua hết cả 70, giờ chỉ 60. (25/12/2026)
- Bảo vệ trang: thêm CSP và ba header cho trình duyệt; tên, biểu tượng, ảnh, phím và kỷ lục đọc từ localStorage đều qua `esc()` trước khi vào `innerHTML`. Trước đó, ai đặt sẵn mã HTML vào dữ liệu lưu trong trình duyệt của máy thì mã chạy khi mở trang; link từ xa và ô nhập tên thì không làm được. Đã chơi thử tự động trên Chrome, Firefox 162 và WebKit 27.2, qua server, bản tĩnh và mở thẳng `index.html`: không gì bị CSP chặn nhầm. (25/12/2026)
- v3.0.9: camera luôn tắt khi rời màn chụp, kể cả lúc trình duyệt còn hỏi quyền (`turn`, `ask()` trong `camera.js`); các lần xin camera đợi nhau vì xin chồng thì Chrome tắt cả hai luồng. Gỡ `old/index-v1.html` khỏi repo. Test chạy `app.js` thật để chắc ảnh mặt không nằm trong yêu cầu nào. (25/12/2026)
- Server: các lần gửi điểm của cùng một người chạy lần lượt, vì gửi cùng lúc thì bảng tổng cộng trùng (đo được: 10 lần gửi 5 ống cùng lúc cho tổng 50 thay vì 5); kết quả đọc bảng và thống kê được nhớ 30 giây để đỡ tốn hạn mức Upstash, có kỷ lục mới thì quên ngay; ô biểu tượng chỉ nhận 18 biểu tượng của game (`EMOJIS` trong `util.js`), trước đó nhận cả chữ. Khoá Redis không đổi. (25/12/2026)
- `docs/PLAYTEST.en.md`: ba câu chuyện chơi thử trong README kèm bảng số liệu, bằng tiếng Anh. README ghi rõ AI viết toàn bộ code; ảnh đầu trang dùng khuôn mặt vẽ. (25/12/2026)
- v3.0.10: camera bị ngắt lúc đang mở thì khoá nút chụp và báo (`onLost` trong `camera.js`); màn Sẵn sàng ẩn tên phím và câu nhắc Esc trên màn hình cảm ứng (`pointer: coarse`, như ô đổi phím); trên GitHub Pages không hỏi `/api/health` nữa nên console hết lỗi 404; "Vòng đơn" tiếng Anh đổi thành "One round"; mô tả trang có thêm tiếng Anh; `npm run shot` báo cả file thiếu và thứ bị CSP chặn. (25/12/2026)
- v3.0.11: 12 thẻ script có `defer`. Thẻ `<meta>` CSP (#29) làm Chrome thôi tải trước, nên các file tải lần lượt và trang tiếng Anh hiện tiếng Việt trong lúc chờ. Đo trên localhost giả lập mạng điện thoại: dùng được sau 2,4 giây → 1,0 giây, mạng chậm 4,2 → 1,8 giây. (25/12/2026)
- v3.0.12: `<html>` mang class `loading` giấu chữ và nút (trừ tên game) tới khi `applyLang()` đặt xong ngôn ngữ, vì chữ viết sẵn trong `index.html` là tiếng Việt. (25/12/2026)

## Ý tưởng tiếp theo
- Thách đấu qua link: "An đạt 12 ống ở Núi lửa, vượt được không?" (chủ sở hữu hoãn lại).
- Cài lên điện thoại như app (manifest + icon, mở toàn màn hình).
- Chỉnh độ khó theo số liệu `/api/stats` khi đã có người chơi thật.
