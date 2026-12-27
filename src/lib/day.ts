import { db } from "@/lib/db";
import { fnv1aHex } from "@/lib/hash";
import { allOccasionRows, SEED_SOURCE_URLS } from "@/lib/occasions";
import { getDayInfo, hebrewMonthNumber, icuParts, toUTCDate, type Ymd, ymdToString, fromCalendar } from "@/lib/calendars";
import type { CalendarEvent, Prisma } from "@prisma/client";
import { translateBatchToPersian } from "@/lib/translate";
import { iranOccasionRows, iranHolidays as iranHolidaysOf, iranHijri } from "@/lib/iran-calendar";
import { normalizeFa } from "@/lib/news-quality";
import { defaultSource, deriveCategories } from "@/lib/occasion-categories";
import { readJsonLimited } from "@/lib/fetch-limited";

/**
 * Seed مناسبت‌ها نسخه‌بندی‌شده است: هرگاه محتوای occasions.ts تغییر کند
 * (هش رکوردها)، جدول از نو پر می‌شود تا داده‌ها با کد هم‌گام بمانند.
 */
let seedPromise: Promise<void> | null = null;

function occasionSeedVersion(): string {
  return fnv1aHex(JSON.stringify(allOccasionRows())).slice(0, 12);
}

/** اعتبار از روی متن explicit sourceRef — رسمی > معتبر > مشارکتی (بخش ۱۰) */
function reliabilityOfRef(ref: string): string {
  if (/time\.ir|سازمان ملل|یونسکو|بهداشت جهانی|رسمی/.test(ref)) return "official";
  if (/Nager|Aladhan|Hebcal|معتبر/.test(ref)) return "credible";
  return "community";
}

/** URL منبع برای ردیف‌هایی که فقط متن منبع دارند (قاعدهٔ «لینک منبع در UI») */
function sourceUrlOfRef(ref: string): string | null {
  // منبع‌های دقیق seed گیم (Occasions) — نگاشت متن → URL زندهٔ تأییدشده
  const seedMap = SEED_SOURCE_URLS as Record<string, string>;
  if (seedMap[ref]) return seedMap[ref];
  if (/time\.ir/.test(ref)) return "https://time.ir";
  if (/سازمان ملل|un\.org/.test(ref)) return "https://www.un.org/en/observances";
  if (/یونسکو|unesco/.test(ref)) return "https://www.unesco.org/en/international-days";
  if (/Nager/.test(ref)) return "https://date.nager.at";
  if (/ویکی|wikipedia|Wikidata|ویکی‌داده/i.test(ref)) return "https://www.wikipedia.org";
  return null;
}

async function seedOccasions() {
  const version = occasionSeedVersion();
  const meta = await db.meta.findUnique({ where: { key: "occasions_seed_version" } });
  if (meta?.value === version) return;
  const rows = allOccasionRows().map((r) => {
    const explicit = Boolean(r.sourceRef);
    const fallback = explicit ? null : defaultSource(r);
    return {
      ...r,
      // بخش ۱۰ — مدل داده: دسته‌ها/منبع/اعتبار/تعطیلی/قاعدهٔ تاریخ
      categories: JSON.stringify(deriveCategories(r)),
      sourceRef: r.sourceRef ?? fallback?.ref ?? null,
      sourceUrl: fallback?.url ?? sourceUrlOfRef(r.sourceRef ?? ""),
      reliability: fallback?.reliability ?? (r.sourceRef ? reliabilityOfRef(r.sourceRef) : null),
      isHoliday: r.type === "holiday",
      rule: r.year ? `computed:${r.year}` : `fixed:${r.calendar}`,
    };
  });
  await db.$transaction(async (tx) => {
    // فقط ردیف‌های seed حذف می‌شوند؛ ردیف‌های کرال‌شدهٔ روزانه (origin != seed) حفظ می‌شوند
    await tx.calendarEvent.deleteMany({ where: { origin: "seed" } });
    for (let i = 0; i < rows.length; i += 150) {
      await tx.calendarEvent.createMany({ data: rows.slice(i, i + 150) });
    }
    await tx.meta.upsert({
      where: { key: "occasions_seed_version" },
      create: { key: "occasions_seed_version", value: version },
      update: { value: version },
    });
  });
  console.log(`[occasions] reseeded ${rows.length} seed rows (version ${version}) — crawled rows preserved`);
}

