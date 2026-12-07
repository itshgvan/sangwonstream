// Proxy tới Supabase: giấu SUPABASE_URL và SUPABASE_ANON_KEY khỏi mã nguồn trình duyệt.
// Đặt 2 biến này trong Netlify → Site configuration → Environment variables.
const ALLOWED_PATH = /^(rest|auth|functions)\/v1\//;
const PASS_HEADERS = ['content-type', 'prefer', 'accept', 'accept-profile', 'content-profile',
  'range', 'range-unit', 'x-client-info', 'x-upsert', 'x-supabase-api-version', 'if-match', 'if-none-match'];
const DROP_RESPONSE = ['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'set-cookie'];

const json = (obj, status) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });

export default async (req) => {
  const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
  if (!base || !key) return json({ error: 'Chưa cấu hình SUPABASE_URL / SUPABASE_ANON_KEY trên Netlify.' }, 500);
  if (!['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'HEAD'].includes(req.method)) return json({ error: 'Method not allowed' }, 405);

  const u = new URL(req.url);
  const path = u.pathname.replace(/^\/api\/sb\//, '');
  if (!ALLOWED_PATH.test(path) || path.includes('..')) return json({ error: 'Not found' }, 404);

  const headers = new Headers();
  for (const h of PASS_HEADERS) { const v = req.headers.get(h); if (v) headers.set(h, v); }
  headers.set('apikey', key);
  const auth = req.headers.get('authorization');
  // Chưa đăng nhập → dùng anon key; đã đăng nhập (admin) → giữ nguyên JWT của người dùng.
  headers.set('authorization', !auth || auth === 'Bearer proxy' ? 'Bearer ' + key : auth);

  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const res = await fetch(base.replace(/\/$/, '') + '/' + path + u.search, {
    method: req.method, headers, body: hasBody ? await req.arrayBuffer() : undefined
  });
  const out = new Headers(res.headers);
  DROP_RESPONSE.forEach(h => out.delete(h));
  return new Response(res.body, { status: res.status, headers: out });
};

export const config = { path: '/api/sb/*' };
