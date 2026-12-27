import { refreshAllFeeds } from "@/lib/news";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// ---------- Rate limit در حافظه: ۱ در دقیقه برای هر IP + سقف کلی ۱ در ۳۰ ثانیه ----------
// (ممیزی ۲۷ دسامبر — SEC-P7-001) وقتی پشت Caddy هستیم، header_up در Caddyfile مقدار
// X-Forwarded-For را با remote_host واقعی بازنویسی می‌کند؛ در دسترسی مستقیم به :3000
// این هدر قابل جعل است — سقف کلی، بار کراولر را در همان حالت هم مهار می‌کند.
const WINDOW_MS = 60_000;
const GLOBAL_WINDOW_MS = 30_000;
const hits = new Map<string, number>();
let globalLast = 0;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const last = hits.get(ip);
  if (last && now - last < WINDOW_MS) return true;
  hits.set(ip, now);
  // پاکسازی ورودی‌های منقضی تا حافظه رشد نکند
  if (hits.size > 1_000) {
    for (const [k, v] of hits) if (now - v > WINDOW_MS) hits.delete(k);
  }
  return false;
}

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

async function handle(req: NextRequest) {
  const ip = clientIp(req);
  const now = Date.now();
  if (now - globalLast < GLOBAL_WINDOW_MS) {
    return Response.json(
      {
        ok: false,
        error: "rate-limited",
        message: "ظرفیت به‌روزرسانی دستی موقتاً پر است؛ چند لحظه بعد دوباره تلاش کنید.",
      },
      { status: 429, headers: { "Retry-After": "30" } },
    );
  }
  if (isRateLimited(ip)) {
    return Response.json(
      {
        ok: false,
        error: "rate-limited",
        message: "هر آی‌پی حداکثر یک‌بار در دقیقه می‌تواند به‌روزرسانی دستی بزند. چند لحظه بعد دوباره تلاش کنید.",
      },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }
  globalLast = now;

  const category = req.nextUrl.searchParams.get("category") ?? undefined;
  // فیلتر زبان سراسری: وقتی «فقط فارسی» فعال است، رفرش دستی هم فقط منابع فارسی را می‌گیرد
  const rawLang = req.nextUrl.searchParams.get("lang") ?? undefined;
  const lang = rawLang === "fa" || rawLang === "en" ? rawLang : undefined;
  const started = Date.now();
  const results = await refreshAllFeeds(category, lang);
  const ok = results.filter((r) => r.status === "ok");
  return Response.json({
    ok: true,
    durationMs: Date.now() - started,
    feeds: results.length,
    succeeded: ok.length,
    failed: results.length - ok.length,
    articles: ok.reduce((s, r) => s + r.count, 0),
    results,
  });
}

// فقط POST — مسیر رفرش با GET (مثلاً prefetch مرورگر) قابل فعال‌سازی نیست
export const POST = handle;
