# AudioTrim

AudioTrim tự tìm và cắt những khoảng lặng trong bản ghi. Bạn có thể nghe thử trước khi tải về. Tệp âm thanh và thông tin về tệp chỉ được xử lý trên máy của bạn.

**[Mở AudioTrim](https://audiotrim.vercel.app)**

## Cách dùng

1. Bấm **Chọn tệp âm thanh** và mở bản ghi MP3, WAV, M4A hoặc FLAC. Chờ AudioTrim tìm các khoảng lặng.
2. Xem **Danh sách đoạn cắt**. Các đoạn có dấu chọn sẽ được cắt khỏi bản mới. Muốn giữ đoạn nào, hãy bỏ dấu chọn ở đoạn đó.
3. Chọn **Bản đã cắt** rồi bấm **Phát** để nghe thử. Để so sánh, chọn **Bản gốc** rồi bấm **Phát**.
4. Bấm **Tải về máy**, chọn MP3 hoặc WAV rồi bấm **Tải tệp MP3** hoặc **Tải tệp WAV**. MP3 có dung lượng nhỏ hơn và tiện gửi cho người khác.

Bản gốc vẫn được giữ nguyên. Hãy tải bản mới về trước khi đổi tệp hoặc đóng trang.

## Tệp mẫu để thử

Mở [bản gốc 10 giây](samples/cuts.wav) trong AudioTrim. Bạn sẽ nghe hai tiếng bíp dài, xen giữa các khoảng lặng ở giây 0–2, 4–6 và 8–10. Nên giảm âm lượng trước khi nghe.

Với cài đặt mặc định, AudioTrim tìm thấy **3 khoảng lặng**, cắt **5,2 giây** và giữ lại **4,8 giây**. Bạn có thể nghe [bản đã cắt](samples/cuts-da-cat.wav) để so sánh.

## Khi cần chỉnh lại

Bấm biểu tượng mặt trời hoặc mặt trăng ở đầu trang để đổi giữa giao diện sáng và tối. Trình duyệt ghi nhớ lựa chọn này.

Nút **Tìm khoảng lặng** trong khung phát chạy lại việc tìm kiếm ngay. Bấm **Cài đặt** bên cạnh để điều chỉnh trước khi tìm.

Khi cuộn xuống để sửa các đoạn cắt, toàn bộ khung phát âm thanh vẫn ở đầu màn hình. Bạn có thể xem tên tệp, thời lượng và sóng âm, bấm **Phát**, đổi giữa **Bản gốc** và **Bản đã cắt** hoặc phóng to mà không cần cuộn lên.

Mở **Cài đặt** rồi kéo thanh **Mức âm thanh** hoặc nhập số dB. Hai đường màu cam trên sóng âm di chuyển theo ngưỡng đang chọn. Kéo sang phải để tính cả những đoạn có tiếng nhỏ là khoảng lặng. Các vùng đỏ chỉ cập nhật khi bạn bấm **Tìm khoảng lặng**.

- **Muốn cắt thêm một đoạn** — Chọn **Bản gốc** rồi kéo trên sóng âm từ điểm bắt đầu đến điểm kết thúc. Vùng đỏ ghi tên đoạn và hai mốc thời gian. Nếu vùng quá hẹp, hãy chọn đoạn để đọc đủ thông tin trên thước thời gian hoặc phóng to.
- **Muốn giữ lại tất cả các đoạn** — Bấm **Bỏ chọn tất cả** để giữ danh sách và nghe đủ bản ghi. Bấm **Xóa tất cả** để xóa cả dấu cắt tự chọn lẫn khoảng lặng đã tìm thấy. Bạn có thể bấm **Hoàn tác** để khôi phục danh sách.
- **Muốn sửa thời gian** — Bấm **Sửa** ở đoạn cần chỉnh, nhập thời điểm bắt đầu và kết thúc tính bằng giây rồi bấm **Lưu thay đổi**. Có thể nhập 1,5 hoặc 1.5 để chỉ một giây rưỡi.
- **Lỡ cắt nhầm** — Bấm **Hoàn tác**. Bấm **Làm lại** để khôi phục thao tác vừa hoàn tác. AudioTrim lưu tối đa 60 thay đổi gần nhất trong phiên hiện tại.
- **Mất tiếng nói nhỏ** — Mở **Cài đặt**, kéo thanh **Mức âm thanh** sang trái rồi bấm **Tìm khoảng lặng**.
- **Muốn giọng nói tự nhiên hơn** — Tăng **Khoảng nghỉ** rồi bấm **Tìm khoảng lặng**. AudioTrim giữ các đoạn tự chọn và thay thế danh sách khoảng lặng đã tìm trước đó.
- **Không tải được bản mới** — Nếu toàn bộ bản ghi đang được đánh dấu để cắt, hãy bỏ chọn ít nhất một đoạn có âm thanh.

## Chạy trên máy tính

Phần này dành cho người phát triển ứng dụng.

Dùng Node.js 24 và npm.

```sh
npm ci
npm run dev
```

Ứng dụng sử dụng React, TypeScript ở chế độ nghiêm ngặt, Vite, Tailwind CSS, WaveSurfer.js cùng Regions và Timeline. Trình duyệt chỉ tải FFmpeg.wasm đơn luồng khi mở bản ghi đầu tiên. Ứng dụng không cần máy chủ xử lý âm thanh, tài khoản hay cơ sở dữ liệu.

Web Worker đọc tệp gốc ở chế độ chỉ đọc qua WORKERFS. FFmpeg chạy bộ lọc `silencedetect` trong khi giải mã âm thanh thành PCM 16 bit. Mặc định, AudioTrim nhận diện khoảng lặng dài ít nhất 1 giây ở ngưỡng −40 dB và chừa 200 mili giây ở mỗi phía của đoạn có tiếng.

Trình xử lý thu các khối WAV và dữ liệu vẽ sóng âm ngay khi giải mã. Bản nghe thử và bản tải về dùng chung các khoảng mẫu sau khi hợp nhất phần cắt chồng nhau. WAV giữ tần số lấy mẫu và số kênh của bản gốc. MP3 được mã hóa một lần bằng LAME với một hoặc hai kênh ở tần số được hỗ trợ.

Dữ liệu WAV sau giải mã phải nhỏ hơn 2 GiB. Giới hạn thực tế còn phụ thuộc vào bộ nhớ của thiết bị. Một giờ âm thanh hai kênh ở 48 kHz cần khoảng 659 MiB. Khi bấm **Hủy**, ứng dụng dừng Web Worker và giữ lại bản chỉnh sửa trước đó.

## Kiểm thử

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

Để kiểm thử trên trình duyệt, cài `ffmpeg` và `ffprobe` trên máy phát triển. Bộ kiểm thử dùng hai công cụ này để tạo bản ghi và kiểm tra thời lượng, số kênh, tần số lấy mẫu của tệp tải về.

```sh
npx playwright install chromium
npm run test:e2e
```

Nếu máy đã cài Chrome, có thể dùng `BROWSER_CHANNEL=chrome npm run test:e2e`. Đặt biến `AUDIOTRIM_URL` để kiểm thử trên trang đã triển khai. Nếu không đặt biến này, Playwright chạy trên thư mục `dist` vừa tạo.

## Triển khai lên Vercel

Cấu hình trong `vercel.json` dùng Vite, lệnh `npm run build` và thư mục đầu ra `dist`. Sau khi đăng nhập Vercel CLI, chạy `npx vercel deploy --prod`. Ứng dụng không cần biến môi trường hay Vercel Functions.
