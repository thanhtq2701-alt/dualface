# Rà soát bản v1 & ghi chú chơi thử

## Rà soát [bản gốc một file](https://github.com/thanhtq2701-alt/dualface/blob/80a223541e40f1db6768fa341a9fa5bc9e2fb45c/index.html) (03/02/2026)

| # | Vấn đề | Mức | Đã xử lý trong v2 |
|---|---|---|---|
| 1 | `update()` gọi trong mỗi `requestAnimationFrame` → tốc độ game phụ thuộc tần số quét (120/144Hz nhanh gấp 2-2,4 lần). | Cao | Fixed-step 60Hz với accumulator |
| 2 | `#ui-layer` cố định 320×480 nhưng canvas co theo `max-height:100vh` → overlay lệch khỏi canvas trên màn nhỏ. | Cao | Overlay nằm trong `#stage`, scale chung bằng transform |
| 3 | Lỗi camera thay toàn bộ `innerHTML` của màn chụp → mất nút "Sử dụng mặc định", người chơi kẹt. | Cao | Báo lỗi inline, vẫn có nút huỷ và chọn emoji |
| 4 | Ống sinh ngay ở `frame 0` → ống xuất hiện tức thì khi vừa bấm bắt đầu. | Trung | Chim lơ lửng chờ cú nhảy đầu, ống đầu cách 460px |
| 5 | Không có touch → không chơi được trên điện thoại dù có `touch-action`. | Trung | Vùng chạm chia cột theo số người |
| 6 | P2 chỉ dùng chuột, không có phím thay thế; không hỗ trợ >2 người. | Trung | 4 slot phím + chuột/chạm theo cột |
| 7 | Không có tạm dừng, mất focus cửa sổ vẫn chạy. | Trung | Esc/P, tự dừng khi blur/ẩn tab |
| 8 | Tailwind CDN → không chạy offline, class `hidden` phụ thuộc CDN. | Trung | CSS thuần |
| 9 | Ảnh mặt không lưu, mỗi lần mở lại phải chụp. | Thấp | localStorage |
| 10 | Mặt đất vẽ 15px nhưng va chạm ở đáy canvas → chết "trong đất". | Thấp | Mặt đất 56px, va chạm đúng mép |
| 11 | Không có kỷ lục, không có cảm giác tiến bộ. | Thấp | Kỷ lục theo màn, mở khoá màn |
| 12 | `AudioContext` tạo trước tương tác → cảnh báo autoplay. | Thấp | Tạo lười khi bấm nút đầu tiên |

## Kiểm tra đã làm (16/11/2026)
- `npm test`: 17/17 (vật lý, xếp hạng, mô phỏng từng màn với bot, cơ chế gió/đảo trọng lực/ống trượt).
- Chụp màn hình Chrome headless: trang chủ, chọn màn, đang chơi 3 người (bot) ở màn Thành phố đêm, màn sẵn sàng.

## Kiểm tra v2.1 (16/11/2026)
- `npm test`: 26/26 (thêm: khiên, thu nhỏ/phình to, lông vũ, nhặt vật phẩm, nhũ băng, cầu lửa, bot trên 2 màn mới).
- `npm run shot`: 10 cảnh, không lỗi console; giải đấu tính điểm và chuyển vòng đúng.

## Kiểm tra v2.2 (16/11/2026)
- `npm test`: 29/29 (thêm API: validate, gửi/đọc điểm, chỉ ghi khi cao hơn, whitelist tĩnh).
- Chrome thật + server bộ nhớ: màn kết quả hiện bảng online với người vừa chơi được tô vàng; lưới màn hiện 🌍.
- Phát hiện & sửa: `renderLevels` gọi lại chính nó sau khi nhận bests → lặp vô hạn gọi API, dính giới hạn 429. Giờ chỉ gọi 1 lần/30 giây.
- Phát hiện & sửa: server cache JS 5 phút khiến trình duyệt chạy code cũ sau khi sửa (người chơi cũng sẽ gặp sau mỗi lần deploy). Giờ dùng `Cache-Control: no-cache`; công cụ chụp tắt cache. Đã xác nhận màn chọn màn chỉ gọi 1 health + 1 bests.