export function ensureOccasionsSeeded(): Promise<void> {
  seedPromise ??= seedOccasions().catch((err) => {
    seedPromise = null;
    throw err;
  });
  return seedPromise;
}

export interface OnThisDayItem {
  year: number;
  text: string;
  /** متن اصلی (انگلیسی) وقتی ترجمهٔ ماشینی نمایش داده می‌شود */
  originalText?: string;
  pages: { title: string; extract?: string; thumbnail?: string; url?: string }[];
}
export interface OnThisDayData {
  events: OnThisDayItem[];
  births: OnThisDayItem[];
  deaths: OnThisDayItem[];
  holidays: { text: string; originalText?: string; pages: OnThisDayItem["pages"] }[];
  selected: OnThisDayItem[];
  /** متادیتا برای برچسب منبع در UI (بخش ۵ و ۸ مشخصات) */
  meta: {
    /** زبان دادهٔ خام ویکی‌پدیا */
    lang: "fa" | "en";
    /** true = متن‌ها ترجمهٔ ماشینیِ کش‌شدهٔ انگلیسی‌اند */
    machineTranslated: boolean;
    sourceLabel: string;
  };
}

type WikiPage = {
  title?: string;
  normalizedtitle?: string;
  extract?: string;
  thumbnail?: { source?: string };
  content_urls?: { desktop?: { page?: string } };
};
type WikiItem = { year?: number; text?: string; pages?: WikiPage[] };
type WikiResponse = {
  events?: WikiItem[];
  births?: WikiItem[];
  deaths?: WikiItem[];
  holidays?: WikiItem[];
  selected?: WikiItem[];
};

/** حذف پرانتزهای تصویری مثل «(pictured)» و «(aftermath pictured)» — بخش ۵ مشخصات */
export function removePictureNotes(text: string): string {
  return text
    .replace(/\s*\((?:aftermath\s+)?(?:also\s+)?(?:pictured|shown|depicted|photographed)[^)]*\)/gi, "")
    .replace(/\s*\([^)]*(?:pictured|shown|depicted|photographed)[^)]*\)/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** برش متن فقط سر مرز جمله/کلمه — «…» هرگز وسط جمله نمی‌آید (بخش ۵ مشخصات) */
export function trimAtSentence(text: string, maxLen = 260): string {
  const clean = removePictureNotes(text);
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  // آخرین پایان جمله (نقطه / علامت سؤال / تعجب) با فاصله یا انتها
  const sentenceEnd = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  if (sentenceEnd > maxLen * 0.5) return cut.slice(0, sentenceEnd + 1).trim();
  // وگرنه آخر مرز کلمه، بدون «…» وسط جمله
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > maxLen * 0.5 ? cut.slice(0, lastSpace) : cut).trim();
}

function mapItems(items: WikiItem[] | undefined, limit: number): OnThisDayItem[] {
  return (items ?? []).slice(0, limit).map((it) => ({
    year: it.year ?? 0,
    text: trimAtSentence(it.text ?? ""),
    pages: (it.pages ?? []).slice(0, 3).map((p) => ({
      title: p.normalizedtitle ?? p.title ?? "",
      extract: p.extract?.slice(0, 300),
      thumbnail: p.thumbnail?.source,
      url: p.content_urls?.desktop?.page,
    })),
  }));
}

interface CacheRow {
  data: string;
  fetchedAt: Date;
}

async function readCache(month: number, day: number, lang: string): Promise<CacheRow | null> {
  return db.onThisDayCache.findUnique({
    where: { month_day_lang: { month, day, lang } },
  });
}

async function writeCache(month: number, day: number, lang: string, data: unknown) {
  await db.onThisDayCache.upsert({
    where: { month_day_lang: { month, day, lang } },
    create: { month, day, lang, data: JSON.stringify(data), fetchedAt: new Date() },
    update: { data: JSON.stringify(data), fetchedAt: new Date() },
  });
}

