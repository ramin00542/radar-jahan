import { db } from "@/lib/db";
import { normalizeFa, tokenizeForKeywords, isJunkToken } from "@/lib/news-quality";

export async function getStats(lang?: string) {
  // وقتی lang="fa" آمده باشد، همهٔ آمارها فقط مقالات فارسی را می‌شمارند
  const langWhere = lang && lang !== "all" ? { language: lang } : {};
  const since = new Date(Date.now() - 24 * 3600_000);
  const [byCategoryGroup, bySourceGroup, total, last24, recentTitles, sourcesCount] = await Promise.all([
    db.newsArticle.groupBy({ by: ["category"], _count: { _all: true }, where: langWhere }),
    db.newsArticle.groupBy({ by: ["source"], _count: { _all: true }, where: langWhere, orderBy: { _count: { source: "desc" } }, take: 15 }),
    db.newsArticle.count({ where: langWhere }),
    db.newsArticle.count({ where: { ...langWhere, publishedAt: { gte: since } } }),
    // ۶۰۰ عنوان اخیر برای استخراج کلیدواژه‌ها کافی است و CPU/حافظه کمتری مصرف می‌کند
    db.newsArticle.findMany({ where: { ...langWhere, publishedAt: { gte: since } }, select: { title: true, source: true }, take: 600, orderBy: { publishedAt: "desc" } }),
    db.newsSource.count({ where: lang && lang !== "all" ? { language: lang } : {} }),
  ]);

  const byCategory = byCategoryGroup.map((g) => ({ category: g.category, count: g._count._all }));
  const bySource = bySourceGroup.map((g) => ({ source: g.source, count: g._count._all }));

  // ---- کلیدواژه‌ها (بخش ۷ مشخصات) ----
  // نرمال‌سازی کامل (ی/ک عربی، اعراب، ZWNJ، ارقام) + استاپ‌ورد کامل + حذف تاریخ/ماه/نام منبع + bigram
  const freq = new Map<string, number>();
  const bigramFreq = new Map<string, number>();
  for (const { title, source } of recentTitles) {
    // نام منبع و واژه‌هایش هم کلیدواژه نمی‌شوند (مثل «iribnews» یا «ایرنا»)
    const sourceWords = new Set(
      normalizeFa(source ?? "").toLowerCase().split(/\s+/).filter((w) => w.length >= 3),
    );
    const tokens = tokenizeForKeywords(title).filter((w) => !sourceWords.has(w));
    const seenUni = new Set<string>();
    const seenBi = new Set<string>();
    const valid: string[] = [];
    for (const w0 of tokens) {
      const w = w0.replace(/^['’-]+|['’-]+$/g, "");
      if (isJunkToken(w)) {
        valid.push("");
        continue;
      }
      valid.push(w);
      if (seenUni.has(w)) continue;
      seenUni.add(w);
      freq.set(w, (freq.get(w) ?? 0) + 1);
    }
    // bigram: نام‌های چندکلمه‌ای یکی شوند («تنگه هرمز»، «غریب آبادی»)
    for (let i = 0; i < valid.length - 1; i++) {
      const a = valid[i];
      const b = valid[i + 1];
      if (!a || !b) continue;
      const bi = `${a} ${b}`;
      if (seenBi.has(bi)) continue;
      seenBi.add(bi);
      bigramFreq.set(bi, (bigramFreq.get(bi) ?? 0) + 1);
    }
  }
  // unigramهایی که همیشه در یک bigram پرمکرر می‌آیند، حذف می‌شوند (نام چندکلمه‌ای = یک کلیدواژه)
  const strongBigrams = [...bigramFreq.entries()].filter(([, c]) => c >= 3);
  for (const [bi, c] of strongBigrams) {
    const [a, b] = bi.split(" ");
    for (const part of [a, b]) {
      const fc = freq.get(part) ?? 0;
      if (fc - c < 3) freq.delete(part);
      else freq.set(part, fc - c);
    }
  }
  const trending = [
    ...strongBigrams.map(([word, count]) => ({ word, count })),
    ...[...freq.entries()].filter(([, c]) => c >= 3).map(([word, count]) => ({ word, count })),
  ]
    .sort((x, y) => y.count - x.count)
    .slice(0, 40);

  return { total, last24, byCategory, bySource, trending, sources: sourcesCount };
}

export type ArticleRow = {
  id: number;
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
  fetchedAt: Date;
};

export async function getTopByCategory(perCategory = 4, lang?: string): Promise<ArticleRow[]> {
  // یک کوئری واحد با window function به‌جای N+1 (یک findMany برای هر دسته)
  // ROW_NUMBER فقط در SQLite >= 3.25 موجود است (Node bundles جدیدترند).
  const langFilter = lang && lang !== "all" ? lang : null;
  const rows = await db.$queryRawUnsafe<
    {
      id: number; title: string; description: string | null; url: string; image_url: string | null;
      source: string; source_id: string; category: string; language: string; country: string | null;
      published_at: Date; fetched_at: Date;
    }[]
  >(
    `SELECT id, title, description, url, image_url, source, source_id, category, language, country, published_at, fetched_at
     FROM (
       SELECT *, ROW_NUMBER() OVER (PARTITION BY category ORDER BY published_at DESC) AS rn
       FROM news_articles
       WHERE (? IS NULL OR language = ?)
     )
     WHERE rn <= ?
     ORDER BY category ASC, published_at DESC`,
    langFilter,
    langFilter,
    perCategory,
  );
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    url: r.url,
    imageUrl: r.image_url,
    source: r.source,
    sourceId: r.source_id,
    category: r.category,
    language: r.language,
    country: r.country,
    publishedAt: new Date(r.published_at),
    fetchedAt: new Date(r.fetched_at),
  }));
}