## Kiểm tra v2.3 (17/11/2026)
- `npm test`: 32/32 (thêm: trùng tên khác máy không ghi đè, cờ `me`, chặn tên mặc định, làm sạch tên, Redis giả cho `upstashStore`).
- Chrome thật: tên chứa thẻ HTML hiện đúng dạng chữ; người chơi tên mặc định thấy lời nhắc đặt tên thay vì bị gửi điểm.

## Kiểm tra v2.4 (21/11/2026)
- `npm test`: 36/36 (thêm: mã tuần theo giờ VN kể cả năm 53 tuần, bảng tuần tách mọi lúc, bảng tổng chỉ cộng phần tăng, dựng bảng tổng từ dữ liệu cũ đúng một lần, API board/period).
- Chrome thật với 5 người chơi giả: bảng tổng đúng (14+11+9+6 = 40), tên chứa HTML hiện dạng chữ, màn kết quả chuyển tuần/mọi lúc, 11 cảnh không lỗi console.
- Chưa kiểm tra trên Upstash thật: lần deploy đầu sẽ dựng bảng tổng từ kỷ lục đã có (xem log Render dòng "Đã dựng bảng tổng").

## Kiểm tra v2.5 (12/12/2026)
- `npm test`: 55/55 (thêm: màn Gương, Ống khổng lồ, xếp hạng 2 đội, đổi phím nhảy, đọc thống kê mọi màn bằng một lần gọi).
- Chrome headless: đổi phím, phím P (2 người thì tạm dừng, 3 người thì là phím nhảy của P3), ghi thống kê, biểu đồ lịch sử và một vòng 2 đội đều chạy, không lỗi console.
- Phát hiện & sửa: người đã qua màn 10 từ bản cũ vẫn bị khoá màn 11. Giờ lúc mở game, kỷ lục đạt mục tiêu màn nào thì màn kế được mở và lưu lại; màn thêm sau này cũng vậy.
- Phát hiện & sửa: đang chờ phím nhảy mới mà rời trang chủ hoặc giảm số người thì phím bấm sau đó vẫn bị gán; gõ tên lúc đang chờ thì mất chữ và mất con trỏ.
- Phát hiện & sửa: nút đổi phím chỉ cao 30px (giờ 44px); tiêu đề Lịch sử và Thống kê chui dưới nút âm thanh; phần Hướng dẫn ghi sai về phím P.

## Kiểm tra v2.6 (12/12/2026)
- `npm test`: 62/62 (thêm 7 test bản dịch: câu thiếu, câu thừa, chỗ chèn `{x}`, màn thiếu tiếng Anh, tên mặc định, chữ trên canvas).
- Chrome headless, tiếng Việt: chữ và nhãn trợ năng trên 26 màn hình giống hệt v2.5.
- Chrome headless, tiếng Anh: quét mọi màn hình, đủ 12 màn và kết quả của 1 người, 4 người, 2 đội, giải đấu. Không còn chữ Việt, không lỗi console.
- Đổi ngôn ngữ bằng nút 🌐 và `?lang=`, sau khi tải lại trang, với giá trị lạ, và khi mở từ `file://`.
- Phát hiện & sửa: ảnh kết quả vẽ lệch emoji trong hình nhỏ của danh sách (lỗi có từ trước v2.6; người chơi có ảnh mặt không bị).

## Kiểm tra v2.6.1 (14/12/2026)
- Số liệu thật đầu tiên trên live: 2 vòng ở Đồng cỏ, cả 3 người bị loại đều rơi xuống đất trước ống đầu tiên. Nhờ đó biết ghi vào Upstash chạy được, và tìm ra ba lỗi lúc bắt đầu vòng.
- Phát hiện & sửa: mặc định 2 người nên khách chơi một mình luôn thua sau khoảng 1,4 giây (120/120 vòng mô phỏng, 0 ống).
- Phát hiện & sửa: cú nhảy đầu tiên làm mọi chim cùng rơi, ai bấm chậm hơn 0,65 giây là chết. Giờ bấm chậm 2,5 giây vẫn kịp.
- Phát hiện & sửa: từ 2 người, bấm trong lúc đếm 3-2-1 làm vòng kết thúc trước khi hiện "BAY!".
- `npm test`: 65/65 (thêm 3 test: vào trễ, không màn nào làm chết chim đang chờ, số người mặc định).
- Chrome headless: bàn phím, chạm màn hình, tạm dừng lúc đếm, chơi lại, 2 đội. Không lỗi console.