function normalizeWikiJson(json: WikiResponse): OnThisDayData {
  return {
    events: mapItems(json.events, 60),
    births: mapItems(json.births, 30),
    deaths: mapItems(json.deaths, 30),
    holidays: (json.holidays ?? [])
      .slice(0, 30)
      .map((h) => ({ text: trimAtSentence(h.text ?? ""), pages: mapItems([h], 1)[0]?.pages ?? [] })),
    selected: mapItems(json.selected, 20),
    meta: { lang: "fa", machineTranslated: false, sourceLabel: "ویکی‌پدیا (CC BY-SA)" },
  };
}

/** آیا پاسخ feed واقعاً داده دارد؟ (ویکی‌پدیای فارسی روی onthisday پشتیبانی نمی‌شود
 *  و برمی‌گرداند: {"selected":{} , ...} — آبجکت خالی به‌جای آرایه) */
function hasWikiData(json: WikiResponse | null | undefined): boolean {
  if (!json) return false;
  const arr = (v: unknown) => Array.isArray(v) && v.length > 0;
  return arr(json.events) || arr(json.selected) || arr(json.births) || arr(json.deaths);
}

async function fetchWikiFeed(lang: string, mm: string, dd: string): Promise<WikiResponse | null> {
  const urls = [
    `https://api.wikimedia.org/feed/v1/wikipedia/${lang}/onthisday/all/${mm}/${dd}`,
    `https://${lang}.wikipedia.org/api/rest_v1/feed/onthisday/all/${mm}/${dd}`,
  ];
  for (const url of urls) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(url, {
        headers: {
          "User-Agent": "WorldRadar/1.0 (https://github.com/worldradar; worldradar@example.org) news-calendar aggregator",
          Accept: "application/json",
        },
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(t);
      if (!res.ok) continue;
      const json = (await readJsonLimited(res, 3_000_000)) as WikiResponse;
      if (hasWikiData(json)) return json;
    } catch {
      continue;
    }
  }
  return null;
}

/** ترجمهٔ ماشینی کش‌شدهٔ آیتم‌ها — متن اصلی در originalText حفظ می‌شود */
async function translateItems(data: OnThisDayData): Promise<OnThisDayData> {
  const texts: string[] = [];
  for (const e of [...data.selected.slice(0, 15), ...data.events.slice(0, 40), ...data.births.slice(0, 20), ...data.deaths.slice(0, 20)]) {
    if (e.text) texts.push(e.text);
  }
  for (const h of data.holidays.slice(0, 15)) if (h.text) texts.push(h.text);
  let map: Record<string, string> = {};
  try {
    map = await translateBatchToPersian(texts);
  } catch {
    // ترجمه ناموفق — متن انگلیسی با برچسب «متن اصلی» می‌ماند
    return { ...data, meta: { lang: "en", machineTranslated: false, sourceLabel: "ویکی‌پدیا انگلیسی (CC BY-SA) — متن اصلی" } };
  }
  const apply = (items: OnThisDayItem[]): OnThisDayItem[] =>
    items.map((e) => {
      const fa = map[e.text];
      if (!fa) return e;
      // LLM گاهی «(pictured)» را به «(تصویرشده)» ترجمه می‌کند — در خروجی فارسی هم پاک شود
      return { ...e, text: fa.replace(/\s*\((?:تصویرشده|تصویر|عکس)[^)]*\)/g, "").replace(/\s{2,}/g, " ").trim(), originalText: e.text };
    });
  return {
    events: apply(data.events),
    births: apply(data.births),
    deaths: apply(data.deaths),
    holidays: data.holidays.map((h) => (map[h.text] ? { ...h, text: map[h.text], originalText: h.text } : h)),
    selected: apply(data.selected),
    meta: { lang: "en", machineTranslated: true, sourceLabel: "ویکی‌پدیا انگلیسی (CC BY-SA) · ترجمه ماشینی" },
  };
}

/** پاک‌سازی خروجی فارسی‌شده هنگام خواندن از کش هم (نویسه‌های RTL + «(تصویرشده)» که LLM برمی‌گرداند) */
function cleanupTranslatedData(data: OnThisDayData): OnThisDayData {
  const fix = (s: string) =>
    s
      .replace(/[\u200e\u200f\u2800]/g, " ")
      .replace(/\s*\((?:تصویرشده|تصویر|عکس)[^)]*\)/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  return {
    events: data.events.map((e) => ({ ...e, text: fix(e.text) })),
    births: data.births.map((e) => ({ ...e, text: fix(e.text) })),
    deaths: data.deaths.map((e) => ({ ...e, text: fix(e.text) })),
    holidays: data.holidays.map((h) => ({ ...h, text: fix(h.text) })),
    selected: data.selected.map((e) => ({ ...e, text: fix(e.text) })),
    meta: data.meta ?? { lang: "fa", machineTranslated: false, sourceLabel: "ویکی‌پدیا (CC BY-SA)" },
  };
}

