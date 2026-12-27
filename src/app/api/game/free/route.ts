import { cached, fetchJson } from "@/lib/game";

export const dynamic = "force-dynamic";

/**
 * GET /api/game/free — بازی‌های رایگان (بخش ۱۱)
 * منابع رایگان بدون کلید: GamerPower API + Epic Games Store (پیشنهادهای رسمی رایگان)
 */
interface GamerPowerGiveaway {
  id: number;
  title: string;
  worth: string;
  thumbnail: string;
  image: string;
  description: string;
  instructions?: string;
  open_giveaway_url: string;
  published_date: string;
  end_date: string;
  platforms: string;
  type: string;
  status?: string;
}
interface EpicPromo {
  promotionalOffer?: { discountPrice?: { price?: number; formattedPrice?: string }; endDate?: string; startDate?: string };
}
interface EpicGame {
  id: string;
  title: string;
  description?: string;
  keyImages?: { type: string; url: string }[];
  priceInfo?: { lineOffers?: { appliedRules?: { id?: string } }[] };
  promotions?: {
    promotionalOffers?: EpicPromo[][];
    upcomingPromotionalOffers?: EpicPromo[][];
  };
  productSlug?: string;
  catalogNs?: { mappings?: { pageSlug?: string }[] };
}

export interface FreeGameDTO {
  id: string;
  title: string;
  image: string | null;
  worth: string | null;
  status: "active" | "upcoming";
  startDate: string | null;
  endDate: string | null;
  url: string;
  description?: string;
  source: string;
  sourceUrl: string;
}

async function fetchFree(): Promise<FreeGameDTO[]> {
  const out: FreeGameDTO[] = [];
  const [gamerPowerRes, epicRes] = await Promise.allSettled([
    fetchJson<GamerPowerGiveaway[]>("https://www.gamerpower.com/api/giveaways?platform=pc&type=game&sort-by=popularity"),
    fetchJson<{ data?: { Catalog?: { searchStore?: { elements?: EpicGame[] } } } }>(
      "https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en&country=US&allowCountries=US",
    ),
  ]);
  if (gamerPowerRes.status === "fulfilled" && Array.isArray(gamerPowerRes.value)) {
    for (const g of gamerPowerRes.value.slice(0, 14)) {
      out.push({
        id: `gp-${g.id}`,
        title: g.title.replace(/\s*\(Steam\)|\(Epic Games\)/gi, "").trim() || g.title,
        image: g.image || g.thumbnail || null,
        worth: g.worth || null,
        status: /Active/i.test(g.status ?? "Active") ? "active" : "active",
        startDate: g.published_date || null,
        endDate: g.end_date || null,
        url: g.open_giveaway_url || `https://www.gamerpower.com/open/giveaway/${g.id}`,
        description: g.description?.slice(0, 240),
        source: "GamerPower",
        sourceUrl: `https://www.gamerpower.com/open/giveaway/${g.id}`,
      });
    }
  }
  if (epicRes.status === "fulfilled") {
    const games = epicRes.value.data?.Catalog?.searchStore?.elements ?? [];
    const now = Date.now();
    for (const g of games) {
      const active = (g.promotions?.promotionalOffers ?? []).flat().filter((p) => {
        const end = p.promotionalOffer?.endDate ? new Date(p.promotionalOffer.endDate).getTime() : 0;
        const start = p.promotionalOffer?.startDate ? new Date(p.promotionalOffer.startDate).getTime() : 0;
        return (p.promotionalOffer?.discountPrice?.price ?? 1) === 0 && start <= now && (!end || end > now);
      });
      const upcoming = (g.promotions?.upcomingPromotionalOffers ?? []).flat().filter((p) => (p.promotionalOffer?.discountPrice?.price ?? 1) === 0);
      const promo = active[0] ?? upcoming[0];
      if (!promo) continue;
      const slug = g.productSlug || g.catalogNs?.mappings?.[0]?.pageSlug;
      out.push({
        id: `epic-${g.id}`,
        title: g.title,
        image: (g.keyImages ?? []).find((i) => i.type === "OfferImageWide")?.url ?? (g.keyImages ?? [])[0]?.url ?? null,
        worth: "رایگان",
        status: active[0] ? "active" : "upcoming",
        startDate: promo.promotionalOffer?.startDate ?? null,
        endDate: promo.promotionalOffer?.endDate ?? null,
        url: slug ? `https://store.epicgames.com/p/${slug}` : "https://store.epicgames.com/en-US/free-games",
        description: g.description?.slice(0, 240),
        source: "Epic Games Store",
        sourceUrl: "https://store.epicgames.com/en-US/free-games",
      });
    }
  }
  return out;
}

export async function GET() {
  try {
    const { data, stale } = await cached<FreeGameDTO[]>("game-free", 3600_000, fetchFree);
    return Response.json({
      ok: true,
      stale,
      items: data,
      sources: [
        { source: "GamerPower API", sourceUrl: "https://www.gamerpower.com/api-read" },
        { source: "Epic Games Store — بازی‌های رایگان", sourceUrl: "https://store.epicgames.com/en-US/free-games" },
      ],
    });
  } catch {
    return Response.json({ ok: false, error: "دریافت بازی‌های رایگان ممکن نشد — کمی بعد دوباره تلاش کنید. (منابع: GamerPower، Epic Games Store)" }, { status: 502 });
  }
}
