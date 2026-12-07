// Proxy tới Supabase: giấu SUPABASE_URL và SUPABASE_ANON_KEY khỏi mã nguồn trình duyệt.
// Đặt 2 biến này trong Netlify → Site configuration → Environment variables.
//
// BẢO VỆ TÀI KHOẢN:
//  - Chỉ cho đi qua đúng các đường auth cần để đăng nhập/đăng xuất/làm mới phiên. Mọi đường khác
//    (signup, recover, otp, magiclink, verify, admin...) bị chặn ngay tại proxy, kể cả khi quên tắt đăng ký trên Supabase.
//  - Chỉ cho gọi 2 Edge Function của site.
//  - Giới hạn số lần thử mật khẩu theo IP (best-effort; bộ nhớ chỉ tồn tại trong từng instance serverless).
//  - Chặn request từ website khác (kiểm tra Origin) và body quá lớn.
const ALLOWED = [
  { m: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE'], re: /^rest\/v1\// },
  { m: ['POST'], re: /^auth\/v1\/token$/ },            // đăng nhập bằng mật khẩu + refresh token
  { m: ['GET'],  re: /^auth\/v1\/user$/ },             // đọc thông tin phiên hiện tại
  { m: ['POST'], re: /^auth\/v1\/logout$/ },           // đăng xuất
  { m: ['POST'], re: /^functions\/v1\/(daily-sync|add-item)$/ },
];
const PASS_HEADERS = ['content-type', 'prefer', 'accept', 'accept-profile', 'content-profile',
  'range', 'range-unit', 'x-client-info', 'x-upsert', 'x-supabase-api-version', 'if-match', 'if-none-match'];
const DROP_RESPONSE = ['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'set-cookie'];
const MAX_BODY = 2 * 1024 * 1024;           // 2 MB (đủ cho nhập CSV)
const LOGIN_MAX = 6, LOGIN_WINDOW = 10 * 60 * 1000;
const tries = new Map();                    // ip -> [timestamp...]

const json = (obj, status, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

function tooManyLogins(ip) {
  const now = Date.now();
  const list = (tries.get(ip) || []).filter(t => now - t < LOGIN_WINDOW);
  list.push(now); tries.set(ip, list);
  if (tries.size > 5000) for (const [k, v] of tries) if (!v.some(t => now - t < LOGIN_WINDOW)) tries.delete(k);
  return list.length > LOGIN_MAX;
}

export default async (req) => {
  const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
  if (!base || !key) return json({ error: 'Chưa cấu hình SUPABASE_URL / SUPABASE_ANON_KEY trên Netlify.' }, 500);

  const u = new URL(req.url);
  const path = u.pathname.replace(/^\/api\/sb\//, '');
  if (path.includes('..') || path.includes('//') || path.includes('%')) return json({ error: 'Not found' }, 404);
  const rule = ALLOWED.find(r => r.re.test(path));
  if (!rule) return json({ error: 'Not found' }, 404);
  if (!rule.m.includes(req.method)) return json({ error: 'Method not allowed' }, 405);

  // Chỉ nhận request từ chính website này
  const origin = req.headers.get('origin');
  if (origin) { try { if (new URL(origin).host !== u.host) return json({ error: 'Forbidden' }, 403); } catch { return json({ error: 'Forbidden' }, 403); } }

  const len = Number(req.headers.get('content-length') || 0);
  if (len > MAX_BODY) return json({ error: 'Payload too large' }, 413);

  // Giới hạn thử mật khẩu
  if (path === 'auth/v1/token' && u.searchParams.get('grant_type') === 'password') {
    const ip = req.headers.get('x-nf-client-connection-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
    if (tooManyLogins(ip)) return json({ error: 'Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau 10 phút.' }, 429, { 'retry-after': '600' });
  }

  const headers = new Headers();
  for (const h of PASS_HEADERS) { const v = req.headers.get(h); if (v) headers.set(h, v); }
  headers.set('apikey', key);
  const auth = req.headers.get('authorization');
  // Chưa đăng nhập → dùng anon key; đã đăng nhập (admin) → giữ nguyên JWT của người dùng.
  headers.set('authorization', !auth || auth === 'Bearer proxy' ? 'Bearer ' + key : auth);

  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const body = hasBody ? await req.arrayBuffer() : undefined;
  if (body && body.byteLength > MAX_BODY) return json({ error: 'Payload too large' }, 413);
  const res = await fetch(base.replace(/\/$/, '') + '/' + path + u.search, { method: req.method, headers, body });
  const out = new Headers(res.headers);
  DROP_RESPONSE.forEach(h => out.delete(h));
  if (path.startsWith('auth/')) out.set('cache-control', 'no-store');
  return new Response(res.body, { status: res.status, headers: out });
};

export const config = { path: '/api/sb/*' };