/**
 * «در چنین روزی» — اول فارسی، اگر پشتیبانی نشد یا خالی بود انگلیسی با ترجمهٔ ماشینی کش‌شده.
 * کش ۷روزه در DB (جدول on_this_day_cache؛ lang = fa | en).
 */
export async function getOnThisDay(month: number, day: number, lang = "fa"): Promise<OnThisDayData | null> {
  const cached = await readCache(month, day, lang);
  if (cached && Date.now() - new Date(cached.fetchedAt).getTime() < 7 * 86400_000) {
    try {
      return cleanupTranslatedData(JSON.parse(cached.data) as OnThisDayData);
    } catch {
      // fall through to refetch
    }
  }
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");

  // ۱) ویکی‌پدیای فارسی (تست زنده: API روی fa آرایهٔ خالی/آبجکت خالی می‌دهد)
  const faJson = await fetchWikiFeed("fa", mm, dd);
  if (faJson) {
    const data = normalizeWikiJson(faJson);
    const fixed = { ...data, meta: { lang: "fa" as const, machineTranslated: false, sourceLabel: "ویکی‌پدیا (CC BY-SA)" } };
    await writeCache(month, day, "fa", fixed);
    return fixed;
  }

  // ۲) کش انگلیسی (حتی اگر ترجمه نشده)
  const cachedEn = await readCache(month, day, "en");
  let enData: OnThisDayData | null = null;
  if (cachedEn && Date.now() - new Date(cachedEn.fetchedAt).getTime() < 7 * 86400_000) {
    try {
      enData = cleanupTranslatedData(JSON.parse(cachedEn.data) as OnThisDayData);
    } catch {
      enData = null;
    }
  }
  if (!enData) {
    const enJson = await fetchWikiFeed("en", mm, dd);
    if (enJson) {
      enData = normalizeWikiJson(enJson);
      enData.meta = { lang: "en", machineTranslated: false, sourceLabel: "ویکی‌پدیا انگلیسی (CC BY-SA)" };
      await writeCache(month, day, "en", enData);
    }
  }
  if (!enData) return cached ? safeParseCache(cached) : null;

  // ۳) ترجمهٔ ماشینی با برچسب
  const translated = await translateItems(enData);
  await writeCache(month, day, "fa", translated); // نسخهٔ فارسی‌شده کش می‌شود
  return translated;
}

function safeParseCache(row: CacheRow): OnThisDayData | null {
  try {
    return JSON.parse(row.data) as OnThisDayData;
  } catch {
    return null;
  }
}

// ---------- مناسبت‌های مذهبی زنده — Aladhan (اسلامی) و Hebcal (یهودی) — بخش ۱ مشخصات ----------
export interface ReligiousItem {
  iso: string;
  title: string;
  titleEn: string | null;
  holiday: boolean;
  source: string;
}

const HEBCAL_HOLIDAYS_FA: Record<string, string> = {
  "Rosh Hashana": "روش هشانا (سال نو یهودی)",
  "Yom Kippur": "یوم کیپور (روز کفاره)",
  "Sukkot": "سوکوت (جشن کلبه‌ها)",
  "Shmini Atzeret": "شیمینی عتصرت",
  "Simchat Torah": "سیمحات تورا",
  "Chanukah": "هانوکا",
  "Tu BiShvat": "تو بی‌شوات (سال نو درختان)",
  "Purim": "پوریم",
  "Pesach": "پساخ (عید فصح)",
  "Shavuot": "شاووعوت",
  "Tisha B'Av": "تیشع به‌آب",
};

