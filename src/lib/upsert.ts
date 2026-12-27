import { db } from "@/lib/db";

/**
 * توابع مشترک ذخیره‌سازی مقاله و وضعیت منبع —
 * هم برای فیدهای RSS (news.ts) و هم برای کانال‌های تلگرام (telegram.ts) استفاده می‌شوند.
 */

export interface UpsertArticleRow {
  title: string;
  description: string | null;
  url: string;
  imageUrl: string | null;
  source: string;
  sourceId: string;
  category: string;
  language: string;
  country?: string | null;
  publishedAt: Date;
}

export async function upsertArticles(rows: UpsertArticleRow[]) {
  const chunkSize = 12;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    // allSettled: شکست یک آیتم کل chunk را نمی‌اندازد (LOGIC-B09-001) — ناموفق‌ها لاگ می‌شوند
    const results = await Promise.allSettled(
      chunk.map((r) =>
        db.newsArticle.upsert({
          where: { url: r.url },
          create: r,
          // keep existing description/image when the new value is null (coalesce semantics)
          update: {
            title: r.title,
            ...(r.description ? { description: r.description } : {}),
            ...(r.imageUrl ? { imageUrl: r.imageUrl } : {}),
            // backfill country on re-fetch (existing rows were created before this field)
            ...(r.country ? { country: r.country } : {}),
          },
        }),
      ),
    );
    for (const r of results) {
      if (r.status === "rejected") {
        console.error("[upsert] مقاله ذخیره نشد:", String(r.reason).slice(0, 300));
      }
    }
  }
}

export async function upsertSourceStatus(
  feed: { id: string; name: string; url: string; category: string; language: string },
  status: "ok" | "error",
  count: number,
  message?: string,
) {
  const base = {
    name: feed.name,
    url: feed.url,
    category: feed.category,
    language: feed.language,
    lastFetchedAt: new Date(),
  };
  const data =
    status === "ok"
      ? { ...base, lastStatus: "ok", lastCount: count }
      : { ...base, lastStatus: `error: ${(message ?? "unknown").slice(0, 180)}`, lastCount: 0 };
  try {
    await db.newsSource.upsert({
      where: { id: feed.id },
      create: { id: feed.id, enabled: true, ...data },
      update: data,
    });
  } catch {
    // ignore status-write failures
  }
}