## Kiểm tra v2.6.2 (14/12/2026)
- Đo mọi nút trên mọi màn hình ở cả hai ngôn ngữ: trước đó màn nào cũng có nút dưới 44px (nhỏ nhất là Icon và Ảnh, cao 30px). Giờ vùng bấm đều từ 44px trở lên, tính theo khung 400×600.
- HUD 4 người, 2 đội, điểm hai chữ số: không chạm nút 🔊.
- Trang chủ 1-2 người: "Chọn màn chơi" và "Chơi nhanh" vẫn thấy ngay, không phải cuộn.
- `npm test`: 65/65. Chrome headless không lỗi console.

## Kiểm tra v2.7 (14/12/2026)
- Màn 13 Thành phố của Thanh: bot đạt mục tiêu khoảng 40% số vòng (200 vòng), nằm giữa Băng giá (95%) và Thành phố đêm (12%).
- Bản nháp đầu tiên vẽ vật cản cùng màu với toà nhà ở nền nên khó nhận ra. Đã đổi vật cản sang xanh đậm và làm nhạt nền.
- Người đã qua màn 12 vào thẳng được màn 13, không phải chơi lại. Máy chủ nhận điểm và thống kê của màn mới.
- `npm test`: 65/65. Chrome headless ở cả hai ngôn ngữ, không lỗi console.

## Chơi thử thật lần 1 và kiểm tra v2.8 (14/12/2026)
Người chơi: chủ dự án, 1 người, máy tính, đủ 13 màn trên bản live. Điểm lên bảng xếp hạng và đọc lại được qua API.

Nhận xét và cách xử lý:
- Màn có gió và Hỗn loạn rất khó nhưng hay: chỉ giảm chút xíu (gió yếu đi khoảng 10%; Hỗn loạn báo trước một ống). Số liệu: Bão tố 8/10 vòng chết trong 3 ống đầu.
- Băng giá và Núi lửa trông nguy hiểm mà không chạm được người chơi: số liệu cũng không có lần chết nào vì nhũ băng hay cầu lửa. Nhũ băng rơi quá sớm; cầu lửa phun ở chỗ ngẫu nhiên, trúng cột người chơi thì lại không né được. Đã làm lại cả hai.
- Gương và Ống khổng lồ dễ: đưa Gương lên màn 3, Ống khổng lồ lên màn 5 và làm khó hơn.

Kiểm tra: `npm test` 73/73. Phép thử tìm đường trên 7 màn đã chỉnh: 12/12 lượt 25 ống đều có lối qua, dư 4px. Save cũ không bị khoá lại màn nào.

## Kiểm tra v2.9 (15/12/2026)
- Chủ dự án xem bản thử trên máy tính 1920×1080: giữ nguyên cảnh nền hai bên; thấy đoạn bắt đầu hơi dài nên rút đếm 3-2-1 từ 3,1 xuống khoảng 2 giây.
- Khung chơi vẽ giống từng pixel bản v2.8 ở cả 13 màn. Điện thoại: dải trống trên dưới khung có màu trời và đất.
- Cảnh nền tốn khoảng 6 ms mỗi khung hình khi Chrome không dùng card đồ hoạ.

## Kiểm tra v3.0 (15/12/2026)
- Chủ dự án muốn cảnh sống động hơn nhưng không làm phân tâm khỏi màn chơi, và nhạc riêng từng màn.
- Cảnh nền: trong 1,5 giây chưa tới 2% điểm ảnh thay đổi (chim nhỏ mờ trên cao, đèn cửa sổ, sao, sương, thuyền). Màn có dơi không có chim, màn có cầu lửa không có đốm sáng.
- Nhạc: thu 14 kiểu ra file, đỉnh 0,07–0,10 so với 0,08 của tiếng nhảy, rồi hạ thêm 20%. Nút âm thanh xoay đúng ba chế độ và được nhớ.
- `npm test`: 77/77 (thêm 4 test nhạc). Chrome headless hai ngôn ngữ, không lỗi console.

