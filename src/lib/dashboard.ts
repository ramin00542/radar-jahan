import { CATEGORIES } from "@/lib/feeds";
import { ensureFresh } from "@/lib/news";
import { getStats, getTopByCategory } from "@/lib/stats";
import { addDays, getDayInfo, todayYmd, ymdToString, type DayInfo, type Ymd } from "@/lib/calendars";
import { getOccasionsForDay, getOccasionsForRange, getOnThisDay } from "@/lib/day";
import { dedupeArticles, isLowValueNews } from "@/lib/news-quality";
import { iranHolidays as iranHolidaysOf, iranHijri, IRAN_CAL_META } from "@/lib/iran-calendar";

export interface ArticleDTO {
  id: number;
  title: string;
  description: string | null;
  url: string;
  imageUrl: string | null;
  source: string;
  sourceId: string;
  category: string;
  language: string;
  publishedAt: string;
  fetchedAt: string;
}

export interface DashboardData {
  generatedAt: string;
  total: number;
  last24: number;
  categoriesCount: number;
  sourcesCount: number;
  fresh: { triggered: boolean; last: string | null };
  byCategory: { category: string; count: number }[];
  bySource: { source: string; count: number }[];
  trending: { word: string; count: number }[];
  top: ArticleDTO[];
  todayInfo: DayInfo;
  todayOccasions: {
    id: number;
    title: string;
    titleEn: string | null;
    description: string | null;
    type: string;
    region: string;
    emoji: string | null;
    calendar: string;
  }[];
  onThisDay: { year: number; text: string; url: string | null; machineTranslated: boolean }[];
  /** تعطیلات/قمری رسمی ایران از time.ir (خارج از بازه فایل = null → UI برچسب «تقریبی») */
  iranOfficial: { hijri: { y: number; m: number; d: number } | null; holidays: string[] } | null;
  iranCalMeta: { source: string; year: number; note: string } | null;
  upcoming: {
    iso: string;
    jalaliDay: number;
    jalaliMonth: string;
    weekdayFa: string;
    items: { title: string; emoji: string | null; type: string }[];
  }[];
}

export async function getDashboard(lang?: string, dateOverride?: Ymd | null): Promise<DashboardData> {
  const today = dateOverride ?? todayYmd();
  const upcomingDays = Array.from({ length: 14 }, (_, i) => addDays(today, i + 1));
  const [fresh, stats, topRaw, { info, occasions }, otd, upcomingMap] = await Promise.all([
    ensureFresh(15).catch(() => ({ triggered: false, last: null as Date | null })),
    getStats(lang),
    getTopByCategory(8, lang),
    getOccasionsForDay(today),
    getOnThisDay(today.m, today.d).catch(() => null),
    getOccasionsForRange(upcomingDays).catch(
      () => ({}) as Record<string, { title: string; emoji: string | null; type: string }[]>,
    ),
  ]);

  // حذف خبر تکراری بین منابع (بخش ۶) + فیلتر کم‌ارزش از به‌روزرسانی‌های قدیمی DB
  const topFiltered = topRaw.filter((a) => !isLowValueNews(a.title, a.description));
  const top = dedupeArticles(topFiltered).slice(0, 24);

  const upcoming = upcomingDays
    .map((g) => {
      const di = getDayInfo(g);
      return {
        iso: ymdToString(g),
        jalaliDay: di.jalali.day,
        jalaliMonth: di.jalali.monthName,
        weekdayFa: di.weekdayFa,
        items: upcomingMap[ymdToString(g)] ?? [],
      };
    })
    .filter((u) => u.items.length > 0)
    .slice(0, 10);

  const historyPicks = (otd?.selected?.length ? otd.selected : otd?.events ?? []).slice(0, 6);
  const isoToday = ymdToString(today);

  return {
    generatedAt: new Date().toISOString(),
    total: stats.total,
    last24: stats.last24,
    categoriesCount: CATEGORIES.length,
    sourcesCount: stats.sources,
    fresh: { triggered: fresh.triggered, last: fresh.last ? fresh.last.toISOString() : null },
    byCategory: stats.byCategory,
    bySource: stats.bySource,
    trending: stats.trending,
    top: top.map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      url: a.url,
      imageUrl: a.imageUrl,
      source: a.source,
      sourceId: a.sourceId,
      category: a.category,
      language: a.language,
      publishedAt: a.publishedAt.toISOString(),
      fetchedAt: a.fetchedAt.toISOString(),
    })),
    todayInfo: info,
    todayOccasions: occasions.map((o) => ({
      id: o.id,
      title: o.title,
      titleEn: o.titleEn,
      description: o.description,
      type: o.type,
      region: o.region,
      emoji: o.emoji,
      calendar: o.calendar,
    })),
    onThisDay: historyPicks.map((e) => ({
      year: e.year,
      text: e.text,
      url: e.pages[0]?.url ?? null,
      machineTranslated: otd?.meta?.machineTranslated ?? false,
    })),
    iranOfficial: {
      hijri: iranHijri(isoToday),
      holidays: iranHolidaysOf(isoToday),
    },
    iranCalMeta: { source: IRAN_CAL_META.source, year: IRAN_CAL_META.year, note: IRAN_CAL_META.note },
    upcoming,
  };
}
