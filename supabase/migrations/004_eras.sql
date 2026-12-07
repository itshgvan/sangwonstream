-- Era cho fancam + phân loại video YouTube (fancam / quảng cáo)
create table eras (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
alter table eras enable row level security;
create policy eras_read on eras for select using (true);
create policy eras_admin on eras for all using (is_admin()) with check (is_admin());
create trigger a5 after insert or update or delete on eras for each row execute function audit();

alter table tracked_items add column category text check (category in ('fancam','promo')),
  add column era_id uuid references eras on delete restrict;
update tracked_items set category = 'promo' where platform = 'youtube' and category is null;
alter table tracked_items add constraint cat_chk check (
  (platform = 'soundcloud' and category is null and era_id is null) or
  (platform = 'youtube' and ((category = 'promo' and era_id is null) or (category = 'fancam' and era_id is not null))));