## Kiểm tra v3.0.2 (18/12/2026)
- Người chơi thử gửi được điểm 999 cho mọi màn bằng một đoạn code dán vào console; bảng xếp hạng thật bị phủ điểm giả.
- Sau sửa: gửi điểm không có vé trả 400 `round`; vé giả, vé màn khác, vé dùng lại, vé quá 2 giờ đều bị từ chối; gửi sớm hơn thời gian tối thiểu trả `time` (999 ống ở Đồng cỏ cần khoảng 16,6 phút).
- `npm test`: 79/79. `npm run shot` với server chạy trên máy: mỗi vòng xin vé, không lỗi console.

## Kiểm tra v3.0.3 (19/12/2026)
- Sau khi dọn điểm giả, bảng thật chỉ có 2 tên dù thống kê có hơn 120 vòng: phần lớn người chơi giữ tên mặc định nên điểm không được gửi. Người chơi thử cũng báo không thấy điểm của bạn bè.
- Chrome headless với server trên máy: 2 người tên mặc định đặt tên ngay ở màn kết quả và điểm lên bảng bằng vé của vòng; tên mặc định và tên trùng trong vòng bị báo lỗi; Enter trong ô tên không mở vòng mới; tên được giữ cho vòng sau. Vòng có bot không gửi điểm, bảng không đổi.
- Điện thoại 390px, 4 người, tiếng Anh: 4 ô đặt tên vừa khung, không tràn ngang; ô và nút cao 44px (còn khoảng 41px khi khung thu nhỏ, như mọi nút khác).
- `npm test`: 79/79. `npm run shot`: 24 cảnh không lỗi console.

## Kiểm tra v3.0.4 (19/12/2026)
- Người chơi thử báo có cặp ống một cao một thấp không qua được.
- Đo bằng bot, 300 ván mỗi màn: tỉ lệ chết mỗi ống tăng vọt khi tâm hai khe liền nhau lệch nhiều (Hoàng hôn: 0,9% khi lệch dưới 50px, 41% khi lệch 200-250px, 73% khi lệch từ 250px). Gộp 9 màn khe đứng yên: lệch từ 200px phải leo lên thì chết 21-100%, phải rơi xuống thì chết 29-33%. Dưới 150px thì 2-9%.
- Đo lại ngày 25/12/2026, 6.000 ván Hoàng hôn trên bản trước khi sửa: 1,2% khi lệch dưới 50px, 2,2% khi lệch 50-100px, 6,4% khi lệch 100-150px, 14,7% khi lệch 150-200px, 39,7% khi lệch 200-250px, 59,9% khi lệch từ 250px (277 ống; con số 73% ở trên dựa trên mẫu rất nhỏ).
- So các mức giới hạn 180/200/220px, chọn 200px: bỏ hết các cặp lệch từ 200px mà độ khó gần như giữ nguyên. Tỉ lệ bot qua màn trước → sau: Hoàng hôn 62,7 → 71,0%, Hỗn loạn 78,0 → 82,7%, Hang động 27,7 → 29,0%, Băng giá 88,0 → 90,0%, Núi lửa 24,0 → 21,3%, Ống khổng lồ 61,0 → 63,0%; các màn còn lại lệch không quá 3 điểm.
- `npm test`: 80/80 (thêm test giới hạn độ lệch, khe vẫn trải khắp chiều cao).

## Kiểm tra v3.0.5 (19/12/2026)
- Người chơi thử báo gió lên quá mạnh: vừa bấm nhảy thì gió đổi, chim bay vọt gấp đôi, có lúc không qua được.
- Đo bằng bot, 300 ván mỗi màn (số lần chết trên 1000 tick, lặng / gió lên / gió xuống): Gió lốc 0,21 / 7,10 / 0,00; Thanh City 0,32 / 3,54 / 0,00; Bão tố 0,33 / 8,98 / 0,02. Gần như mọi cái chết xảy ra lúc gió lên.
- Thử: chỉ cho gió tăng dần (độ khó với bot gần như không đổi); tăng dần + gió lên 85%; tăng dần + gió lên 75%. Chọn 85% để chỉ giảm nhẹ. Tỉ lệ bot qua màn trước → sau: Gió lốc 21,7 → 26,7%, Thanh City 44,3 → 54,0%, Bão tố 11,7 → 14,0%.
- Một cú nhảy đúng lúc gió lên bắt đầu: trước cao 107px (lặng gió 57px), sau 71px; Bão tố 125px → 74px. Gió lên đã thổi đủ lực thì cú nhảy cao khoảng 97px.
- `npm test`: 81/81 (thêm test gió tăng/giảm dần, gió lên 85%, gió xuống đủ lực).

