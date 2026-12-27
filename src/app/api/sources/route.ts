import { db } from "@/lib/db";
import { CATEGORIES, FEEDS } from "@/lib/feeds";
import { getAllTelegramChannels } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await db.newsSource.findMany();
  const statusMap = new Map(status.map((s) => [s.id, s]));
  const tgChannels = await getAllTelegramChannels();
  return Response.json({
    total: FEEDS.length + tgChannels.length,
    okCount: status.filter((s) => s.lastStatus === "ok").length,
    categories: CATEGORIES.map((cat) => ({
      id: cat.id,
      label: cat.label,
      emoji: cat.emoji,
      color: cat.color,
      feeds: [
        // فیدهای RSS استاندارد
        ...FEEDS.filter((f) => f.category === cat.id).map((f) => {
          const s = statusMap.get(f.id);
          return {
            id: f.id,
            name: f.name,
            url: f.url,
            language: f.language,
            type: "rss" as const,
            lastFetchedAt: s?.lastFetchedAt ?? null,
            lastStatus: s?.lastStatus ?? null,
            lastCount: s?.lastCount ?? null,
          };
        }),
        // کانال‌های عمومی تلگرام — از دیتابیس (پنل مدیر)؛ فقط فعال‌ها به چرخهٔ خبر می‌روند
        ...tgChannels
          .filter((c) => c.category === cat.id)
          .map((c) => {
            const s = statusMap.get(`tg-${c.id}`);
            return {
              id: `tg-${c.id}`,
              name: c.name,
              url: `https://t.me/${c.id}`,
              language: c.language,
              type: "telegram" as const,
              enabled: c.enabled,
              lastFetchedAt: c.lastFetchedAt ?? s?.lastFetchedAt ?? null,
              lastStatus: c.lastStatus ?? s?.lastStatus ?? null,
              lastCount: c.lastCount ?? s?.lastCount ?? null,
            };
          }),
      ],
    })),
  });
}