const ALADHAN_FA: Record<string, string> = {
  Ashura: "عاشورای حسینی",
  "Eid al-Fitr": "عید سعید فطر",
  "Eid al-Adha": "عید سعید قربان",
  "Eid Al Adha": "عید سعید قربان",
  "Islamic New Year": "آغاز سال نو هجری",
  "Mawlid al-Nabi": "میلاد پیامبر اکرم (ص)",
  "Mawlid an-Nabi": "میلاد پیامبر اکرم (ص)",
  "Isra & Miraj": "معراج پیامبر اکرم (ص)",
  "Laylat al-Qadr": "شب قدر",
  "Arafah": "روز عرفه",
  Arafa: "روز عرفه",
  "Ghadir Khumm": "عید غدیر خم",
  "Ramadan": "آغاز ماه رمضان",
  "First Day of Ramadan": "آغاز ماه رمضان",
};

async function readYearCache(key: string, year: number): Promise<ReligiousItem[] | null> {
  try {
    const row = await db.onThisDayCache.findUnique({ where: { month_day_lang: { month: -1, day: year, lang: key } } });
    if (row && Date.now() - new Date(row.fetchedAt).getTime() < 180 * 86400_000) return JSON.parse(row.data) as ReligiousItem[];
  } catch {
    // cache miss
  }
  return null;
}

async function writeYearCache(key: string, year: number, items: ReligiousItem[]): Promise<void> {
  try {
    await db.onThisDayCache.upsert({
      where: { month_day_lang: { month: -1, day: year, lang: key } },
      create: { month: -1, day: year, lang: key, data: JSON.stringify(items), fetchedAt: new Date() },
      update: { data: JSON.stringify(items), fetchedAt: new Date() },
    });
  } catch {
    // ignore
  }
}

async function fetchAladhan(year: number): Promise<ReligiousItem[]> {
  const out: ReligiousItem[] = [];
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 12000);
    const res = await fetch("https://api.aladhan.com/v1/specialDays", { signal: controller.signal, cache: "no-store" });
    clearTimeout(t);
    if (!res.ok) return out;
    const json = (await readJsonLimited(res, 3_000_000)) as { data?: { month: number; day: number; name: string }[] };
    const main = (json.data ?? []).filter(
      (d) => /Eid|Ashura|Arba|Arabaeen|Mawlid|Araf|Ramadan|Ghadir|Isra|Miraj|Laylat|New Year|Hijri/i.test(d.name) && !/Urs|Birth of|Death of/i.test(d.name),
    );
    // نگاشت (ماه، روز قمری) → تاریخ‌های میلادی در این سال میلادی (دو سال قمری از یک سال میلادی عبور می‌کند)
    const hyMid = icuParts(toUTCDate({ y: year, m: 7, d: 1 }), "islamic-umalqura", "ar").year;
    for (const hy of [hyMid - 1, hyMid, hyMid + 1]) {
      for (const d of main) {
        const g = fromCalendarUmalqura(hy, d.month, d.day);
        if (!g || g.y !== year) continue;
        const iso = ymdToString(g);
        const fa = ALADHAN_FA[d.name.trim()] ?? null;
        out.push({ iso, title: fa ?? d.name, titleEn: fa ? d.name : null, holiday: /Eid|Ashura/i.test(d.name), source: "Aladhan" });
      }
    }
  } catch {
    // شبکه/پارس — بدون خرابکردن خروجی
  }
  return out;
}

function fromCalendarUmalqura(hy: number, hm: number, hd: number): Ymd | null {
  return fromCalendar("islamic-umalqura", hy, hm, hd);
}

async function fetchHebcal(year: number): Promise<ReligiousItem[]> {
  const out: ReligiousItem[] = [];
  try {
    const url = `https://www.hebcal.com/hebcal?v=1&cfg=json&year=${year}&maj=on&min=on`;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    clearTimeout(t);
    if (!res.ok) return out;
    const json = (await readJsonLimited(res, 3_000_000)) as { items?: { date?: string; title?: string; category?: string }[] };
    for (const it of json.items ?? []) {
      if (!it.date || !it.title) continue;
      if (it.category && !/holiday|major/i.test(it.category)) continue;
      const iso = it.date.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number(iso.slice(0, 4)) !== year) continue;
      const fa = HEBCAL_HOLIDAYS_FA[it.title];
      out.push({ iso, title: fa ?? it.title, titleEn: fa ? it.title : null, holiday: true, source: "Hebcal" });
    }
  } catch {
    // ignore
  }
  return out;
}