## Kiểm tra v3.0.6 (19/12/2026)
- Người chơi thử báo trọng lực đảo ngay lúc qua ống nên không kịp phản ứng, đề xuất đếm ngược khoảng 0,5 giây. Chủ dự án muốn xem 0,5 giây có tối ưu không, đừng dài quá mất hay.
- Đo bằng bot có thời gian phản xạ (sau khi đảo vẫn điều khiển theo chiều cũ trong 0,33 / 0,5 / 0,67 giây; có đếm ngược thì bắt đầu chuẩn bị từ lúc thấy đếm), 400 ván. Tỉ lệ chết ở ống ngay sau lúc đảo:
  - không đếm (bản cũ): 31% / 66% / 90% (mô hình này bi quan với bản cũ vì người thật còn đoán được lúc qua ống);
  - đếm 0,33 giây: 1,2% / 1,7% / 16%; đếm 0,4 giây: 1,5% / 0,6% / 6,8%;
  - đếm 0,5 giây: 1,1% / 1,1% / 1,2%; đếm 0,67 hoặc 1 giây: khoảng 1%. Các ống khác khoảng 3%.
- Đo lại ngày 25/12/2026, cũng 400 ván, thứ tự như trên: không đếm 30,0% / 65,0% / 89,2%; đếm 0,33 giây 0,5% / 2,4% / 15,5%; đếm 0,4 giây 1,2% / 0,7% / 5,6%; đếm 0,5 giây 1,0% / 1,0% / 1,5%; đếm 0,67 giây 0,9% cả ba; đếm 1 giây 0,8% cả ba.
- Chọn 0,5 giây: ngắn nhất mà cả người phản xạ chậm cũng kịp; dài hơn không giảm thêm. Phải lùi ống sau thêm quãng bay lúc đếm: nếu không, lúc đảo dồn sát ống kế tiếp và cả bot phản xạ hoàn hảo cũng chết 4,5-6,2%.
- Với bot phản xạ hoàn hảo, độ khó gần như giữ nguyên: qua màn 85,0% → 86,8%.
- Chrome headless: vạch đếm ngược hiện đúng chỗ chữ báo đảo, ngắn dần rồi đảo, tiếng Việt và tiếng Anh, không lỗi console. `npm test`: 82/82. `npm run shot`: 24 cảnh không lỗi console.

## Kiểm tra v3.0.7 (19/12/2026)
- Người chơi thử: không biết cầu lửa sẽ bay cao hay thấp; thu nhỏ/phình to không biết lúc nào hết (nhấp nháy thì trùng với khiên).
- Chủ dự án bỏ phương án vạch ngang đúng độ cao đỉnh (người chơi canh theo được, giảm độ khó nhiều), chọn 1-3 mũi tên báo thấp/vừa/cao. Vật phẩm: vạch đếm giờ dưới mặt, hai hiệu ứng thì hai vạch xếp chồng.
- Chrome headless (ván đóng băng, 3 cầu lửa đặt sẵn, 4 người có hiệu ứng): mũi tên 3/2/1 đúng với cao/vừa/thấp; vạch nằm dưới mặt, không chạm vòng khiên, không đè tên; màn Gương đọc xuôi; không lỗi console.
- `npm test`: 84/84 (thêm test số mũi tên theo độ cao, vạch đúng độ dài, đỏ lúc sắp hết, hai vạch xếp chồng). `npm run shot`: 24 cảnh không lỗi console.

