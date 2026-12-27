import { cached, steamFetchJson } from "@/lib/game";

export const dynamic = "force-dynamic";

/**
 * GET /api/game/trailers — تریلرهای جدید (بخش ۱۱)
 * منبع: Steam Store API — تریلر رسمی بازی‌های «در راه» (ویدیو hotlink از CDN رسمی استیم؛
 * هیچ فایلی ذخیره/بازنشر نمی‌شود — مشخصات: تصاویر فقط با hotlink رسمی منبع)
 */
interface SteamFeatured {
  coming_soon?: { items?: { id?: string; name?: string }[] };
  new_releases?: { items?: { id?: string; name?: string }[] };
}
interface AppDetails {
  [id: string]: { success?: boolean; data?: { name?: string; header_image?: string; movies?: { id?: string; name?: string; thumbnail?: string; hls_h264?: string; dash_h264?: string; mp4?: Record<string, string> | null; webm?: Record<string, string> | null }[] } };
}

export interface TrailerDTO {
  id: string;
  title: string;
  gameTitle: string;
  videoUrl: string;
  poster: string | null;
  url: string;
  source: string;
  sourceUrl: string;
}

async function appTrailers(appid: string, fallbackName: string): Promise<TrailerDTO[]> {
  try {
    const j = await steamFetchJson<AppDetails>(`https://store.steampowered.com/api/appdetails?appids=${appid}&l=english`);
    const d = j[appid]?.data;
    if (!d) return [];
    const out: TrailerDTO[] = [];
    for (const m of d.movies ?? []) {
      // استیم حالا HLS/DASH می‌دهد (mp4 تدریجی حذف شده) — پخش با hls.js سمت کلاینت
      const url = m.hls_h264 ?? m.dash_h264 ?? m.mp4?.max ?? m.mp4?.["480"] ?? null;
      if (!url) continue;
      if (!url) continue;
      out.push({
        id: `st-${m.id ?? appid}`,
        title: m.name ?? "تریلر",
        gameTitle: d.name ?? fallbackName,
        videoUrl: url,
        poster: m.thumbnail ?? d.header_image ?? null,
        url: `https://store.steampowered.com/app/${appid}`,
        source: "Steam Store",
        sourceUrl: `https://store.steampowered.com/app/${appid}`,
      });
      if (out.length >= 2) break;
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchTrailers(): Promise<TrailerDTO[]> {
  const feat = await steamFetchJson<SteamFeatured>("https://store.steampowered.com/api/featuredcategories?l=english&cc=us");
  // اول بازی‌های در راه، بعد تازه‌های پرفروش — تا ۱۰ بازی، حداکثر ۱۶ تریلر
  const ids = [
    ...(feat.coming_soon?.items ?? []).map((i) => i.id),
    ...(feat.new_releases?.items ?? []).map((i) => i.id),
  ]
    .filter(Boolean)
    .slice(0, 10) as string[];
  const names = new Map<string, string>();
  for (const i of feat.coming_soon?.items ?? []) if (i.id) names.set(i.id, i.name ?? "");
  for (const i of feat.new_releases?.items ?? []) if (i.id) names.set(i.id, i.name ?? "");
  const trailers: TrailerDTO[] = [];
  for (let i = 0; i < ids.length; i += 4) {
    const chunk = await Promise.all(ids.slice(i, i + 4).map((id) => appTrailers(id, names.get(id) ?? "")));
    trailers.push(...chunk.flat());
    if (trailers.length >= 16) break;
  }
  return trailers.slice(0, 16);
}

export async function GET() {
  try {
    const { data, stale } = await cached<TrailerDTO[]>("trailers", 6 * 3600_000, fetchTrailers);
    return Response.json({ ok: true, stale, items: data, sources: [{ source: "Steam Store API (تریلر رسمی)", sourceUrl: "https://store.steampowered.com/api" }] });
  } catch {
    return Response.json({ ok: false, error: "دریافت تریلرها ممکن نشد — کمی بعد دوباره تلاش کنید. (منبع: Steam Store API)" }, { status: 502 });
  }
}
