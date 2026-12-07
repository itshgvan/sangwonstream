# SANGWON Streaming Archive — Hướng dẫn triển khai (backend)

## Cách dữ liệu được cập nhật mỗi ngày, không gián đoạn (3 lớp)
1. **00:05 giờ VN** — `pg_cron` trong Supabase gọi Edge Function `daily-sync` (không cần mở website).
2. **Mỗi 2 giờ** — job bù: chỉ lấy item *chưa có snapshot hôm nay* (nếu lần chính lỗi/API sập tạm thời).
3. **00:20 giờ VN** — GitHub Actions gọi lại (độc lập với Supabase).
Mọi lần chạy đều idempotent: chạy lặp trong ngày chỉ cập nhật snapshot của ngày đó (unique `tracked_item_id + metric_type + snapshot_date`).
Mỗi item xử lý riêng + retry 3 lần; 1 item lỗi không chặn item khác; lỗi ghi vào `sync_logs`.
Không lấy được dữ liệu thì **không tạo snapshot** (không bịa dữ liệu).

## Cài đặt
1. Tạo project tại supabase.com. **Authentication → Providers → tắt "Allow new users to sign up"**.
2. Lấy API key:
   - YouTube: Google Cloud Console → bật *YouTube Data API v3* → tạo API key (giới hạn theo API).
   - SoundCloud: **không cần key**. Code tự lấy `client_id` công khai của soundcloud.com và gọi `api-v2` (xem `supabase/functions/_shared/soundcloud.ts`). Đây là API không chính thức, có thể thỉnh thoảng lỗi khi SoundCloud đổi giao diện; khi đó xem `sync_logs` và cập nhật module.
3. Cài CLI: `npm i -g supabase`, rồi `supabase login` và `supabase link --project-ref <ref>`.
4. Chạy `supabase/migrations/001_schema.sql` trong SQL Editor.
5. Tạo user admin: Authentication → Users → *Add user* (email + mật khẩu mạnh). Sau đó:
   `insert into admin_users(user_id) select id from auth.users where email='you@example.com';`
6. Đặt secret cho function:
   `supabase secrets set YOUTUBE_API_KEY=... CRON_SECRET=$(openssl rand -hex 32)`
   (Tuỳ chọn: `SOUNDCLOUD_CLIENT_ID=...` nếu muốn ghim tay client_id; để trống thì tự tìm.)
7. Deploy: `supabase functions deploy daily-sync --no-verify-jwt` (module dùng chung nằm ở `functions/_shared`, tự được đóng gói) (function tự kiểm tra `x-cron-secret` hoặc JWT của admin).
8. Lưu secret cho cron vào Vault (SQL Editor), cùng giá trị `CRON_SECRET` ở bước 6:
   `select vault.create_secret('https://<ref>.supabase.co','project_url');`
   `select vault.create_secret('<CRON_SECRET>','cron_secret');`
9. Chạy `supabase/migrations/002_cron.sql` rồi `003_watchdog.sql`. Kiểm tra: `select * from cron.job;` (phải có 4 job).
10. GitHub: thêm repo secrets `SUPABASE_URL`, `CRON_SECRET`; workflow ở `.github/workflows/sync.yml`.

## Thêm bài đầu tiên
- YouTube: `external_id` = phần sau `v=` trong link.
- SoundCloud: `external_id` = **ID số** của track (API cần ID số, không phải URL).
Ví dụ: `insert into tracked_items(platform,title,artist,external_id,external_url) values ('youtube','Tên','SANGWON','VIDEO_ID','https://youtu.be/VIDEO_ID');`

## Kiểm thử
- Thủ công ngay: `curl -X POST $SUPABASE_URL/functions/v1/daily-sync -H "x-cron-secret: $CRON_SECRET" -d '{}'` rồi xem `select * from sync_logs order by id desc limit 20;`
- RLS/idempotent: chạy `supabase/tests/rls_test.sql` trên DB test.
- Scenario C: nhập 1 video id sai → item đó `failed`, các item còn lại vẫn `success`, run = `partial`.
- Scenario E: `update tracked_items set archived_at=now() where id=...;` → khách không thấy, `streaming_snapshots` vẫn còn; khôi phục: `set archived_at=null`.

## Giám sát
`select * from sync_logs where kind='run' order by id desc limit 10;` — nên có đúng 1 dòng `success` mỗi ngày. Bật email alert cho Edge Function lỗi trong Supabase Dashboard.

## Lưu ý quan trọng
- API công khai của YouTube/SoundCloud chỉ trả số hiện tại, không có lịch sử → **ngày nào không chạy thì không thể lấy bù**. Vì vậy mới có 3 lớp; gói Supabase Free bị tạm dừng sau 1 tuần không hoạt động, nên dùng Pro hoặc giữ job chạy đều (cron + GitHub Actions giúp việc này).
- Giữ `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, API key **chỉ ở server/secrets**, không đưa vào frontend. Frontend chỉ dùng `anon key`.

## Cập nhật: thêm link tự động + Era (fancam)
1. Chạy `supabase/migrations/004_eras.sql` trong SQL Editor.
2. Deploy function mới: `supabase functions deploy add-item --no-verify-jwt` (dùng chung secret YouTube đã đặt).
3. Admin → "Quản lý bài": dán link (nhiều dòng được), chọn Fancam + era hoặc Video quảng cáo → hệ thống tự lấy tên, ảnh, số đầu tiên và từ đó được đếm mỗi ngày (job 00:05 + job bù). Link SoundCloud rút gọn (on.soundcloud.com) chưa hỗ trợ; dùng link đầy đủ soundcloud.com/nghe-si/ten-bai.
