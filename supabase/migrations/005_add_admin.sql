-- Cấp quyền admin. SỬA "you@example.com" thành email admin thật TRƯỚC KHI chạy trong SQL Editor,
-- và KHÔNG commit email thật vào repo.
-- LƯU Ý: tài khoản phải tồn tại trong Authentication → Users TRƯỚC (đăng ký công khai đang tắt, nên tạo bằng
-- "Add user" / "Invite user" trong Supabase Dashboard). Nếu chạy file này khi tài khoản chưa có, nó chỉ báo
-- NOTICE chứ không lỗi; tạo user xong thì chạy lại đoạn này lần nữa (an toàn khi chạy nhiều lần).
do $$
declare n int;
begin
  insert into admin_users(user_id)
  select id from auth.users where lower(email) = lower('you@example.com')
  on conflict (user_id) do nothing;
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from auth.users u join admin_users a on a.user_id = u.id
                           where lower(u.email) = lower('you@example.com')) then
    raise notice 'Chưa có user you@example.com trong auth.users. Hãy tạo user rồi chạy lại.';
  end if;
end $$;
