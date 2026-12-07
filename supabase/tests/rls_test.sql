-- Scenario D + idempotency. Chạy trên DB test (không phải production): psql -f supabase/tests/rls_test.sql
begin;
insert into tracked_items(id,platform,title,external_id,external_url)
  values ('00000000-0000-0000-0000-000000000001','youtube','t','abc','https://y/abc');
select record_snapshot('00000000-0000-0000-0000-000000000001','views',100);
select record_snapshot('00000000-0000-0000-0000-000000000001','views',150);  -- cùng ngày: cập nhật, không nhân đôi
do $$ begin
  assert (select count(*) from streaming_snapshots) = 1, 'idempotent upsert failed';
  assert (select metric_value from streaming_snapshots) = 150, 'value not updated';
end $$;

set local role anon;
do $$
declare blocked int := 0;
begin
  assert (select count(*) from tracked_items) = 1, 'anon must read public data';
  begin insert into tracked_items(platform,title,external_id,external_url) values ('youtube','x','y','u');
  exception when others then blocked := blocked + 1; end;
  begin perform record_snapshot('00000000-0000-0000-0000-000000000001','views',1);
  exception when others then blocked := blocked + 1; end;
  begin delete from streaming_snapshots; exception when others then blocked := blocked + 1; end;
  assert blocked = 3, 'anon write/RPC was not blocked';
  assert (select count(*) from streaming_snapshots) = 1, 'anon deleted data';
  assert (select count(*) from audit_logs) = 0, 'anon must not read audit_logs';
end $$;
rollback;