## Kiểm tra v3.0.8 (25/12/2026)
- AI đóng vai người lạ, xem trên khung điện thoại giả lập 390×844 (không phải người chơi thật): chữ to nhất lúc bắt đầu bảo nhấn phím nhảy, trong khi chữ "chạm" nhỏ và chìm vào đồi; nút "✖ Ảnh" bị tắt nhưng trông vẫn bấm được, bấm vào không có gì xảy ra. Người chơi một mình còn bị nhắc "chạm vào cột của mình", và trang chủ ghi "cùng một bàn phím".
- Thấy thêm khi sửa: ảnh mặt chỉ rộng 46px trong vòng tròn 58px, biểu tượng máy ảnh bị viền tròn cắt góc.
- Chrome headless, camera giả: điện thoại 1 người và 4 người, máy tính 2 người; chụp ảnh, xoá ảnh, chạm để bắt đầu đều đúng, không lỗi console. `npm test`: 89/89. `npm run shot`: 24 cảnh không lỗi console.
- Máy tính bảng gắn bàn phím không có bàn di chuột cũng không thấy ô đổi phím; phím mặc định vẫn dùng được.

## Kiểm tra v3.0.9 (25/12/2026)
- AI đóng vai người kiểm tra bảo mật tìm ra: bấm Huỷ lúc trình duyệt còn hỏi quyền camera, rồi quyền được cấp, thì game về trang chủ mà camera vẫn chạy tới khi tải lại trang.
- Chrome và Firefox headless, camera giả mở chậm 1,2 giây: huỷ thì camera tắt hẳn; huỷ rồi mở lại thì chỉ lần sau chạy; 3 người chụp liên tiếp đủ 3 ảnh, xong camera tắt.
- Bản gốc một file bị gỡ khỏi trang GitHub Pages: nó chạy script từ `cdn.tailwindcss.com` và chung địa chỉ với game nên script đó đọc được ảnh mặt đã lưu. File vẫn còn trong lịch sử Git.
- `npm test`: 99/99.

## Kiểm tra v3.0.10 (25/12/2026)
- Chrome giả lập điện thoại 390×844 và máy tính 1280×800, tiếng Việt và tiếng Anh: điện thoại không còn tên phím và câu nhắc Esc ở màn Sẵn sàng, dòng nhắc chạm vẫn hiện; máy tính vẫn thấy đủ. Máy tính có thêm màn hình cảm ứng vẫn thấy phím vì chuột là thiết bị chính.
- Chrome headless, giết tiến trình camera lúc đang ở màn chụp: trước khi sửa vẫn chụp được và lưu ảnh đen; sau khi sửa nút chụp bị khoá và có câu báo. Giả tín hiệu ngắt trên Chrome: Huỷ rồi mở lại thì chụp được. Chrome và Firefox: chụp 3 ảnh liền nhau không báo nhầm. Chưa thử rút webcam thật, và chưa thử được lúc bị ngắt trên Firefox (nó bỏ qua tín hiệu giả).
- `npm test`: 108/108 (thêm test tên người chơi ở kết quả 2 đội, bảng điểm giải đấu và tên nhà vô địch).

## Kiểm tra v3.0.11 (25/12/2026)
- Trước khi sửa, trang GitHub Pages thật: 12 script tải lần lượt, dùng được sau 1,7-9,2 giây.
- Chrome trên localhost, số giữa của các lần mở: trễ 80ms dùng được sau 2,4 → 1,0 giây (5 lần), trễ 150ms và máy chậm 4,2 → 1,8 giây (3 lần). Bỏ thẻ CSP cũng ra 1,0 giây, nên nguyên nhân là thẻ đó.
- `npm test`: 109/109.

## Kiểm tra v3.0.12 (25/12/2026)
- Trang GitHub Pages thật sau v3.0.11: dùng được sau 0,6-2,3 giây (5 lần), giả lập điện thoại mạng chậm 2,4-3,4 giây (3 lần). Mạng chậm vẫn thấy chữ tiếng Việt khoảng 1,3 giây khi mở bản tiếng Anh, nên có bản này.
- Chrome trên localhost, cố ý làm chậm `app.js` 1,5 giây, khung điện thoại và máy tính: lúc chờ chỉ thấy tên game và hai nút hình, rồi hiện đúng tiếng Anh.
- `npm test`: 110/110.

