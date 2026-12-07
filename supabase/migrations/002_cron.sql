-- Trước khi chạy: lưu 2 secret vào Vault (xem README)
-- pg_cron chạy theo UTC: 00:05 Asia/Ho_Chi_Minh (UTC+7) = 17:05 UTC.
select cron.schedule('sangwon-daily-sync', '5 17 * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='project_url') || '/functions/v1/daily-sync',
    headers := jsonb_build_object('Content-Type','application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name='cron_secret')),
    body := '{"only_missing":false}'::jsonb, timeout_milliseconds := 120000) $$);

-- Lớp bảo hiểm: mỗi 2 giờ chỉ bù các item CHƯA có snapshot hôm nay (idempotent, rất ít quota)
select cron.schedule('sangwon-catchup', '35 */2 * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='project_url') || '/functions/v1/daily-sync',
    headers := jsonb_build_object('Content-Type','application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name='cron_secret')),
    body := '{"only_missing":true}'::jsonb, timeout_milliseconds := 120000) $$);

-- Dọn log item cũ hơn 180 ngày (snapshot giữ vĩnh viễn)
select cron.schedule('sangwon-log-cleanup', '30 18 * * 0',
  $$ delete from sync_logs where kind='item' and started_at < now() - interval '180 days' $$);
