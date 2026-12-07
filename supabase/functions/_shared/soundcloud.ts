// SoundCloud KHÔNG cần API key / Artist Pro: dùng api-v2 công khai (giống trang web soundcloud.com dùng)
// với một client_id công khai lấy từ chính trang web. Đây là API không chính thức → có thể đổi bất cứ lúc nào.
// Module này tự tìm client_id, tự làm mới khi bị từ chối (401/403), và có thể ghi đè bằng secret SOUNDCLOUD_CLIENT_ID.

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const API = "https://api-v2.soundcloud.com";
const env = (k: string) => (globalThis as { Deno?: { env: { get(k: string): string | undefined } } }).Deno?.env.get(k) ?? "";

let cachedId: string | null = null;
let discovering: Promise<string> | null = null;

/** Lấy client_id từ các file JS của trang soundcloud.com (cách soundcloud-scraper & youtube-dl đang dùng). */
async function discoverClientId(): Promise<string> {
  const html = await (await fetch("https://soundcloud.com/", { headers: { "User-Agent": UA } })).text();
  const scripts = [...html.matchAll(/<script[^>]+src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
  if (!scripts.length) throw new Error("SoundCloud: không tìm thấy file JS của trang (trang đổi cấu trúc hoặc bị chặn)");
  // client_id thường nằm ở các bundle cuối
  for (const src of scripts.reverse()) {
    try {
      const js = await (await fetch(src, { headers: { "User-Agent": UA } })).text();
      const m = js.match(/[,{(]client_id:"([a-zA-Z0-9]{32})"/) ?? js.match(/client_id=([a-zA-Z0-9]{32})/);
      if (m) return m[1];
    } catch { /* thử file tiếp theo */ }
  }
  throw new Error("SoundCloud: không tìm thấy client_id trong JS của trang");
}

export async function getClientId(forceRefresh = false): Promise<string> {
  if (!forceRefresh) {
    if (cachedId) return cachedId;
    const fromEnv = env("SOUNDCLOUD_CLIENT_ID"); // tuỳ chọn: ghim tay client_id nếu muốn
    if (fromEnv) return (cachedId = fromEnv);
  }
  discovering ??= discoverClientId().then((id) => (cachedId = id)).finally(() => { discovering = null; });
  return discovering;
}

/** Gọi api-v2; nếu client_id hết hạn (401/403) thì tự lấy cái mới và thử lại 1 lần. */
async function scGet(path: string, params: Record<string, string> = {}): Promise<Response> {
  const call = async (forceRefresh: boolean) => {
    const q = new URLSearchParams({ ...params, client_id: await getClientId(forceRefresh) });
    return fetch(`${API}${path}?${q}`, { headers: { "User-Agent": UA, Accept: "application/json" } });
  };
  let r = await call(false);
  if (r.status === 401 || r.status === 403) { await r.body?.cancel(); r = await call(true); }
  return r;
}

export type ScTrack = {
  id: number; title: string; artist: string | null; permalink_url: string;
  artwork_url: string | null; playback_count: number;
};

function toTrack(t: Record<string, any>): ScTrack {
  if (t?.kind !== "track") throw new Error("Link này không phải một track (playlist/profile chưa hỗ trợ)");
  const c = t.playback_count;
  if (typeof c !== "number" || c < 0) throw new Error("SoundCloud: playback_count không hợp lệ (track riêng tư hoặc bị ẩn số đếm?)");
  return {
    id: t.id, title: t.title, artist: t.user?.username ?? null, permalink_url: t.permalink_url,
    artwork_url: (t.artwork_url ?? t.user?.avatar_url ?? null) ? String(t.artwork_url ?? t.user?.avatar_url).replace("-large", "-t500x500") : null,
    playback_count: c,
  };
}

/** Số lượt phát hiện tại theo ID số của track (dùng cho đồng bộ hằng ngày). */
export async function soundcloudPlays(id: string): Promise<number> {
  const r = await scGet(`/tracks/${encodeURIComponent(id)}`);
  if (r.status === 404) throw new Error("SoundCloud: track không tồn tại hoặc đã xoá/riêng tư");
  if (!r.ok) throw new Error(`SoundCloud HTTP ${r.status}`);
  return toTrack(await r.json()).playback_count;
}

/** Đổi link soundcloud.com/nghe-si/ten-bai thành thông tin track (dùng khi admin dán link). */
export async function soundcloudResolve(url: string): Promise<ScTrack> {
  const r = await scGet("/resolve", { url });
  if (r.status === 404) throw new Error("Không tìm thấy trên SoundCloud (404)");
  if (!r.ok) throw new Error(`SoundCloud HTTP ${r.status}`);
  return toTrack(await r.json());
}