## Mốc số liệu `/api/stats` (21/12/2026)
Số liệu cộng dồn từ đầu, không tách theo phiên bản. Muốn xem riêng các bản từ v3.0.7 thì lấy số mới trừ đi mốc này.
- Số vòng: Đồng cỏ 13, Hoàng hôn 16, Gương 5, Thành phố đêm 10, Ống khổng lồ 3, Hang động 16, Băng giá 2, Mặt trăng 7, Núi lửa 27, Gió lốc 9, Thanh City 4, Bão tố 19, Hỗn loạn 6. Tổng 137.
- Chết vì cầu lửa ở Núi lửa: 12. Chết vì trần: Hỗn loạn 2, Gió lốc 1, Hoàng hôn 1.
- Ngày 18/12, trước các bản v3.0.2-v3.0.7, tổng là 124. 13 vòng thêm chỉ ở Đồng cỏ (3), Hoàng hôn (8), Núi lửa (2), nên các màn có gió và Hỗn loạn chưa có vòng nào sau khi chỉnh.
- Chưa đủ để chỉnh độ khó theo số liệu.
- Dữ liệu gốc (`plays` số vòng, `reasons` lý do chết, `pipes` số ống lúc chết):

```json
{"stats":{"meadow":{"plays":13,"reasons":{"alive":2,"ground":8,"pipe":6},"pipes":{"0":8,"9":1,"24":1,"29":1,"30+":3}},"sunset":{"plays":16,"reasons":{"ceiling":1,"ground":1,"pipe":14},"pipes":{"0":2,"1":1,"3":1,"6":1,"8":1,"12":2,"14":1,"15":2,"16":1,"20":1,"23":1,"24":1,"30+":1}},"mirror":{"plays":5,"reasons":{"pipe":5},"pipes":{"8":1,"15":1,"19":1,"30+":2}},"city":{"plays":10,"reasons":{"pipe":10},"pipes":{"3":1,"5":1,"8":1,"9":1,"10":1,"12":1,"13":1,"15":1,"17":1,"30+":1}},"boss":{"plays":3,"reasons":{"pipe":3},"pipes":{"5":1,"21":1,"30+":1}},"cave":{"plays":16,"reasons":{"hazard":2,"pipe":13,"ground":1},"pipes":{"0":2,"1":1,"2":1,"8":2,"10":2,"11":1,"13":2,"23":1,"25":1,"28":2,"30+":1}},"ice":{"plays":2,"reasons":{"pipe":2},"pipes":{"20":1,"30+":1}},"moon":{"plays":7,"reasons":{"hazard":2,"pipe":5},"pipes":{"1":1,"10":3,"11":1,"18":1,"28":1}},"volcano":{"plays":27,"reasons":{"fire":12,"pipe":14,"ground":1},"pipes":{"0":3,"1":3,"2":1,"3":5,"4":2,"5":2,"6":3,"7":1,"8":1,"9":1,"15":1,"22":2,"30+":2}},"wind":{"plays":9,"reasons":{"ceiling":1,"ground":1,"pipe":7},"pipes":{"0":2,"2":3,"6":1,"7":1,"15":1,"16":1}},"thanhcity":{"plays":4,"reasons":{"pipe":4},"pipes":{"11":1,"15":2,"27":1}},"storm":{"plays":19,"reasons":{"ground":2,"pipe":17},"pipes":{"0":2,"1":5,"2":6,"3":1,"10":1,"12":1,"14":1,"17":1,"19":1}},"chaos":{"plays":6,"reasons":{"ceiling":2,"pipe":4},"pipes":{"5":3,"15":1,"20":1,"30+":1}}}}
```

