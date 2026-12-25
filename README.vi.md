# Dual Face 🐥

**Flappy Bird bằng chính khuôn mặt bạn.** 1-4 người cùng một máy, 13 màn chơi, vật phẩm phá nhau, giải đấu, đấu 2 đội và bảng xếp hạng online.

[English](README.md) · **Tiếng Việt**

[![Chơi ngay](https://img.shields.io/badge/%E2%96%B6%20Ch%C6%A1i%20ngay-dualface.onrender.com-ffb703?style=for-the-badge)](https://dualface.onrender.com/)
[![CI](https://github.com/thanhtq2701-alt/dualface/actions/workflows/ci.yml/badge.svg)](https://github.com/thanhtq2701-alt/dualface/actions/workflows/ci.yml)
![No build](https://img.shields.io/badge/build-kh%C3%B4ng%20c%E1%BA%A7n-2ec4b6)
![Dependencies](https://img.shields.io/badge/dependencies-0-2ec4b6)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

| Trang chủ | 4 người cùng chơi | Kết quả | Bảng xếp hạng |
|:---:|:---:|:---:|:---:|
| <img src="docs/images/home.png" width="200" alt="Trang chủ: chọn số người, chụp mặt"> | <img src="docs/images/play-4p.png" width="200" alt="Bốn người chơi ở màn Hỗn loạn"> | <img src="docs/images/results.png" width="200" alt="Màn kết quả với bảng xếp hạng tuần của màn"> | <img src="docs/images/board.png" width="200" alt="Bảng xếp hạng tổng các màn trong tuần"> |

*Ảnh chụp trên máy, tên người chơi là tên bịa.*

> Bản tĩnh không có bảng xếp hạng online: [thanhtq2701-alt.github.io/dualface](https://thanhtq2701-alt.github.io/dualface/)

Tác giả: Thanh Tran, học sinh THPT, làm cùng công cụ AI ([ai làm gì](#ai-làm-gì)). Một công trình của Thanh's City: [Cầu tàu vui chơi](https://thanhcity.onrender.com/#khu-vui-choi).

## Cách chơi

1. Chọn số người, mỗi người **bấm vào ảnh để chụp mặt** bằng webcam (hoặc chọn emoji).
2. Chọn màn. Đạt đủ số ống mục tiêu để mở màn kế tiếp.
3. Mỗi người một phím nhảy. Ai bay lâu nhất thắng vòng.

| Người | Phím nhảy | Tay cầm | Điện thoại |
|---|---|---|---|
| 🔵 P1 | `Space` / `W` | tay cầm 1, nút A | chạm cột 1 |
| 🔴 P2 | `↑` / `Enter` | tay cầm 2, nút A | chạm cột 2 |
| 🟢 P3 | `I` / `P` | tay cầm 3, nút A | chạm cột 3 |
| 🟣 P4 | `X` / `Numpad 0` | tay cầm 4, nút A | chạm cột 4 |

Bấm nút **⌨️** dưới tên mỗi người ở trang chủ để đổi sang phím khác (`↺ Phím` để về mặc định). `Esc` để tạm dừng; `P` cũng tạm dừng khi không phải phím nhảy của ai đang chơi.

### Chế độ & vật phẩm

- **Vòng đơn**: chơi một màn, mở khoá dần như các game nhiều màn trên 234player.
- **Giải đấu**: chơi lần lượt 13 màn, cộng điểm theo hạng mỗi vòng, cuối giải có nhà vô địch.
- **2 đội** (khi chơi 4 người): P1 + P2 đấu P3 + P4. Đội còn người bay cuối cùng thắng vòng.
- **Vật phẩm** (từ màn 2): 🛡️ khiên đỡ một lần · 🪶 bay nhẹ · 🍄 thu nhỏ bản thân · 🎈 làm đối thủ phình to.
- **Lưu ảnh kết quả**: ảnh PNG có mặt người thắng đội vương miện, để khoe.
- **Bảng xếp hạng online**, không cần tài khoản, đặt tên riêng là được lên bảng:
  - **Tuần này**: reset 0h thứ Hai giờ Việt Nam, người mới luôn có cơ hội lên top.
  - **Mọi lúc**: kỷ lục giữ mãi.
  - **Tổng các màn**: cộng kỷ lục của bạn ở mọi màn để tìm người giỏi nhất.
- **Nhạc riêng từng màn**: tạo bằng code (WebAudio), không cần file. Nút 🎵 đổi lần lượt: nhạc và tiếng động → chỉ tiếng động → tắt hết.
- **Màn hình rộng**: khung chơi giữ 400×600 cho công bằng, cảnh của màn tràn ra hai bên.
- **Tiếng Việt / English**: đổi bằng nút 🌐 ở trang chủ, hoặc mở link có `?lang=en`.
- **Lịch sử & tiến bộ**: 100 vòng gần nhất lưu trên máy, biểu đồ số ống của từng người (không tính vòng bot).

### 13 màn

| # | Màn | Cơ chế | Độ khó |
|---|---|---|---|
| 1 | 🌱 Đồng cỏ | Làm quen, khe rộng | ★☆☆☆☆ |
| 2 | 🌇 Hoàng hôn | Nhanh dần, khe hẹp dần, bắt đầu có vật phẩm | ★★☆☆☆ |
| 3 | 🪞 Gương | Lật ngược: bay từ phải sang trái, khe trượt nhẹ | ★★☆☆☆ |
| 4 | 🌃 Thành phố đêm | Khe trượt lên xuống | ★★★☆☆ |
| 5 | 👹 Ống khổng lồ | Cứ 3 ống có một ống khổng lồ, khe chạy trốn bạn rồi còn trượt khi bạn ở trong | ★★★☆☆ |
| 6 | 🪨 Hang động | Nhũ đá sát nhau, dơi bay qua khe | ★★★☆☆ |
| 7 | 🧊 Băng giá | Nhũ băng mảnh rơi trước mặt, nhũ băng to chắn khe | ★★★☆☆ |
| 8 | 🌙 Mặt trăng | Trọng lực thấp, thiên thạch | ★★★★☆ |
| 9 | 🌋 Núi lửa | Cầu lửa phun lên giữa hai ống, đúng lúc bạn bay qua | ★★★★☆ |
| 10 | 🌬️ Gió lốc | Gió thổi lên/xuống, có cảnh báo | ★★★★☆ |
| 11 | 🎡 Thanh City | Cầu tàu lúc chiều tím, toà nhà trượt nhẹ, có gió biển | ★★★★☆ |
| 12 | ⛈️ Bão tố | Sét chớp che ống, gió mạnh | ★★★★★ |
| 13 | 🌀 Hỗn loạn | Đảo trọng lực mỗi 5 ống, có báo trước một ống | ★★★★★ |

## Quyền riêng tư

- Ảnh mặt **chỉ lưu trong trình duyệt của bạn**, không bao giờ gửi lên máy chủ. Ai dùng chung trình duyệt cũng thấy được, tới khi bạn bấm **✖ Ảnh** để bỏ.
- Ảnh kết quả mà bạn lưu hoặc chia sẻ có khuôn mặt người chơi.
- Bảng xếp hạng chỉ nhận tên, emoji và số ống.
- Mỗi trình duyệt có một mã ngẫu nhiên để kỷ lục của bạn không bị người trùng tên ghi đè. Mã này không hiện cho ai.

## Chạy trên máy

Cần Node 22 trở lên. Không cần `npm install`.

```bash
npm start            # game + API bảng xếp hạng: http://localhost:8080
npm test             # 105 test: vật lý, chạm ống, bắt đầu vòng, giải đấu, bot qua được từng màn, camera, không gửi ảnh mặt, không chen mã qua tên hay ảnh, vật phẩm, cơ chế màn, nhạc, 2 đội, đổi phím, bản dịch, API, Redis giả, lịch sử
npm run shot         # (sau npm start) chụp các màn bằng Chrome headless, báo lỗi console
```

Tham số URL để thử nhanh: `?screen=levels`, `?screen=board&board=total&period=week`, `?level=city&bots=1&players=3`, `?bots=1&players=3&tour=volcano`, `?bots=1&players=4&mode=team`, `?screen=history`, `?screen=stats` (thống kê độ khó từ `/api/stats`). Thêm `lang=en` hoặc `lang=vi` để chọn ngôn ngữ.

## Deploy

**Render** (đang dùng): Dashboard → New → **Blueprint** → chọn repo này. Render đọc [`render.yaml`](render.yaml) và chạy `node server/index.js`. Kiểm tra tại `/api/health`.

Mặc định bảng xếp hạng lưu trong bộ nhớ: mất khi server ngủ (15 phút không ai chơi) hoặc deploy lại, và game ghi rõ "tạm" cho người chơi. Muốn giữ lâu dài, thêm hai biến `UPSTASH_REDIS_REST_URL` và `UPSTASH_REDIS_REST_TOKEN` trong tab Environment của service. Có thể dùng chung một database Upstash với dự án khác vì Dual Face chỉ dùng khoá `df:v2:*`.

**GitHub Pages** tự deploy bản tĩnh từ nhánh `main`. Game tự ẩn phần online khi không có máy chủ.

Lịch sử trận và biểu đồ tiến bộ chỉ lưu trên thiết bị hiện tại, giữ tối đa 100 vòng gần nhất; không lưu ảnh mặt và không đồng bộ dữ liệu này lên server.

### API

| Method | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/api/health` | `{ok, store}`, `store` là `upstash` hoặc `memory` |
| GET | `/api/scores?board=<màn\|total>&period=<all\|week>&pid=<mã máy>` | top 10; dòng của máy này có `me: true`; kèm `week`, `resetsAt` |
| GET | `/api/bests?pid=<mã máy>` | kỷ lục mọi lúc cao nhất từng màn |
| POST | `/api/round` | `{level, players}` lúc vòng bắt đầu, trả `{token}`: vé có chữ ký của server, ghi giờ bắt đầu |
| POST | `/api/scores` | `{level, pid, name, score, emoji, token}`, ghi khi cao hơn kỷ lục cũ (mọi lúc và tuần), trả `top` + `topWeek` |
| POST | `/api/stats` | `{level, players, deaths:[{at, reason}]}`, ghi một lượt chơi và kết quả từng người; không gửi pid, tên hoặc ảnh |
| GET | `/api/stats` | `{stats: {<màn>: {plays, reasons, pipes}}}`; thống kê tổng hợp của mọi màn |

`reason` là `pipe`, `ground`, `ceiling`, `icicle`, `fire`, `hazard` hoặc `alive`; `at` là số ống đã qua khi chết (người sống dùng điểm hiện tại). Index 30 trở lên được gộp thành bucket `30+`. Vòng có bot không được gửi. Tên bảng xếp hạng tối đa 10 ký tự, tên mặc định như "Bạn 1" bị từ chối. Giới hạn 60 yêu cầu mỗi phút mỗi IP; riêng xin vé 60 lần và gửi điểm 100 lần mỗi 10 phút. IP lấy từ giá trị đầu của `X-Forwarded-For`, người gửi giả được, nên giới hạn này chưa chặn được người cố tình.

Điểm chỉ được nhận khi kèm vé đúng màn, còn hạn (2 giờ), mỗi tên dùng vé một lần (tối đa bằng số người của vòng), và từ lúc xin vé đã đủ thời gian bay qua chừng ấy ống ở tốc độ tối đa của màn (`spawnDist / maxSpeed`, nới 20%). Sai thì trả 400 `round` hoặc `time`. Cách này không chặn được 100% vì game chạy ở trình duyệt, nhưng gửi điểm thẳng từ console không còn lên bảng.

Dọn điểm giả đã lọt lên bảng: đặt `UPSTASH_REDIS_REST_URL` và `UPSTASH_REDIS_REST_TOKEN` trong terminal rồi chạy `node tools/purge-scores.js` (chỉ liệt kê dòng có điểm từ 500 trở lên, đổi bằng `--min`), xem lại danh sách, sau đó thêm `--apply` để xoá các dòng đó khỏi mọi bảng (mọi lúc, tuần, tổng) và meta. Script chỉ dùng `ZREM`/`HDEL` trên khoá `df:v2:`.

## Cấu trúc

```
index.html            điểm vào duy nhất
web/css/style.css     giao diện
web/js/core/          util, i18n (bản dịch), physics, tournament (lõi giải đấu), audio (tiếng động và nhạc), input (phím/chạm/tay cầm), storage, camera, api
web/js/engine/        flappy.js: engine dùng chung cho mọi màn (ống, vật phẩm, cơ chế, vẽ, bot)
web/js/levels.js      cấu hình 13 màn
web/js/app.js         màn hình, vòng lặp 60Hz, HUD, giải đấu, ảnh kết quả, bảng online
server/               index.js (tĩnh + API, Node thuần), store.js (Upstash REST hoặc bộ nhớ)
tests/                node --test
tools/                serve.js (server tĩnh), screenshot.js (Chrome headless qua DevTools Protocol), purge-scores.js (dọn điểm giả trên Upstash)
docs/                 PROJECT.md (kiến trúc, cách thêm màn, lộ trình), PLAYTEST.md, PLAYTEST.en.md và API.md (tiếng Anh), images/
render.yaml           Render Blueprint
```

Thêm một màn = thêm một object vào [`web/js/levels.js`](web/js/levels.js). Chi tiết trong [docs/PROJECT.md](docs/PROJECT.md).

## Ai làm gì

- **Thanh:** nghĩ ra ý tưởng chơi bằng mặt thật và ý tưởng các màn, sắp xếp lại rồi giao cho AI làm; chơi thử, quyết định sửa gì, bỏ gì. Bản đầu tiên ngày 03/02/2026 ([một file, 2 người chơi](https://github.com/thanhtq2701-alt/dualface/blob/80a223541e40f1db6768fa341a9fa5bc9e2fb45c/index.html)) do Thanh lên ý tưởng, AI viết code.
- **AI:** viết toàn bộ code, cả bản tháng 2 lẫn bản hiện tại (từ tháng 11/2026); Thanh không tự gõ dòng code nào. Công cụ của bản hiện tại là Claude và Copilot, cũng viết test, chạy thử nghiệm bằng bot, soạn mô tả PR và README.

## Lộ trình

- Chỉnh độ khó từng màn theo số liệu `/api/stats` sau khi có người chơi thật.
- Thách đấu qua link, cài lên điện thoại như app (đang hoãn).

## Giấy phép

[Apache-2.0](LICENSE)
