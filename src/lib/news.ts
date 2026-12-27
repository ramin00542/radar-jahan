import Parser from "rss-parser";
import { db } from "@/lib/db";
import { FEEDS, type Feed } from "@/lib/feeds";
import { upsertArticles, upsertSourceStatus } from "@/lib/upsert";
import { getActiveTelegramChannels, refreshTelegramChannels } from "@/lib/telegram";
import { isLowValueNews } from "@/lib/news-quality";
import { readJsonLimited, readTextLimited } from "@/lib/fetch-limited";

type CustomItem = {
  "media:content"?: { $?: { url?: string } } | { $?: { url?: string } }[];
  "media:thumbnail"?: { $?: { url?: string } } | { $?: { url?: string } }[];
  enclosure?: { url?: string; type?: string };
  "content:encoded"?: string;
  content?: string;
  contentSnippet?: string;
  summary?: string;
  description?: string;
};

const parser = new Parser<Record<string, unknown>, CustomItem>({
  timeout: 15000,
  customFields: {
    item: [
      ["media:content", "media:content", { keepArray: true }],
      ["media:thumbnail", "media:thumbnail", { keepArray: true }],
      ["content:encoded", "content:encoded"],
    ],
  },
});

function stripHtml(html: string | undefined): string {
  if (!html) return "";
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function pickImage(item: CustomItem): string | null {
  const fromMedia = (m: CustomItem["media:content"]) => {
    if (!m) return null;
    const arr = Array.isArray(m) ? m : [m];
    for (const el of arr) {
      const url = el?.$?.url;
      if (url && /^https?:\/\//.test(url)) return url;
    }
    return null;
  };
  const media = fromMedia(item["media:content"]) ?? fromMedia(item["media:thumbnail"]);
  if (media) return media;
  if (item.enclosure?.url && (!item.enclosure.type || item.enclosure.type.startsWith("image"))) {
    return item.enclosure.url;
  }
  const html = item["content:encoded"] ?? item.content ?? item.description ?? "";
  const match = /<img[^>]+src=["']([^"']+)["']/i.exec(html);
  if (match && /^https?:\/\//.test(match[1])) return match[1];
  return null;
}

export interface FetchResult {
  feedId: string;
  status: "ok" | "error";
  count: number;
  error?: string;
}

async function fetchFeed(feed: Feed): Promise<FetchResult> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let xml: string;
    try {
      const res = await fetch(feed.url, {
        signal: controller.signal,
        redirect: "follow",
        cache: "no-store",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 WorldRadar/1.0",
          Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
          "Accept-Language": feed.language === "fa" ? "fa,en;q=0.8" : "en",
        },
      });
      if (!res.ok) throw new Error(`Status code ${res.status}`);
      xml = await readTextLimited(res, 5_000_000);
    } finally {
      clearTimeout(timer);
    }
    xml = xml.replace(/^\uFEFF/, "").trimStart();
    const parsed = await parser.parseString(xml);
    const now = Date.now();
    const rows = (parsed.items ?? [])
      .map((item) => {
        const url = (item.link ?? "").trim();
        const title = stripHtml(item.title ?? "").slice(0, 500);
        if (!url || !title || !/^https?:\/\//.test(url)) return null;
        let published = item.isoDate ? new Date(item.isoDate) : item.pubDate ? new Date(item.pubDate) : new Date();
        if (isNaN(published.getTime()) || published.getTime() > now + 6 * 3600_000) published = new Date();
        const rawDesc =
          item.contentSnippet ?? item.summary ?? item.description ?? item.content ?? item["content:encoded"] ?? "";
        const description = stripHtml(rawDesc).slice(0, 600) || null;
        // فیلتر محتوای کم‌ارزش (فال/طالع‌بینی/تبلیغ/کسب‌درآمد/کریپتوی تبلیغاتی) — هرگز ذخیره نمی‌شوند
        if (isLowValueNews(title, description)) return null;
        return {
          title,
          description,
          url,
          imageUrl: pickImage(item),
          source: feed.name,
          sourceId: feed.id,
          category: feed.category,
          language: feed.language,
          country: feed.country,
          publishedAt: published,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .slice(0, 60);

    // dedupe by url within batch
    const seen = new Set<string>();
    const unique = rows.filter((r) => (seen.has(r.url) ? false : (seen.add(r.url), true)));

    if (unique.length > 0) {
      await upsertArticles(unique);
    }

    await upsertSourceStatus(feed, "ok", unique.length);
    return { feedId: feed.id, status: "ok", count: unique.length };
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 200) : "unknown error";
    await upsertSourceStatus(feed, "error", 0, message);
    return { feedId: feed.id, status: "error", count: 0, error: message };
  }
}

async function runPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const i = index++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}

let refreshing: Promise<FetchResult[]> | null = null;

/**
 * GDELT DOC 2.0 — بخش ۱ مشخصات (اخبار): بدون کلید، رایگان.
 * عناوین تازهٔ جهانی به‌عنوان یک «فید مجازی» با sourceId=gdelt ذخیره می‌شود؛
 * در UI با برچسب منبع «GDELT Project» و نوع «پایگاه دادهٔ خبری جهانی» دیده می‌شود.
 */
async function fetchGdelt(): Promise<FetchResult> {
  const feedId = "gdelt";
  try {
    const url =
      "https://api.gdeltproject.org/api/v2/doc/doc?query=(protest%20OR%20election%20OR%20conflict%20OR%20economy%20OR%20technology)%20sourcelang:persian&mode=artlist&maxrecords=40&sort=datedesc&format=json";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`Status code ${res.status}`);
    const json = (await readJsonLimited(res, 2_000_000)) as { articles?: { url: string; title: string; seendate: string; socialimage?: string; language?: string; sourcecountry?: string; domain?: string }[] };
    const rows = (json.articles ?? [])
      .map((a) => {
        if (!a.url || !a.title) return null;
        // seendate مثل 20261012T090000Z
        const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(a.seendate ?? "");
        const published = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])) : new Date();
        const title = a.title.replace(/<[^>]+>/g, "").trim().slice(0, 500);
        if (!title) return null;
        if (isLowValueNews(title)) return null;
        return {
          title,
          description: null as string | null,
          url: a.url,
          imageUrl: a.socialimage && /^https?:\/\//.test(a.socialimage) ? a.socialimage : null,
          source: `GDELT (${a.domain ?? "پایگاه دادهٔ خبری جهانی"})`,
          sourceId: feedId,
          category: "world",
          language: (a.language ?? "fa").slice(0, 5),
          country: (a.sourcecountry ?? "international").slice(0, 20),
          publishedAt: published,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
    const seen = new Set<string>();
    const unique = rows.filter((r) => (seen.has(r.url) ? false : (seen.add(r.url), true)));
    if (unique.length > 0) await upsertArticles(unique);
    await upsertSourceStatus({ id: feedId, name: "GDELT Project", url: "https://www.gdeltproject.org/", category: "world", language: "fa" }, "ok", unique.length);
    return { feedId, status: "ok", count: unique.length };
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 200) : "unknown error";
    await upsertSourceStatus({ id: feedId, name: "GDELT Project", url: "https://www.gdeltproject.org/", category: "world", language: "fa" }, "error", 0, message).catch(() => undefined);
    return { feedId, status: "error", count: 0, error: message };
  }
}