## Cần chơi thử thật (chưa làm được tự động)
- [ ] Núi lửa: mũi tên có dễ thấy và dễ hiểu không, màn có còn đủ nguy hiểm không. Vạch vật phẩm trên điện thoại có đủ to để để ý không.
- [ ] Hỗn loạn: vạch đếm ngược 0,5 giây có đủ kịp đổi tay không, có thấy chậm hay mất hay không (chỉnh `flipDelay` trong `levels.js`, 30 tick = 0,5 giây).
- [ ] Gió (Gió lốc, Thanh City, Bão tố): gió lên còn làm chim bay vọt không, lực nhạt dần sau khi mũi tên tắt có gây khó hiểu không, độ khó còn đủ không.
- [ ] Màn khe đứng yên (Hoàng hôn, Hang động, Mặt trăng): còn gặp cặp ống không qua nổi không, độ khó còn đủ hay không.
- [ ] Ô đặt tên ở màn kết quả: người mới có để ý và đặt tên không; trên điện thoại bàn phím ảo có che nút "Lên bảng" không.
- [x] Sau khi lên Render: điểm của người đặt tên riêng lên bảng online như trước; `SCORE_SECRET` có trong Environment. (20/12/2026)
- [ ] Safari thật (iPhone hoặc máy Mac) sau khi trang có CSP: mở camera, chụp mặt, ảnh hiện trong game. WebKit trên máy thử không có camera nên chưa kiểm được chỗ này.
- [ ] Trên Render: địa chỉ dùng để giới hạn tần suất đúng là địa chỉ của người chơi. Mới kiểm trên máy với header giả lập và theo tài liệu của Render.
- [x] Trên Render với Upstash thật: `/api/health` trả `store: "upstash"`, điểm được lưu. (14/12/2026)
- [ ] Tay cầm thật: nút A nhận đúng người, không nhận đúp.
- [ ] Nút "Lưu ảnh kết quả" trên điện thoại (hộp thoại chia sẻ) và trên máy tính (tải PNG).
- [ ] Cân bằng vật phẩm: 🎈 phình to có quá mạnh khi 4 người không, có nên giảm thời gian 300 → 200 tick.
- [ ] Núi lửa v2.8: cầu lửa có né kịp không, có quá gắt ở màn 9 không.
- [ ] Băng giá v2.8: có phân biệt được nhũ mảnh (rơi) với nhũ to (không rơi) không.
- [x] Webcam thật: chủ dự án đã thử, chạy được. (ghi ngày 25/12/2026)
- [ ] 4 người cùng bàn phím: phím có bị "ghosting" không (bàn phím rẻ thường giới hạn 3-6 phím đồng thời).
- [x] Điện thoại thật: chủ dự án đã thử, chạy được. (ghi ngày 25/12/2026)
- [ ] Điện thoại với 2-4 người: chạm cột đúng người, không zoom khi chạm nhanh.
- [ ] Độ khó với người mới: thứ tự màn v2.8 có tăng đều không, chỗ nào bị khựng lại.
- [ ] Màn 3 Gương: lật hình có gây chóng mặt không, bao lâu thì quen. Màn 5 Ống khổng lồ: khe vẫn trượt khi ở trong, có theo kịp không.
- [ ] Màn 11 Thanh City: có phân biệt ngay được toà nhà phải né với toà nhà ở nền không, gió biển có quá khó chịu không.
- [ ] Chế độ 2 đội với 4 người thật: có dễ nhận ra ai cùng đội không, luật "đội còn người bay cuối cùng thắng" có dễ hiểu không.
- [ ] Đổi phím nhảy: người mới có tự tìm ra nút ⌨️ không, phím đã đổi còn giữ sau khi tải lại trang không.
- [ ] Bản tiếng Anh: nhờ người giỏi tiếng Anh đọc lại tên màn, mẹo và phần Hướng dẫn.
- [ ] Bắt đầu vòng với 2-4 người thật: 2 giây chờ có đủ không, có ai tưởng game treo khi bấm lúc đang đếm không.
- [ ] Nút trên điện thoại (khung game thu nhỏ nên 44px còn khoảng 41px): bấm 😀 Icon, ✖ Ảnh, 🔊, ⛶ có trúng ngay không.
- [ ] Máy tính yếu hoặc laptop chạy pin: cảnh nền hai bên có làm game giật không.
- [ ] Nút 🌐 trên điện thoại: có dễ thấy, dễ bấm không, có bấm nhầm khi định chụp mặt không.
- [ ] Âm lượng từng SFX, tiếng sét có giật mình quá không.
- [ ] Nhạc từng màn: có hợp không khí, nghe 5 phút có mệt không, có át tiếng nhảy không.

## Cách ghi nhận
Mỗi buổi chơi thử: ghi số người, thiết bị, màn, cảm nhận độ khó (1-5), lỗi gặp. Thêm vào cuối file này.
