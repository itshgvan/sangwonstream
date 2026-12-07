-- 01:00 giờ VN (18:00 UTC): nếu còn mục active chưa có snapshot hôm nay, ghi cảnh báo vào sync_logs
select cron.schedule('sangwon-watchdog', '0 18 * * *', $$
  insert into sync_logs(run_id, kind, status, message)
  select gen_random_uuid(), 'run', 'failed', 'WATCHDOG: ' || count(*) || ' mục chưa có snapshot hôm nay'
  from tracked_items t
  where t.is_active and t.archived_at is null
    and not exists (select 1 from streaming_snapshots s where s.tracked_item_id = t.id
                    and s.snapshot_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  having count(*) > 0 $$);
