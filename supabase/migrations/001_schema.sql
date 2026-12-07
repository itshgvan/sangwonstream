-- SANGWON: schema + RLS
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table admin_users (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create function is_admin() returns boolean language sql security definer stable
set search_path = public as $$
  select exists (select 1 from admin_users where user_id = auth.uid())
$$;

create table tracked_items (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('soundcloud','youtube')),
  title text not null,
  artist text,
  external_id text not null,      -- SoundCloud: track id (số) | YouTube: video id
  external_url text not null,
  artwork_url text,
  is_active boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (platform, external_id)
);

create table streaming_snapshots (
  id bigint generated always as identity primary key,
  tracked_item_id uuid not null references tracked_items on delete restrict, -- item còn lịch sử thì không xoá được
  metric_type text not null check (metric_type in ('plays','views')),
  metric_value bigint not null check (metric_value >= 0),
  snapshot_date date not null,                       -- lịch Asia/Ho_Chi_Minh
  recorded_at timestamptz not null default now(),    -- UTC
  source text not null check (source in ('API','MANUAL')),
  collection_status text not null default 'valid' check (collection_status in ('valid','suspicious_decrease','corrected')),
  notes text,
  created_by uuid references auth.users,
  unique (tracked_item_id, metric_type, snapshot_date)
);
create index on streaming_snapshots (tracked_item_id, metric_type, snapshot_date desc);

create table milestones (
  id uuid primary key default gen_random_uuid(),
  tracked_item_id uuid references tracked_items on delete cascade,
  label text not null,
  threshold bigint not null check (threshold > 0),
  reached_at timestamptz
);

create table site_settings (key text primary key, value text not null, is_public boolean not null default true);

create table sync_logs (
  id bigint generated always as identity primary key,
  run_id uuid not null,
  kind text not null check (kind in ('run','item')),
  tracked_item_id uuid references tracked_items,
  status text not null check (status in ('running','success','partial','failed','skipped')),
  message text,                                      -- KHÔNG ghi secret vào đây
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create table audit_logs (
  id bigint generated always as identity primary key,
  actor uuid, table_name text, op text, row_id text,
  old_data jsonb, new_data jsonb, at timestamptz not null default now()
);

-- Audit: chỉ ghi thao tác của người dùng (job sync dùng service role nên bỏ qua)
create function audit() returns trigger language plpgsql security definer
set search_path = public as $$
begin
  if auth.uid() is not null then
    insert into audit_logs(actor, table_name, op, row_id, old_data, new_data)
    values (auth.uid(), tg_table_name, tg_op,
            coalesce(to_jsonb(new)->>'id', to_jsonb(old)->>'id', to_jsonb(new)->>'key'),
            to_jsonb(old), to_jsonb(new));
  end if;
  return coalesce(new, old);
end $$;
create trigger a1 after insert or update or delete on tracked_items for each row execute function audit();
create trigger a2 after insert or update or delete on streaming_snapshots for each row execute function audit();
create trigger a3 after insert or update or delete on milestones for each row execute function audit();
create trigger a4 after insert or update or delete on site_settings for each row execute function audit();

create function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger t1 before update on tracked_items for each row execute function touch_updated_at();

-- RLS
alter table admin_users enable row level security;
alter table tracked_items enable row level security;
alter table streaming_snapshots enable row level security;
alter table milestones enable row level security;
alter table site_settings enable row level security;
alter table sync_logs enable row level security;
alter table audit_logs enable row level security;

create policy admin_read on admin_users for select using (is_admin());
create policy audit_read on audit_logs for select using (is_admin());

-- Công khai chỉ ĐỌC; item đã archive bị ẩn với khách
create policy items_public_read on tracked_items for select using (archived_at is null or is_admin());
create policy items_admin_write on tracked_items for all using (is_admin()) with check (is_admin());

create policy snaps_public_read on streaming_snapshots for select using (
  is_admin() or exists (select 1 from tracked_items t where t.id = tracked_item_id and t.archived_at is null));
create policy snaps_admin_write on streaming_snapshots for all using (is_admin()) with check (is_admin());

create policy ms_public_read on milestones for select using (true);
create policy ms_admin_write on milestones for all using (is_admin()) with check (is_admin());

create policy set_public_read on site_settings for select using (is_public or is_admin());
create policy set_admin_write on site_settings for all using (is_admin()) with check (is_admin());

-- Khách chỉ thấy dòng tổng kết của mỗi lần chạy; log từng item chỉ admin
create policy logs_read on sync_logs for select using (kind = 'run' or is_admin());

-- Ghi snapshot idempotent (chỉ service_role gọi được)
create function record_snapshot(p_item uuid, p_metric text, p_value bigint, p_source text default 'API', p_notes text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  d date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  prev bigint; prev_date date; st text := 'valid';
begin
  select metric_value, snapshot_date into prev, prev_date from streaming_snapshots
   where tracked_item_id = p_item and metric_type = p_metric and snapshot_date < d
     and collection_status <> 'suspicious_decrease'
   order by snapshot_date desc limit 1;
  if prev is not null and p_value < prev then st := 'suspicious_decrease'; end if;
  insert into streaming_snapshots(tracked_item_id, metric_type, metric_value, snapshot_date, source, collection_status, notes)
  values (p_item, p_metric, p_value, d, p_source, st, p_notes)
  on conflict (tracked_item_id, metric_type, snapshot_date) do update
    set metric_value = excluded.metric_value, recorded_at = now(),
        source = excluded.source, collection_status = excluded.collection_status, notes = excluded.notes;
  update milestones set reached_at = now()
   where tracked_item_id = p_item and reached_at is null and threshold <= p_value and st = 'valid';
  return jsonb_build_object('previous', prev, 'previous_date', prev_date, 'status', st);
end $$;
revoke execute on function record_snapshot from public, anon, authenticated;
grant execute on function record_snapshot to service_role;

-- Thay đổi theo từng item; gắn nhãn multi-day khi khoảng cách > 1 ngày
create view item_daily_change with (security_invoker = true) as
select s.*, p.metric_value as prev_value, p.snapshot_date as prev_date,
       s.metric_value - p.metric_value as delta,
       s.snapshot_date - p.snapshot_date as days_gap,
       (s.snapshot_date - p.snapshot_date) > 1 as is_multi_day
from streaming_snapshots s
left join lateral (
  select q.metric_value, q.snapshot_date from streaming_snapshots q
  where q.tracked_item_id = s.tracked_item_id and q.metric_type = s.metric_type
    and q.snapshot_date < s.snapshot_date and q.collection_status <> 'suspicious_decrease'
  order by q.snapshot_date desc limit 1) p on true;

-- Tổng theo nền tảng (chỉ item active). Là tổng lượt phát/xem, KHÔNG phải người nghe duy nhất.
create view platform_totals with (security_invoker = true) as
select t.platform, count(*) as items, coalesce(sum(l.metric_value),0) as total
from tracked_items t
left join lateral (select metric_value from streaming_snapshots s
  where s.tracked_item_id = t.id order by snapshot_date desc limit 1) l on true
where t.archived_at is null and t.is_active
group by t.platform;
