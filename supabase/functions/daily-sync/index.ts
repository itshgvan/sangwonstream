import { createClient } from "npm:@supabase/supabase-js@2";
import { soundcloudPlays } from "../_shared/soundcloud.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const YT_KEY = Deno.env.get("YOUTUBE_API_KEY") ?? "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function authorized(req: Request): Promise<boolean> {
  const secret = Deno.env.get("CRON_SECRET");
  if (secret && req.headers.get("x-cron-secret") === secret) return true;
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) return false;
  const { data } = await sb.auth.getUser(token);
  if (!data.user) return false;
  const { data: a } = await sb.from("admin_users").select("user_id").eq("user_id", data.user.id).maybeSingle();
  return !!a; // sync thủ công: chỉ admin
}

async function retry<T>(fn: () => Promise<T>, n = 3): Promise<T> {
  let err: unknown;
  for (let i = 0; i < n; i++) {
    try { return await fn(); } catch (e) { err = e; await new Promise((r) => setTimeout(r, 1000 * 2 ** i)); }
  }
  throw err;
}

async function youtubeViews(id: string): Promise<number> {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(id)}&key=${YT_KEY}`);
  if (!r.ok) throw new Error(`YouTube HTTP ${r.status}`);
  const v = (await r.json()).items?.[0]?.statistics?.viewCount;
  if (v === undefined) throw new Error("YouTube: không có dữ liệu (video riêng tư/đã xoá?)");
  return Number(v);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!(await authorized(req))) return new Response("Unauthorized", { status: 401, headers: CORS });
  const t0 = Date.now(), BUDGET_MS = 100_000; // quá 100s thì ngừng nhận việc mới, phần còn lại do job bù xử lý
  const { only_missing = false } = await req.json().catch(() => ({}));
  const runId = crypto.randomUUID();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  const finish = (status: string, message: string) =>
    sb.from("sync_logs").update({ status, message, finished_at: new Date().toISOString() }).eq("run_id", runId).eq("kind", "run");

  const { data: items, error } = await sb.from("tracked_items").select("*").eq("is_active", true).is("archived_at", null);
  if (error) {
    await sb.from("sync_logs").insert({ run_id: runId, kind: "run", status: "failed", message: "Không đọc được danh sách item", finished_at: new Date().toISOString() });
    return new Response("DB error", { status: 500, headers: CORS });
  }
  let todo = items ?? [];
  if (only_missing) { // job bù: không có gì để làm thì không ghi log (tránh làm nhiễu trạng thái công khai)
    const { data } = await sb.from("streaming_snapshots").select("tracked_item_id").eq("snapshot_date", today);
    const done = new Set((data ?? []).map((r) => r.tracked_item_id));
    todo = todo.filter((i) => !done.has(i.id));
    if (!todo.length) return Response.json({ nothing_to_do: true }, { headers: CORS });
  }

  await sb.from("sync_logs").insert({ run_id: runId, kind: "run", status: "running", message: only_missing ? "catch-up" : "started" });
  let ok = 0, failed = 0, deferred = 0;
  const queue = [...todo];
  const worker = async () => { // 3 worker song song; mỗi item độc lập, lỗi 1 item không chặn item khác
    for (let it = queue.shift(); it; it = queue.shift()) {
      if (Date.now() - t0 > BUDGET_MS) { deferred++; continue; }
      const started = new Date().toISOString();
      try {
        const metric = it.platform === "youtube" ? "views" : "plays";
        const value = await retry(() => it.platform === "youtube" ? youtubeViews(it.external_id) : soundcloudPlays(it.external_id));
        const { data: res, error: e } = await sb.rpc("record_snapshot", { p_item: it.id, p_metric: metric, p_value: value, p_source: "API" });
        if (e) throw new Error(e.message);
        ok++;
        await sb.from("sync_logs").insert({ run_id: runId, kind: "item", tracked_item_id: it.id, status: "success",
          message: `${metric}=${value} (${res.status})`, started_at: started, finished_at: new Date().toISOString() });
      } catch (e) {
        failed++;
        await sb.from("sync_logs").insert({ run_id: runId, kind: "item", tracked_item_id: it.id, status: "failed",
          message: String((e as Error).message).slice(0, 300), started_at: started, finished_at: new Date().toISOString() });
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  const status = ok === 0 && (failed > 0 || deferred > 0) ? "failed" : failed > 0 || deferred > 0 ? "partial" : "success";
  await finish(status, `ok=${ok} failed=${failed} deferred=${deferred} total=${todo.length}`);
  // Trả 500 khi thất bại hoàn toàn để GitHub Actions báo email cho bạn
  return Response.json({ run_id: runId, status, ok, failed, deferred }, { status: status === "failed" ? 500 : 200, headers: CORS });
});
