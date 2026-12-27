import { readJsonLimited } from "@/lib/fetch-limited";
/**
 * بخش ۱۱ — زیرساخت دادهٔ گیمر
 * همهٔ منابع: رایگان و بدون کلید پولی (Steam Store API، CheapShark، GamerPower، Epic)
 * RAWG/IGDB اختیاری: فقط اگر کاربر کلید بگذارد (RAWG_API_KEY) — بدون کلید، صادقانه اعلام می‌شود
 * کش در حافظه + «fallback به کش کهنه»: خطای API هرگز صفحهٔ خالی نمی‌دهد (مشخصات بخش ۱۱)
 */

const UA = "WorldRadar/1.0 (game calendar; contact@example.org)";
const STEAM_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36";

interface CacheEntry<T> {
  data: T;
  at: number;
  ok: boolean;
}
const memCache = new Map<string, CacheEntry<unknown>>();

export interface GameSource {
  source: string;
  sourceUrl: string;
}

/** واکشی با کش + fallback کهنه */
export async function cached<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
): Promise<{ data: T; stale: boolean }> {
  const hit = memCache.get(key) as CacheEntry<T> | undefined;
  if (hit && Date.now() - hit.at < ttlMs) return { data: hit.data, stale: false };
  try {
    const data = await fetcher();
    memCache.set(key, { data, at: Date.now(), ok: true });
    return { data, stale: false };
  } catch (err) {
    if (hit) return { data: hit.data, stale: true };
    throw err;
  }
}

export async function fetchJson<T>(url: string, ua = UA, timeoutMs = 12000): Promise<T> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { "User-Agent": ua, Accept: "application/json" }, signal: controller.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await readJsonLimited(res, 2_000_000)) as T;
  } finally {
    clearTimeout(t);
  }
}

export const steamFetchJson = <T,>(url: string) => fetchJson<T>(url, STEAM_UA);

/** تاریخ استیم («27 Aug, 2026» / «Coming soon») → ISO یا null */
export function steamDateToIso(s: string | null | undefined): string | null {
  if (!s) return null;
  const MONTHS: Record<string, number> = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
    january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  };
  const m = s.match(/(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(20\d\d)/);
  if (m) {
    const month = MONTHS[m[2].toLowerCase()];
    if (month) return `${m[3]}-${String(month).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`;
  }
  const y = s.match(/(20\d\d)/);
  if (y) return `${y[1]}-01-01`; // فقط سال اعلام شده
  return null;
}

/** برچسب پلتفرم فارسی */
export const PLATFORM_FA: Record<string, string> = {
  pc: "PC", mac: "macOS", linux: "Linux", ps: "PlayStation", xbox: "Xbox",
  switch: "Switch", vr: "VR", mobile: "موبایل",
};

/** اختیاری: کلید RAWG برای ریلیزهای چندسکویی (کنسول/موبایل) — بدون کلید صادقانه اعلام می‌شود */
export function rawgKey(): string | null {
  const k = process.env.RAWG_API_KEY;
  return k && k.trim() ? k.trim() : null;
}
