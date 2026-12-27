import { db } from "@/lib/db";
import { ensureFresh } from "@/lib/news";
import { dedupeArticles, isLowValueNews } from "@/lib/news-quality";
import type { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const category = sp.get("category");
  const q = sp.get("q")?.trim().slice(0, 120);
  const lang = sp.get("lang");
  const country = sp.get("country");
  const source = sp.get("source");
  /** نوع منبع: همه | telegram (فقط کانال‌های تلگرام، sourceId با tg-) | web (فقط فیدهای سایت) */
  const srcType = sp.get("srcType");
  // تبدیل امن عدد — ورودی نامعتبر به جای NaN به پیش‌فرض برمی‌گردد
  const toInt = (v: string | null, def: number, min: number, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : def;
  };
  const page = toInt(sp.get("page"), 1, 1, 10_000);
  const limit = toInt(sp.get("limit"), 30, 1, 100);

  const fresh = await ensureFresh(15).catch(() => ({ triggered: false, last: null }));

  const where: Prisma.NewsArticleWhereInput = {};
  if (category && category !== "all") where.category = category;
  if (lang && lang !== "all") where.language = lang;
  if (country && country !== "all") where.country = country;
  if (source) where.sourceId = source;
  if (srcType === "telegram") where.sourceId = { startsWith: "tg-" };
  else if (srcType === "web") where.NOT = { sourceId: { startsWith: "tg-" } };
  if (q) {
    // LIKE-based search is case-insensitive for ASCII on SQLite
    where.OR = [{ title: { contains: q } }, { description: { contains: q } }];
  }

  // چند برابر واکشی می‌کنیم تا پس از حذف تکراری‌های بین‌منبعی، صفحه پر بماند
  const fetchLimit = Math.min(100, limit * 3);
  const raw = await db.newsArticle.findMany({
    where,
    orderBy: { publishedAt: "desc" },
    take: fetchLimit,
    skip: (page - 1) * limit,
  });
  // بخش ۶: فیلتر کم‌ارزش + حذف خبر تکراری بین منابع (شباهت تیتر + بازهٔ زمانی)
  const items = dedupeArticles(raw.filter((a) => !isLowValueNews(a.title, a.description))).slice(0, limit);

  return Response.json({
    items,
    total: await db.newsArticle.count({ where }),
    page,
    limit,
    lastRefresh: fresh.last,
    refreshing: fresh.triggered,
  });
}
