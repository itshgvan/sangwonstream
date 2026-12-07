# Bảo vệ tài khoản admin — checklist

Code đã gia cố sẵn (xem cuối file). Phần dưới là việc **bạn phải tự làm** trên dịch vụ, code không làm thay được.

## Làm ngay
1. **Supabase → Authentication → Providers → Email**: tắt **"Allow new users to sign up"**.
2. **Đổi (rotate) publishable/anon key** nếu bản cũ từng deploy với key nằm trong `index.html`. Cập nhật lại `SUPABASE_ANON_KEY` trên Netlify rồi deploy lại.
3. **Đặt mật khẩu admin mới**: dài ≥ 16 ký tự, dùng trình quản lý mật khẩu, không dùng lại ở nơi khác.
4. Mở **2FA** cho: email admin (Gmail), GitHub, Netlify, Supabase.
5. Repo GitHub để **Private**. Không commit `.env*`, không dán key vào chat/ảnh chụp màn hình.
6. Trên Netlify chỉ có 2 biến `SUPABASE_URL`, `SUPABASE_ANON_KEY`. **Không** đặt `service_role key` ở đó.
7. Trước khi chạy `supabase/migrations/005_add_admin.sql`, sửa `you@example.com` thành email admin thật.

## Nên làm
- Supabase → Authentication → Sessions: đặt thời hạn phiên ngắn (ví dụ 8–24 giờ) và bật rotation của refresh token.
- Supabase → Authentication → Policies: bật **leaked password protection** (nếu gói của bạn có) và đặt độ dài mật khẩu tối thiểu ≥ 12.
- Bật **MFA (TOTP)** cho tài khoản admin trong Supabase nếu gói hỗ trợ.
- Chỉ cấp admin cho đúng người cần: `select * from admin_users;`
- Chạy `supabase/tests/rls_test.sql` sau mỗi lần sửa bảng/chính sách.
- Xem định kỳ `audit_logs` và `sync_logs`.

## Nếu nghi ngờ bị lộ
Đổi mật khẩu admin → Supabase: đăng xuất mọi phiên của user → rotate anon key và `CRON_SECRET` → deploy lại.

## Code đã làm sẵn
- `netlify/functions/sb.mjs`: chỉ cho qua đúng các đường đăng nhập/đăng xuất/làm mới phiên; chặn signup, recover, otp, magiclink, admin API; chỉ cho 2 Edge Function; kiểm tra Origin; giới hạn 6 lần thử mật khẩu/10 phút/IP và body 2 MB. Giới hạn theo IP chỉ là "cố gắng tốt nhất" vì bộ nhớ serverless không dùng chung giữa các instance.
- `netlify.toml`: CSP (chỉ chạy script của chính site), HSTS, Permissions-Policy, chống nhúng iframe, không cache phản hồi đăng nhập.
- `src/main.js`: khoá tạm khi nhập sai 5 lần (tăng dần), thông báo lỗi chung chung (không tiết lộ email có tồn tại hay không), xoá ô mật khẩu sau mỗi lần thử, tự đăng xuất admin sau 30 phút không thao tác.
- Quyền thật sự vẫn do **RLS** trong Supabase quyết định; các lớp trên chỉ giảm bề mặt tấn công.
- Lưu ý: khoá sai mật khẩu ở trình duyệt chỉ cản người dùng thường, kẻ tấn công có thể bỏ qua. Lớp chặn thật là giới hạn ở proxy và Supabase.
- Nếu nhúng site vào web lớn bằng iframe, cần đổi `frame-ancestors` trong CSP và bỏ `X-Frame-Options` (xem README).
