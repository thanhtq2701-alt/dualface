# Dual Face – ghi chú cho trợ lý

Trò Flappy Bird 1-4 người dùng mặt thật (webcam), nhiều màn. Trang tĩnh, không bundler, không framework.

## Nguyên tắc
- Bản chất sản phẩm là **Flappy + mặt người chơi**. Màn mới = biến thể Flappy (cấu hình/cơ chế trong `web/js/levels.js`), không thêm thể loại trò khác.
- Script là classic `<script>` với namespace `window.DF` để chạy được cả từ `file://`; các file thuần logic (util, physics, tournament, engine, levels) có thêm `module.exports` để test trong Node.
- `DF.Flappy.update()` không được đụng DOM/canvas; mọi thứ vẽ nằm trong `draw()`. Test mô phỏng dựa vào điều này.
- Ngôn ngữ giao diện: tiếng Việt (mặc định) và tiếng Anh. Câu tiếng Việt là khoá dịch: trong JS bọc `tr('câu')`, trong `index.html` gắn `data-i18n`, rồi thêm bản tiếng Anh vào `web/js/core/i18n.js`. Canvas chỉ dịch trong `draw()`. Không ghép câu từ nhiều mảnh, dùng `{tên}` để chèn. `tests/i18n.test.js` báo câu thiếu. Thông báo lỗi của server vẫn là tiếng Việt.
- `web/js/core/tournament.js` là lõi giải đấu để repo khác (Cờ Chill) chép về dùng: không đưa Flappy, màn chơi, DOM hay chữ giao diện vào. Đổi cách dùng hàm hoặc dữ liệu thì tăng `VERSION`.
- Cảnh nền (`drawBackdrop`) chỉ thêm chi tiết nhỏ, mờ, chậm, không giống vật cản của màn: không được làm người chơi phân tâm.
- CSP viết ở hai nơi phải giống nhau: thẻ `<meta>` trong `index.html` và `SAFETY_HEADERS` trong `server/index.js` (có test so). Không viết script hay `onclick` thẳng trong HTML. Muốn thêm file ảnh, font hay gọi trang khác thì phải nới CSP ở cả hai nơi.
- Dữ liệu người chơi (tên, biểu tượng, ảnh, kỷ lục) đưa vào `innerHTML` phải qua `esc()`; `tests/app.test.js` kiểm tra điều này ở từng màn hình.
- Giữ nút to (≥44px), có `focus-visible`, có phím tắt.
- Sân chơi logic 400×600, scale bằng `transform` trên `#stage`; overlay HTML nằm trong `#stage` nên luôn khớp canvas.

## Thanh's City
- Dual Face là công trình **Cầu tàu vui chơi** (mã `khu-vui-choi`) của Thanh's City: https://thanhcity.onrender.com/#khu-vui-choi. Câu giới thiệu trên thành phố: "Flappy Bird bằng khuôn mặt bạn". Thành phố chỉ dẫn link tới đây, không dùng chung đăng nhập, cơ sở dữ liệu hay theo dõi người dùng.
- Biển dẫn: `#city-sign` cuối trang chủ (`index.html`), vẽ bằng `renderCitySign()` trong `web/js/app.js`. Danh sách sản phẩm nằm ở một hằng số duy nhất `CITY_SIGN` trong cùng file, chỉ sửa ở đó; sau này thay bằng danh sách chung của thành phố. Chỉ là link mở tab mới: không cookie, không lưu gì, không gọi mạng thêm. Chỉ hiện ở trang chủ, nằm dưới mọi nút.
- `CHANGELOG.md` là nguồn cho bản tin tuần của thành phố: PR nào đổi thứ người chơi thấy được thì thêm một dòng tiếng Việt, viết cho người chơi, gọn để chép sang bản tin, kèm số PR. Nhóm theo ngày lên `main`, mới nhất ở trên. Chỉ ghi điều đã merge, không phóng đại, không ghi số người dùng hay hiệu quả chưa đo. Lịch sử kỹ thuật vẫn ở "Đã làm" của `docs/PROJECT.md`.
- Khi được xin "tư liệu bản tin": chỉ liệt kê sự thật lấy từ `CHANGELOG.md` và git log. Repo không viết bản tin và không sửa repo thành phố.
- Đổi tên, địa chỉ, phạm vi hay câu giới thiệu trên thành phố: báo chủ thành phố để hai bên đổi cùng lúc, không tự đổi một phía.