/** مناسبت‌های مذهبی زندهٔ یک سال میلادی — با کش سالانه در DB */
export async function getReligiousOccasions(year: number): Promise<ReligiousItem[]> {
  const cachedA = await readYearCache("aladhan", year);
  const cachedH = await readYearCache("hebcal", year);
  if (cachedA && cachedH) return [...cachedA, ...cachedH];
  const [a, h] = await Promise.all([cachedA ?? fetchAladhan(year), cachedH ?? fetchHebcal(year)]);
  if (!cachedA && a.length) await writeYearCache("aladhan", year, a);
  if (!cachedH && h.length) await writeYearCache("hebcal", year, h);
  return [...a, ...h];
}

// ---------- Public holidays worldwide (Nager.Date) ----------
export interface PublicHoliday {
  date: string;
  localName: string;
  name: string;
  countryCode: string;
  global: boolean;
}
const HOLIDAY_COUNTRIES = [
  "US", "GB", "DE", "FR", "IT", "ES", "RU", "TR", "JP", "KR", "CN", "IN",
  "BR", "CA", "AU", "MX", "ZA", "EG", "NL", "SE", "AR", "AE",
];

export async function getPublicHolidaysForYear(year: number): Promise<PublicHoliday[]> {
  const cached = await readCache(0, year, "nager");
  if (cached && Date.now() - new Date(cached.fetchedAt).getTime() < 30 * 86400_000) {
    try {
      return JSON.parse(cached.data) as PublicHoliday[];
    } catch {
      // refetch below
    }
  }

  const results = await Promise.allSettled(
    HOLIDAY_COUNTRIES.map(async (cc) => {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/${cc}`, {
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(t);
      if (!res.ok) return [] as PublicHoliday[];
      const json = (await readJsonLimited(res, 3_000_000)) as PublicHoliday[];
      return json.map((h) => ({ date: h.date, localName: h.localName, name: h.name, countryCode: cc, global: h.global }));
    }),
  );
  const all = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  if (all.length > 0) {
    await writeCache(0, year, "nager", all);
  }
  if (all.length > 0) return all;
  if (cached) {
    try {
      return JSON.parse(cached.data) as PublicHoliday[];
    } catch {
      return [];
    }
  }
  return [];
}

export const COUNTRY_FLAGS: Record<string, string> = {
  US: "🇺🇸", GB: "🇬🇧", DE: "🇩🇪", FR: "🇫🇷", IT: "🇮🇹", ES: "🇪🇸", RU: "🇷🇺", TR: "🇹🇷",
  JP: "🇯🇵", KR: "🇰🇷", CN: "🇨🇳", IN: "🇮🇳", BR: "🇧🇷", CA: "🇨🇦", AU: "🇦🇺", MX: "🇲🇽",
  ZA: "🇿🇦", EG: "🇪🇬", NL: "🇳🇱", SE: "🇸🇪", AR: "🇦🇷", AE: "🇦🇪",
};

// ---------- Aggregate day data ----------
/** ادغام ردیف‌های سینتتیک (ایران/مذهبی زنده) با ردیف‌های DB — بدون تکرار عنوان */
function mergeSyntheticRows<DBRow extends { title: string }>(rows: DBRow[], iso: string, idBase: number) {
  const seen = new Set(rows.map((r) => normalizeFa(r.title).toLowerCase().replace(/\s+/g, " ")));
  const extra = [
    ...iranOccasionRows(iso, idBase),
  ];
  const out: (DBRow | (typeof extra)[number])[] = [...rows];
  for (const e of extra) {
    const key = normalizeFa(e.title).toLowerCase().replace(/\s+/g, " ");
    if (!seen.has(key)) {
      seen.add(key);
      out.push(e);
    }
  }
  return out;
}

export async function getOccasionsForDay(g: Ymd) {
  await ensureOccasionsSeeded();
  const info = getDayInfo(g);
  const conds = [
    { calendar: "gregorian", month: g.m, day: g.d },
    { calendar: "jalali", month: info.jalali.month, day: info.jalali.day },
    { calendar: "hijri", month: info.hijri.month, day: info.hijri.day },
    { calendar: "hebrew", month: info.hebrew.monthNumberStd, day: info.hebrew.day },
    { calendar: "chinese", month: info.chinese.month, day: info.chinese.day },
  ];
  // ردیف‌های بدون سال همیشه؛ ردیف‌های دارای سال فقط در همان سال میلادی
  const yearFilter: Prisma.CalendarEventWhereInput = { OR: [{ year: { equals: null } }, { year: g.y }] };
  const rows = await db.calendarEvent.findMany({
    where: { AND: [{ OR: conds }, yearFilter] },
    orderBy: [{ calendar: "asc" }, { month: "asc" }, { day: "asc" }],
  });
  const iso = ymdToString(g);
  const merged = mergeSyntheticRows(rows, iso, -1000);
  // مناسبت‌های مذهبی زنده (Aladhan/Hebcal) — کش سالانه؛ خطا هرگز کل روز را نمی‌شکند
  try {
    const religious = (await getReligiousOccasions(g.y)).filter((r) => r.iso === iso);
    for (const r of religious) {
      const key = normalizeFa(r.title).toLowerCase();
      if (merged.some((m) => normalizeFa(m.title).toLowerCase() === key)) continue;
      merged.push({
        id: -5000 - (r.title.length + iso.length),
        title: r.title,
        titleEn: r.titleEn,
        description: null,
        type: "religious",
        region: r.source === "Hebcal" ? "یهودی (Hebcal)" : "اسلامی (Aladhan)",
        emoji: r.source === "Hebcal" ? "✡️" : "🕌",
        calendar: r.source === "Hebcal" ? "hebrew" : "hijri",
        sourceRef: r.source,
        origin: "seed",
        isoDate: iso,
      });
    }
  } catch {
    // بدون مذهبی زنده — بقیهٔ داده سالم می‌ماند
  }
  return { info, occasions: merged };
}

export async function getNewsForDay(g: Ymd, limit = 40) {
  const start = toUTCDate(g);
  start.setUTCHours(0, 0, 0, 0);
  // Use Tehran offset window (-3:30) so "today" matches the Persian UI
  const startTehran = new Date(start.getTime() - 3.5 * 3600_000);
  const endTehran = new Date(startTehran.getTime() + 86400_000);
  return db.newsArticle.findMany({
    where: { publishedAt: { gte: startTehran, lt: endTehran } },
    orderBy: { publishedAt: "desc" },
    take: limit,
  });
}

export async function getFullDay(g: Ymd) {
  const iso = ymdToString(g);
  const [{ info, occasions }, onThisDay, holidays, news, iranOfficial] = await Promise.all([
    getOccasionsForDay(g),
    getOnThisDay(g.m, g.d).catch(() => null),
    getPublicHolidaysForYear(g.y).catch(() => [] as PublicHoliday[]),
    getNewsForDay(g).catch(() => []),
    Promise.resolve({
      hijri: iranHijri(iso),
      holidays: iranHolidaysOf(iso),
    }),
  ]);
  // تعطیلات رسمی ایران هم در فهرست تعطیلات کشورها می‌آید (منبع: time.ir)
  const iranHolidayList = iranHolidaysOf(iso).map((t) => ({
    date: iso,
    localName: t,
    name: t,
    countryCode: "IR",
    global: true,
    flag: "🇮🇷",
    source: "time.ir — تقویم رسمی ایران",
  }));
  return {
    info,
    occasions,
    onThisDay,
    publicHolidays: [
      ...iranHolidayList,
      ...holidays
        .filter((h) => h.date === iso)
        .map((h) => ({ ...h, flag: COUNTRY_FLAGS[h.countryCode] ?? "🏳️", source: "Nager.Date" })),
    ],
    news,
    iran: iranOfficial,
  };
}

/** Occasions for a whole month grid: returns map iso -> short list.
 * فقط تقویم‌های لازم را محاسبه می‌کند (نه هر ۴۵ تقویم برای هر روز) و
 * به‌جای خواندن کل جدول، با شرط (calendar, month, day) کوئری می‌زند.
 */
export async function getOccasionsForRange(isoDates: Ymd[]) {
  await ensureOccasionsSeeded();
  interface Group {
    iso: string;
    where: Prisma.CalendarEventWhereInput;
  }
  const groups: Group[] = [];
  for (const g of isoDates) {
    const d = toUTCDate(g);
    const jalali = icuParts(d, "persian", "fa");
    const hijri = icuParts(d, "islamic-umalqura", "fa");
    const hebrewRaw = icuParts(d, "hebrew", "en");
    const chinese = icuParts(d, "chinese", "en");
    const dateConds: Prisma.CalendarEventWhereInput = {
      OR: [
        { calendar: "gregorian", month: g.m, day: g.d },
        { calendar: "jalali", month: jalali.month, day: jalali.day },
        { calendar: "hijri", month: hijri.month, day: hijri.day },
        { calendar: "hebrew", month: hebrewMonthNumber(hebrewRaw.monthName), day: hebrewRaw.day },
        { calendar: "chinese", month: chinese.month, day: chinese.day },
      ],
    };
    const yearFilter: Prisma.CalendarEventWhereInput = { OR: [{ year: { equals: null } }, { year: g.y }] };
    groups.push({ iso: ymdToString(g), where: { AND: [dateConds, yearFilter] } });
  }
  const all = await db.calendarEvent.findMany({
    where: { OR: groups.map((g) => g.where) },
    orderBy: [{ calendar: "asc" }, { month: "asc" }, { day: "asc" }],
  });
  // مناسبت‌های رسمی ایران (time.ir) برای همهٔ روزهای بازه — سینتتیک، بدون DB
  const iranByIso = new Map<string, ReturnType<typeof iranOccasionRows>>();
  for (const g of groups) iranByIso.set(g.iso, iranOccasionRows(g.iso, -1000));
  // مناسبت‌های مذهبی زندهٔ سال (Aladhan/Hebcal) — یک بار برای کل بازه
  let religious: ReligiousItem[] = [];
  try {
    const years = [...new Set(groups.map((g) => Number(g.iso.slice(0, 4))))];
    religious = (await Promise.all(years.map((y) => getReligiousOccasions(y).catch(() => [] as ReligiousItem[])))).flat();
  } catch {
    religious = [];
  }
  const religiousByIso = new Map<string, ReligiousItem[]>();
  for (const r of religious) {
    const arr = religiousByIso.get(r.iso) ?? [];
    arr.push(r);
    religiousByIso.set(r.iso, arr);
  }
  const keyOf = (e: CalendarEvent) => `${e.calendar}-${e.month}-${e.day}`;
  const byKey = new Map<string, CalendarEvent[]>();
  for (const e of all) {
    const k = keyOf(e);
    const arr = byKey.get(k) ?? [];
    arr.push(e);
    byKey.set(k, arr);
  }
  const out: Record<string, { title: string; emoji: string | null; type: string }[]> = {};
  for (const g of groups) {
    // where می‌تواند input تکی یا آرایه باشد — قبل از دسترسی به AND نرمال می‌کنیم
    const where0 = Array.isArray(g.where) ? g.where[0] : g.where;
    const or = where0?.AND?.[0];
    const conds = (or && "OR" in or && or.OR ? or.OR : []) as { calendar: string; month: number; day: number }[];
    const dbTitles = new Set<string>();
    const items = conds.flatMap((c) => (byKey.get(`${c.calendar}-${c.month}-${c.day}`) ?? []).map((e) => {
      dbTitles.add(normalizeFa(e.title).toLowerCase());
      return { title: e.title, emoji: e.emoji, type: e.type, sourceRef: e.sourceRef, titleEn: e.titleEn };
    }));
    // ادغام ایران + مذهبی زنده بدون تکرار
    for (const e of iranByIso.get(g.iso) ?? []) {
      if (dbTitles.has(normalizeFa(e.title).toLowerCase())) continue;
      items.push({ title: e.title, emoji: e.emoji, type: e.type, sourceRef: e.sourceRef, titleEn: null });
    }
    for (const r of religiousByIso.get(g.iso) ?? []) {
      if (dbTitles.has(normalizeFa(r.title).toLowerCase())) continue;
      items.push({ title: r.title, emoji: r.source === "Hebcal" ? "✡️" : "🕌", type: "religious", sourceRef: r.source, titleEn: r.titleEn });
    }
    if (items.length) out[g.iso] = items;
  }
  return out;
}
