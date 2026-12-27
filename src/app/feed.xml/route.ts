import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** خروجی RSS تازه‌ترین خبرها — برای فیدخوان‌ها و ابزارهای بیرونی. */
export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const items = await db.newsArticle.findMany({
    orderBy: { publishedAt: "desc" },
    take: 50,
    select: { title: true, description: true, url: true, source: true, category: true, publishedAt: true },
  });
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>رادار جهان — تازه‌ترین خبرها</title>
<link>${origin}/</link>
<description>رادار خبری زنده از سراسر جهان</description>
<language>fa</language>
${items.map((a) => `<item><title>${esc(a.title)}</title><link>${esc(a.url)}</link><guid isPermaLink="true">${esc(a.url)}</guid><description>${esc(a.description ?? "")}</description><category>${esc(a.category)}</category><source>${esc(a.source)}</source><pubDate>${a.publishedAt.toUTCString()}</pubDate></item>`).join("\n")}
</channel></rss>`;
  return new Response(body, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
