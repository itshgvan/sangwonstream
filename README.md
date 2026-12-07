# SANGWON Streaming Archive — bản Vite + Netlify

## Cấu trúc
- `index.html`, `src/` — giao diện (Vite, JS thuần, giữ nguyên logic cũ)
- `public/decor/01.png … 05.png` — ảnh trang trí (bạn tự bỏ vào)
- `netlify/functions/sb.mjs` — proxy giấu URL + key Supabase
- `supabase/`, `.github/` — backend cũ, giữ nguyên (xem `README_BACKEND.md`)

## Về chuyện "giấu mật khẩu"
Trước đây `index.html` chứa sẵn URL Supabase và publishable key. Bản này **không còn** chuỗi nào như vậy
trong mã nguồn hay bundle: trình duyệt chỉ gọi `/api/sb/...`, Netlify Function gắn key từ biến môi trường.

Lưu ý trung thực: người dùng vẫn thấy được các request đi qua `/api/sb` trong tab Network. Thứ bảo vệ dữ liệu thật sự là
**RLS + đăng nhập admin + tắt đăng ký** trên Supabase (đã có trong migration). Tuyệt đối không đưa `service_role key` vào Netlify env dành cho frontend.
Trang quản trị không còn nút trên menu; vào bằng đường dẫn `https://<site>.netlify.app/#/admin`.

## Deploy lên Netlify
1. Đẩy thư mục này lên GitHub (file `.env*` đã được ignore).
2. Netlify → Add new site → Import from Git. Netlify tự nhận `netlify.toml` (build `npm run build`, publish `dist`).
3. Site configuration → Environment variables, thêm:
   - `SUPABASE_URL` = `https://<ref>.supabase.co`
   - `SUPABASE_ANON_KEY` = publishable key của bạn
4. Deploy. Nên **đổi (rotate) publishable key** trong Supabase vì bản cũ đã nằm trong file index.html công khai.

## Chạy thử trên máy
```
npm install
cp .env.example .env.local   # điền 2 giá trị thật
npm run dev
```

## Ảnh trang trí
Bỏ `01.png`–`05.png` vào `public/decor/` (PNG nền trong suốt là đẹp nhất). Thiếu ảnh nào thì vị trí đó tự ẩn.
01 góc trái header, 02 góc phải header, 03/04 hai góc dưới (chỉ hiện màn hình ≥1400px), 05 cuối trang.

## v3 — giao diện "stream for Sangwonn"
- `src/ui.js`: toàn bộ phần giao diện mới (ngôn ngữ VI/EN, concept thường/Giáng sinh, nhạc, hiệu ứng).
- 3 nút ở góc phải trên: 🎄/🌼 đổi concept · VI/EN đổi ngôn ngữ · 🎵/🔇 bật/tắt nhạc. Lựa chọn được nhớ trong trình duyệt
  (lần đầu: tháng 12 tự vào concept Giáng sinh, ngôn ngữ theo trình duyệt).
- Nhạc là nhạc hộp tự tổng hợp bằng WebAudio (không cần file mp3, không dính bản quyền). Trình duyệt chặn tự phát nên cần bấm nút lần đầu.
  Muốn dùng file nhạc riêng: bỏ vào `public/music/` rồi thay `music` trong `ui.js` bằng thẻ `<audio>`.
- Ảnh theo mùa: `public/decor/xmas-01.png`… (xem `public/decor/README.txt`).
- Tên web mặc định là "stream for Sangwonn"; nếu Admin → Cài đặt có đặt tên khác thì tên đó được ưu tiên
  (riêng giá trị cũ "SANGWON Streaming Archive" bị bỏ qua).
- Trang Admin vẫn giữ tiếng Việt như cũ.
- Admin song ngữ: `src/admin-i18n.js` là từ điển Việt→Anh; khi bấm EN, trang admin (kể cả alert/confirm) tự dịch. Thêm tính năng admin mới có chữ Việt thì thêm cặp cụm từ vào `PAIRS`.
- Chân trang có liên hệ X: @chocopinkwonie (sửa trong `index.html`).

## v3.2 — streaming là một mục của web lớn
- **Nhúng bằng iframe** (khuyên dùng, cô lập CSS/route với web lớn): `<iframe src="https://<site-streaming>.netlify.app/?embed=1&theme=xmas&lang=vi">`
  - `?embed=1` ẩn phần "vỏ" (dải chữ dọc, 3 nút góc, đèn, emoji, chân trang) để web lớn tự đặt.
  - `?theme=normal|xmas`, `?lang=vi|en` đặt sẵn concept/ngôn ngữ (không ghi đè lựa chọn đã lưu của người dùng).
  - Host điều khiển lúc chạy: `iframe.contentWindow.postMessage({type:'sangwon:set', theme:'xmas', lang:'en', music:true}, '*')`.
  - iframe tự báo chiều cao: lắng nghe `message` có `type:'sangwon:height'` rồi gán `iframe.style.height = e.data.height + 'px'`.
  - **Phải sửa `netlify.toml`**: hiện có `X-Frame-Options = "DENY"` nên chặn mọi iframe. Đổi thành
    `Content-Security-Policy = "frame-ancestors 'self' https://<web-lớn-của-bạn>"` (và xoá dòng X-Frame-Options).
- Cách khác: gắn vào đường dẫn con của web lớn (Netlify rewrite/proxy `/streaming/*`). Khi đó route `#/…` có thể đụng router của web lớn → iframe an toàn hơn.
- Thử nhanh hiệu ứng ăn mừng: mở `https://<site>/?party=1`.
- Số chạy, nháy sáng cột mốc: `src/counters.js`. Bảng "Hôm nay tăng mạnh nhất" và banner Congrats: trong `overview()`/`detail()` của `src/main.js`.
- Quyền admin cho sangwonglobals@gmail.com: `supabase/migrations/005_add_admin_sangwonglobals.sql` (tạo user trong Dashboard trước, rồi chạy file).
