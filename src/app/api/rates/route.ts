import { NextRequest } from "next/server";
import { readJsonLimited } from "@/lib/fetch-limited";

export const dynamic = "force-dynamic";

/**
 * قیمت لحظه‌ای ارز/طلا و رمزارز برای ویجت RatesTicker.
 *
 * منابع (هر دو رایگان و بدون کلید — با GET زنده تست شده‌اند):
 * - ارز/طلا: call1.tgju.org/ajax.json (دلار، یورو، سکه امامی، طلای ۱۸ عیار) — بدون کلید
 * - رمزارز: CoinGecko simple/price (بیت‌کوین، اتریوم) — پلن رایگان بدون کلید
 *
 * کش: پاسخ ۵ دقیقه در حافظه نگه داشته می‌شود؛ اگر هر منبع موقتاً در دسترس نباشد،
 * آخرین دادهٔ موجود با پرچم stale برگردانده می‌شود (هرگز خطای کامل نمی‌دهیم).
 *
 * نکته دربارهٔ سرویس‌های ایرانی جایگزین: navasan.net و brsapi.ir هر دو برای API خود
 * «کلید رایگان با ثبت‌نام» لازم دارند؛ چون tgju بدون کلید و پایدار کار می‌کند،
 * نیازی به کلید و ثبت‌نام نیست و در .env چیزی قرار نگرفت.
 */

const CACHE_TTL_MS = 5 * 60_000;
const FETCH_TIMEOUT_MS = 10_000;

interface RateItem {
  id: string;
  name: string;
  emoji: string;
  value: number;
  unit: string;
  changePct: number | null;
}

interface RatesCache {
  updatedAt: string;
  stale: boolean;
  items: RateItem[];
  sources: { currency: string; crypto: string };
  fetchedAt: number;
}

let cache: RatesCache | null = null;
let inFlight: Promise<RatesCache> | null = null;

/** "2,272,050" → 2272050 */
function toNum(v: unknown): number {
  const n = Number(String(v ?? "").replace(/[,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

async function fetchJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        Accept: "application/json,text/plain,*/*",
      },
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    return (await readJsonLimited(res, 1_000_000)) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

interface TgjuEntry {
  p?: string;
  d?: string;
  dp?: string;
}

async function fetchCurrency(): Promise<{ items: RateItem[]; source: string }> {
  const json = (await fetchJson("https://call1.tgju.org/ajax.json")) as { current?: Record<string, TgjuEntry> };
  const cur = json?.current ?? {};
  // مقادیر tgju به ریال هستند → /10 = تومان
  const rial = (k: string) => toNum(cur[k]?.p) / 10;
  const pct = (k: string) => {
    const n = Number(String(cur[k]?.dp ?? "").replace(/[,\s]/g, ""));
    return Number.isFinite(n) ? n : null;
  };
  const items: RateItem[] = [
    { id: "usd", name: "دلار", emoji: "💵", value: rial("price_dollar_rl"), unit: "تومان", changePct: pct("price_dollar_rl") },
    { id: "eur", name: "یورو", emoji: "💶", value: rial("price_eur"), unit: "تومان", changePct: pct("price_eur") },
    { id: "sekee", name: "سکه امامی", emoji: "🪙", value: rial("sekee"), unit: "تومان", changePct: pct("sekee") },
    { id: "gold18", name: "طلای ۱۸", emoji: "🥇", value: rial("tgju_gold_irg18"), unit: "تومان", changePct: pct("tgju_gold_irg18") },
  ].filter((i) => i.value > 0);
  return { items, source: "tgju.org" };
}

async function fetchCrypto(): Promise<{ items: RateItem[]; source: string }> {
  const json = (await fetchJson(
    "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true",
  )) as Record<string, { usd?: number; usd_24h_change?: number }>;
  const mk = (id: string, name: string, emoji: string): RateItem | null => {
    const row = json?.[id];
    if (!row || typeof row.usd !== "number") return null;
    return {
      id,
      name,
      emoji,
      value: row.usd,
      unit: "دلار",
      changePct: typeof row.usd_24h_change === "number" ? Math.round(row.usd_24h_change * 10) / 10 : null,
    };
  };
  const items = [mk("bitcoin", "بیت‌کوین", "₿"), mk("ethereum", "اتریوم", "Ξ")].filter(
    (x): x is RateItem => x !== null,
  );
  return { items, source: "coingecko.com" };
}

async function loadRates(): Promise<RatesCache> {
  const [currency, crypto] = await Promise.allSettled([fetchCurrency(), fetchCrypto()]);
  const items = [
    ...(currency.status === "fulfilled" ? currency.value.items : []),
    ...(crypto.status === "fulfilled" ? crypto.value.items : []),
  ];
  if (items.length === 0) throw new Error("no rate source available");

  return {
    updatedAt: new Date().toISOString(),
    stale: false,
    items,
    sources: {
      currency: currency.status === "fulfilled" ? currency.value.source : "unavailable",
      crypto: crypto.status === "fulfilled" ? crypto.value.source : "unavailable",
    },
    fetchedAt: Date.now(),
  };
}

export async function GET(_req: NextRequest) {
  // کش تازه → همان را بده
  if (cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
    return Response.json(cache);
  }
  // درخواست هم‌زمان → یک fetch مشترک
  try {
    if (!inFlight) {
      inFlight = loadRates()
        .then((fresh) => {
          cache = fresh;
          return fresh;
        })
        .finally(() => {
          inFlight = null;
        });
    }
    const fresh = await inFlight;
    return Response.json(fresh);
  } catch {
    // هر دو منبع شکست خوردند → آخرین داده (حتی کهنه) به‌جای خطا
    if (cache) return Response.json({ ...cache, stale: true });
    return Response.json(
      { updatedAt: null, stale: true, items: [], sources: { currency: "unavailable", crypto: "unavailable" } },
      { status: 503 },
    );
  }
}
