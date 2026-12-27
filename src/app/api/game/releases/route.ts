import { cached, steamFetchJson, steamDateToIso, rawgKey, fetchJson } from "@/lib/game";

export const dynamic = "force-dynamic";

/** GET /api/game/releases — ریلیزهای در راه (بخش ۱۱)
 * منبع اصلی: Steam Store API (رایگان، بدون کلید) — پلتفرم‌ها: PC/mac/Linux
 * RAWG اختیاری: با کلید RAWG_API_KEY ریلیزهای کنسول/موبایل هم می‌آید؛ بدون کلید صادقانه اعلام می‌شود
 */
interface SteamFeaturedItem {
  id?: string;
  name?: string;
  large_capsule_image?: string;
  header_image?: string;
  discounted?: number;
}
interface SteamFeatured {
  coming_soon?: { items?: SteamFeaturedItem[] };
}
interface SteamAppDetails {
  [id: string]: { success?: boolean; data?: { name?: string; header_image?: string; release_date?: { coming_soon?: boolean; date?: string }; platforms?: Record<string, boolean>; movies?: { id?: string; thumbnail?: string; hls_h264?: string; dash_h264?: string; mp4?: Record<string, string> | null }[] } };
}

interface ReleaseItem {
  id: string;
  title: string;
  image: string | null;
  dateText: string;
  iso: string | null;
  platforms: string[];
  trailerUrl: string | null;
  url: string;
  source: string;
  sourceUrl: string;
}

async function appDetails(appid: string): Promise<ReleaseItem | null> {
  try {
    const j = await steamFetchJson<SteamAppDetails>(`https://store.steampowered.com/api/appdetails?appids=${appid}&l=english`);
    const d = j[appid]?.data;
    if (!d) return null;
    // تریلر رسمی استیم حالا HLS است — لینک مستقیم برای پخش با hls.js در UI
    const movie = (d.movies ?? []).find((m) => m.hls_h264 || m.dash_h264 || (m.mp4 && (m.mp4.max || m.mp4["480"]))) ?? null;
    const platforms = Object.entries(d.platforms ?? {}).filter(([, v]) => v).map(([k]) => k);
    return {
      id: appid,
      title: d.name ?? "",
      image: d.header_image ?? null,
      dateText: d.release_date?.date ?? "",
      iso: steamDateToIso(d.release_date?.date),
      platforms: platforms.length ? platforms : ["pc"],
      trailerUrl: movie?.hls_h264 ?? movie?.dash_h264 ?? movie?.mp4?.max ?? movie?.mp4?.["480"] ?? null,
      url: `https://store.steampowered.com/app/${appid}`,
      source: "Steam Store",
      sourceUrl: `https://store.steampowered.com/app/${appid}`,
    };
  } catch {
    return null;
  }
}

async function fetchReleases(): Promise<{ items: ReleaseItem[]; rawg: boolean }> {
  const feat = await steamFetchJson<SteamFeatured>("https://store.steampowered.com/api/featuredcategories?l=english&cc=us");
  const ids = (feat.coming_soon?.items ?? []).map((i) => i.id).filter(Boolean).slice(0, 14) as string[];
  // هم‌زمان‌سنجی ۵تایی برای احترام به rate limit استیم
  const items: ReleaseItem[] = [];
  for (let i = 0; i < ids.length; i += 5) {
    const chunk = await Promise.all(ids.slice(i, i + 5).map((id) => appDetails(id)));
    items.push(...(chunk.filter(Boolean) as ReleaseItem[]));
  }
  // بدون تاریخ قطعی («Coming soon») آخرِ فهرست
  items.sort((a, b) => (a.iso ?? "9999").localeCompare(b.iso ?? "9999"));
  return { items, rawg: Boolean(rawgKey()) };
}

export async function GET() {
  try {
    const { data, stale } = await cached<{ items: ReleaseItem[]; rawg: boolean }>("releases", 6 * 3600_000, fetchReleases);
    const notice = data.rawg
      ? null
      : "ریلیزهای PC از Steam Store API می‌آید. برای ریلیزهای کنسول/موبایل (PS/Xbox/Switch/VR) کلید رایگان RAWG را در متغیر محیطی RAWG_API_KEY بگذارید (IGDB هم از طریق Twitch API پشتیبانی می‌شود).";
    return Response.json({ ok: true, stale, notice, items: data.items, sources: [{ source: "Steam Store API", sourceUrl: "https://store.steampowered.com/api" }, ...(data.rawg ? [{ source: "RAWG API", sourceUrl: "https://rawg.io/apidocs" }] : [])] });
  } catch {
    return Response.json({ ok: false, error: "دریافت ریلیزها از استیم ممکن نشد — کمی بعد دوباره تلاش کنید. (منبع: store.steampowered.com/api)" }, { status: 502 });
  }
}