/**
 * چرخهٔ کامل refresh:
 * ۱) همهٔ فیدهای RSS (به‌موازات، ۱۲ کارگر)
 * ۲) GDELT (فید مجازی — بخش ۱ مشخصات)
 * ۳) سپس کانال‌های عمومی تلگرام (ترتیبی، با ایزوله‌سازی خطا — هرگز کل چرخه را نمی‌شکند)
 *
 * @param category فقط یک دستهٔ خاص
 * @param lang فقط یک زبان خاص (مثل "fa") — کانال‌های تلگرام همگی فارسی‌اند و در lang=en رد می‌شوند
 */
export async function refreshAllFeeds(category?: string, lang?: string): Promise<FetchResult[]> {
  if (refreshing) return refreshing;
  const task = (async () => {
    let feeds = category ? FEEDS.filter((f) => f.category === category) : FEEDS;
    if (lang && lang !== "all") feeds = feeds.filter((f) => f.language === lang);
    const rss = await runPool(feeds, 12, fetchFeed);

    // GDELT — بخش ۱ مشخصات؛ فقط در چرخهٔ کامل (بدون فیلتر دسته/زبان)
    let gdelt: FetchResult[] = [];
    if (!category && !lang) gdelt = [await fetchGdelt()];

    // تلگرام بعد از فیدهای RSS — کانال‌ها از دیتابیس (پنل مدیر)؛ همه فارسی‌اند و در lang=en رد می‌شوند
    if (lang === "en") return rss;
    const tgChannels = await getActiveTelegramChannels(category, lang);
    if (tgChannels.length === 0) return [...rss, ...gdelt];
    try {
      const tg = await refreshTelegramChannels(tgChannels);
      return [...rss, ...gdelt, ...tg];
    } catch (err) {
      // دفاع دوم: خطای جمع‌آوری تلگرام هرگز نتیجهٔ فیدهای RSS را خراب نمی‌کند
      console.warn("[telegram] refresh cycle failed:", err instanceof Error ? err.message : err);
      return [...rss, ...gdelt];
    }
  })();
  refreshing = task.finally(() => {
    refreshing = null;
  });
  return task;
}

export async function getLastRefreshTime(): Promise<Date | null> {
  const agg = await db.newsSource.aggregate({ _max: { lastFetchedAt: true } });
  return agg._max.lastFetchedAt ?? null;
}

/** Refresh in background if data is older than `maxAgeMinutes`. */
export async function ensureFresh(maxAgeMinutes = 15): Promise<{ triggered: boolean; last: Date | null }> {
  const last = await getLastRefreshTime();
  const stale = !last || Date.now() - last.getTime() > maxAgeMinutes * 60_000;
  if (stale && !refreshing) {
    // fire and forget
    refreshAllFeeds().catch(() => undefined);
    return { triggered: true, last };
  }
  return { triggered: false, last };
}
