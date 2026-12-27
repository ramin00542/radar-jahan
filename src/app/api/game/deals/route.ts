import { cached, fetchJson } from "@/lib/game";

export const dynamic = "force-dynamic";

/**
 * GET /api/game/deals — تخفیف‌های بازی (بخش ۱۱)
 * منبع: CheapShark API (رایگان، بدون کلید) — قیمت و تخفیف فروشگاه‌های معتبر
 * تصویر/لینک hotlink رسمی از خود CheapShark است (بازنشر ذخیره‌شده ندارد)
 */
interface CheapDeal {
  dealID: string;
  title: string;
  storeID: string;
  salePrice: string;
  normalPrice: string;
  savings: string;
  thumb: string;
  metacriticScore?: string;
  steamRatingText?: string;
  steamAppID?: string | null;
  gameID: string;
}
interface CheapStore {
  storeID: string;
  storeName: string;
}

export interface DealDTO {
  id: string;
  title: string;
  thumb: string | null;
  salePrice: string;
  normalPrice: string;
  savings: string;
  storeName: string;
  metacritic: string | null;
  url: string;
  source: string;
  sourceUrl: string;
}

async function fetchDeals(): Promise<{ items: DealDTO[] }> {
  const [deals, stores] = await Promise.all([
    fetchJson<CheapDeal[]>("https://www.cheapshark.com/api/1.0/deals?pageSize=24&sortBy=Savings&steamRating=0&lowerPrice=0&onSale=1", "WorldRadar/1.0 (game calendar; contact@example.org)"),
    fetchJson<CheapStore[]>("https://www.cheapshark.com/api/1.0/stores", "WorldRadar/1.0 (game calendar; contact@example.org)"),
  ]);
  const storeMap = new Map(stores.map((s) => [s.storeID, s.storeName]));
  return {
    items: deals.map((d) => ({
      id: `cs-${d.dealID}`,
      title: d.title,
      thumb: d.thumb || null,
      salePrice: d.salePrice,
      normalPrice: d.normalPrice,
      savings: Number(d.savings).toFixed(0),
      storeName: storeMap.get(d.storeID) ?? `Store ${d.storeID}`,
      metacritic: d.metacriticScore && d.metacriticScore !== "0" ? d.metacriticScore : null,
      url: `https://www.cheapshark.com/redirect?dealID=${encodeURIComponent(d.dealID)}`,
      source: "CheapShark",
      sourceUrl: "https://www.cheapshark.com/api",
    })),
  };
}

export async function GET() {
  try {
    const { data, stale } = await cached("deals", 3 * 3600_000, fetchDeals);
    return Response.json({ ok: true, stale, items: data.items, sources: [{ source: "CheapShark API", sourceUrl: "https://www.cheapshark.com/api" }] });
  } catch {
    return Response.json({ ok: false, error: "دریافت تخفیف‌ها ممکن نشد — کمی بعد دوباره تلاش کنید. (منبع: CheapShark API)" }, { status: 502 });
  }
}