### Hướng phát triển
- Dual Face đang chạy và làm tiếp theo kế hoạch riêng. Việc lớn thì đề xuất trước, chờ chủ dự án duyệt. Có lúc tạm dừng theo lịch của Thanh; khi đó chỉ sửa khi trang hỏng.
- Việc tiếp theo giữ như "Ý tưởng tiếp theo" trong `docs/PROJECT.md` (thách đấu qua link đang hoãn, cài lên điện thoại như app, chỉnh độ khó theo `/api/stats` khi có người chơi thật) và danh sách "Cần chơi thử thật" trong `docs/PLAYTEST.md`.
- Lõi giải đấu `web/js/core/tournament.js` giữ sạch như mục Nguyên tắc, nhưng chưa làm thêm gì cho Cờ Chill. Bộ máy dùng chung hoãn tới khi Cờ Chill thật sự cần giải đấu; không tách mã chỉ vì "sau này dùng chung".

## Lệnh
- `npm start` → server Node (tĩnh + API, `server/index.js`) cổng 8080; `npm run static` → chỉ tĩnh. `npm test` → `node --test "tests/*.test.js"`.
- Deploy: chạy thật tại https://dualface.onrender.com (Render Blueprint `render.yaml`, tự deploy khi push main). BXH lưu trên Upstash, dùng chung database với repo Hackathon (khoá khác: `df:v2:*` vs `fc:`/`room:`); 2 biến Upstash đặt trong Environment của service, không nằm trong repo. Thiếu biến thì server tự về bộ nhớ tạm và game ghi "tạm". Biến `SCORE_SECRET` (Render tự sinh qua `render.yaml`) là khoá ký vé vòng chơi; thiếu thì server tạo khoá ngẫu nhiên mỗi lần khởi động. GitHub Pages deploy bản tĩnh từ nhánh main. Không gửi ảnh mặt lên server.
- `npm test` dùng mẫu `"tests/*.test.js"` vì Node 22 không nhận tham số thư mục. CI chạy Node 22 và 24.
- `README.md` là tiếng Anh, `README.vi.md` là tiếng Việt: đổi số liệu hay tính năng thì sửa cả hai. API tả bằng tiếng Anh ở `docs/API.md`.
- Ảnh README ở `docs/images/`, chụp trên localhost với tên bịa; ảnh khung game lấy từ `var/shots/*-stage.png` sau `npm run shot`.
- `npm run shot` (sau `npm start`): chụp & kiểm tra lỗi console qua DevTools Protocol; tham số URL gỡ lỗi: `?screen=levels`, `?screen=board&board=total&period=week`, `?level=city&bots=1&players=3`, `?bots=1&players=3&tour=volcano`, `?bots=1&players=4&mode=team`, `?screen=history`, `?screen=stats`; thêm `&lang=en` để xem bản tiếng Anh (lựa chọn được nhớ, `&lang=vi` để về tiếng Việt).
- BXH online: giữ nguyên khoá `df:v2:scores:*` và `df:v2:meta:*` vì đã có dữ liệu thật trên Upstash. Đổi cấu trúc khoá thì phải viết bước chuyển dữ liệu.
- Thống kê ẩn danh theo màn: hash `df:v2:stats:<level>` (`plays`, `r:<reason>`, `p:<ống>`), vòng có bot không gửi. Lịch sử trận chỉ ở localStorage `dualface.match-history` (100 vòng). Ngôn ngữ là trường `lang` trong `dualface.settings`, bật nhạc là `music` (tắt hết tiếng là `sound: false`). Thêm lý do chết mới thì cập nhật `DEATH_REASONS` trong `server/index.js`.
- Thêm khoá Redis/localStorage hay quy ước mới thì ghi vào file này (Claude và Copilot cùng đọc).
- Vật phẩm/cơ chế mới: thêm cờ trong `mechanics`/`items` của level, xử lý trong `Flappy.update()` + `draw()`, và thêm test trong `tests/items.test.js`.

## Khi thêm màn
1. Thêm object vào `DF.LEVELS` với `id`, `order` liên tục, `theme` đủ `sky/pipe/pipeDark/ground/groundTop/backdrop`, `en: {name, tagline, tips}` và `music` (một kiểu trong `DF.audio.music.STYLES`, dùng lại kiểu có sẵn cũng được).
2. Cơ chế mới → thêm cờ trong `mechanics` và xử lý trong `Flappy.update()`/`draw()`.
3. Chạy `npm test` (có test duyệt mọi màn với bot).
