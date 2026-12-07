// Admin dán link -> tự lấy tên/ảnh/số hiện tại -> thêm vào danh sách theo dõi + ghi snapshot đầu tiên.
import { createClient } from "npm:@supabase/supabase-js@2";
import { soundcloudResolve } from "../_shared/soundcloud.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const J = (b: unknown, status = 200) => Response.json(b, { status, headers: CORS });

async function isAdmin(req: Request): Promise<boolean> {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) return false;
  const { data } = await sb.auth.getUser(token);
  if (!data.user) return false;
  const { data: a } = await sb.from("admin_users").select("user_id").eq("user_id", data.user.id).maybeSingle();
  return !!a;
}

function parse(raw: string): { platform: "youtube"; id: string } | { platform: "soundcloud"; url: string } | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  const h = u.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let v: string | null | undefined = null;
  if (h === "youtu.be") v = u.pathname.slice(1, 12);
  else if (h === "youtube.com") v = u.searchParams.get("v") || u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1];
  if (v && /^[\w-]{11}$/.test(v)) return { platform: "youtube", id: v };
  if (h === "soundcloud.com" && u.pathname.split("/").filter(Boolean).length >= 2)
    return { platform: "soundcloud", url: `https://soundcloud.com${u.pathname}` };
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!(await isAdmin(req))) return J({ error: "Không có quyền" }, 401);
  const { url, category, era_id } = await req.json().catch(() => ({}));
  const p = parse(String(url ?? ""));
  if (!p) return J({ error: "Link không hợp lệ (chỉ hỗ trợ video YouTube và track SoundCloud)" }, 400);

  let row: Record<string, unknown>, count: number, metric: string;
  try {
    if (p.platform === "youtube") {
      if (category !== "fancam" && category !== "promo") return J({ error: "Chọn loại video" }, 400);
      if (category === "fancam" && !era_id) return J({ error: "Fancam cần chọn era" }, 400);
      const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${p.id}&key=${Deno.env.get("YOUTUBE_API_KEY")}`);
      if (!r.ok) return J({ error: `YouTube API lỗi ${r.status}` }, 502);
      const it = (await r.json()).items?.[0];
      if (!it) return J({ error: "Không tìm thấy video (riêng tư hoặc đã xoá?)" }, 404);
      const th = it.snippet.thumbnails;
      row = { platform: "youtube", title: it.snippet.title, artist: it.snippet.channelTitle, external_id: p.id,
        external_url: `https://www.youtube.com/watch?v=${p.id}`, artwork_url: (th.high ?? th.medium ?? th.default)?.url ?? null,
        category, era_id: category === "fancam" ? era_id : null };
      count = Number(it.statistics.viewCount); metric = "views";
    } else {
      const t = await soundcloudResolve(p.url);
      row = { platform: "soundcloud", title: t.title, artist: t.artist, external_id: String(t.id),
        external_url: t.permalink_url ?? p.url, artwork_url: t.artwork_url, category: null, era_id: null };
      count = t.playback_count; metric = "plays";
    }
  } catch (e) { return J({ error: "Lỗi lấy dữ liệu: " + (e as Error).message }, 502); }

  const { data: item, error } = await sb.from("tracked_items").insert(row).select().single();
  if (error) return J({ error: error.code === "23505" ? "Link này đã có trong danh sách (có thể đang ở mục Đã lưu trữ)" : error.message }, 409);
  let warning: string | undefined;
  if (typeof count === "number" && count >= 0) {
    const { error: e2 } = await sb.rpc("record_snapshot", { p_item: item.id, p_metric: metric, p_value: count, p_source: "API" });
    if (e2) warning = e2.message;
  } else warning = "Chưa lấy được số đếm; lần đồng bộ tự động sẽ bổ sung";
  return J({ item, count, warning });
});
