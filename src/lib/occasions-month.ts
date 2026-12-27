/**
 * بخش ۱۰ مشخصات — «همهٔ مناسبت‌های این ماه»
 *
 * روزبه‌روز: تاریخ در ۴ تقویم (شمسی/میلادی/قمری/شاهنشاهی) + مناسبت‌ها با دسته/منبع/اعتبار
 * منابع ادغام‌شده: DB seed + کرالر روزانه + time.ir (رسمی ایران) + Aladhan/Hebcal (زنده)
 *   + Nager.Date (تعطیلات کشورها) + Wikidata P837 (مشارکتی — روزهای خاص/ملی)
 * حذف تکراری: نرمال‌سازی عنوان فارسی + انگلیسی (دوزبانه — «روز جهانی دختر بچه» = «International Day of the Girl Child»)
 * اختلاف منابع: اگر دو منبع تاریخ/وضعیت متفاوتی برای یک مناسبت بدهند، هر دو نمایش + پرچم conflict
 * کش: هفتگی (مناسبت‌ها ثابت‌اند) — قمری/زندهٔ سالانه در لایهٔ خودش کش روزانه/سالانه دارد
 */
import { db } from "@/lib/db";
import {
  addDays,
  describeIso,
  fromCalendar,
  GREGORIAN_MONTHS_FA,
  HIJRI_MONTHS,
  hebrewMonthNumber,
  icuParts,
  JALALI_MONTHS,
  JALALI_MONTH_TITLES,
  parseYmd,
  toUTCDate,
  WEEKDAYS_FA,
  type Ymd,
  ymdToString,
} from "@/lib/calendars";
import { ensureOccasionsSeeded } from "@/lib/day";
import { iranHijri, iranOccasionRows } from "@/lib/iran-calendar";
import { getPublicHolidaysForYear, type PublicHoliday } from "@/lib/day";
import { getReligiousOccasions } from "@/lib/day";
import { faNum } from "@/lib/format";
import {
  defaultSource,
  deriveCategories,
  isHistoricalEventTitle,
  normOccasionTitle,
  type MonthDayRow,
  type MonthOccasionItem,
  type OccCategoryId,
  type Reliability,
} from "@/lib/occasion-categories";
import wikidataRaw from "@/data/occasions-wikidata.json";

interface WikidataItem {
  qid: string;
  titleEn: string;
  titleFa: string | null;
  month: number;
  day: number;
  desc: string | null;
  sourceUrl: string;
  sitelinks: number;
}
const WIKIDATA = wikidataRaw as { meta: { count: number; extractedAt: string; sourceUrl: string }; items: WikidataItem[] };

const REL_RANK: Record<Reliability, number> = { official: 3, credible: 2, community: 1 };
const COUNTRY_FA: Record<string, string> = {
  IR: "ایران", US: "آمریکا", GB: "بریتانیا", DE: "آلمان", FR: "فرانسه", IT: "ایتالیا",
  ES: "اسپانیا", RU: "روسیه", TR: "ترکیه", JP: "ژاپن", KR: "کره جنوبی", CN: "چین",
  IN: "هند", BR: "برزیل", CA: "کانادا", AU: "استرالیا", MX: "مکزیک", ZA: "آفریقای جنوبی",
  EG: "مصر", NL: "هلند", SE: "سوئد", AR: "آرژانتین", AE: "امارات",
};

interface RawOcc {
  id: string;
  title: string;
  titleEn: string | null;
  type: string;
  region: string;
  emoji: string | null;
  calendar: string;
  categories: OccCategoryId[] | null;
  rule: string;
  sourceRef: string | null;
  sourceUrl: string | null;
  reliability: Reliability | null;
  isHoliday: boolean;
  origin: string;
}

function rowToItem(r: RawOcc): MonthOccasionItem {
  const cats = r.categories ?? deriveCategories(r);
  const fallback = r.sourceRef ? null : defaultSource(r);
  return {
    id: r.id,
    title: r.title,
    titleEn: r.titleEn,
    type: r.type,
    region: r.region,
    emoji: r.emoji,
    calendar: r.calendar,
    categories: cats,
    rule: r.rule,
    sourceRef: r.sourceRef ?? fallback?.ref ?? "",
    sourceUrl: r.sourceUrl ?? fallback?.url ?? "",
    reliability: r.reliability ?? fallback?.reliability ?? "community",
    isHoliday: r.isHoliday || r.type === "holiday",
  };
}

/** بهبود ردیف: اعتبار برچسب منبع، آدرس منبع مفقود */
function polish(it: MonthOccasionItem): MonthOccasionItem {
  let rel = it.reliability;
  if (/time\.ir|سازمان ملل|یونسکو|رسمی/.test(it.sourceRef)) rel = "official";
  else if (/Nager|Aladhan|Hebcal/.test(it.sourceRef)) rel = "credible";
  else if (/ویکی|Wikidata/.test(it.sourceRef)) rel = "community";
  return { ...it, reliability: rel };
}

// ---------- کش هفتگی ----------
const CACHE_TTL = 7 * 86400_000;
const cache = new Map<string, { days: MonthDayRow[]; at: number; monthLabel: string }>();

function monthRange(calendar: "persian" | "shahanshahi" | "gregorian", anchor: Ymd): { days: Ymd[]; label: string; year: number; month: number } {
  if (calendar === "gregorian") {
    const days: Ymd[] = [];
    const last = new Date(Date.UTC(anchor.y, anchor.m, 0)).getUTCDate();
    for (let d = 1; d <= last; d++) days.push({ y: anchor.y, m: anchor.m, d });
    return { days, label: `${GREGORIAN_MONTHS_FA[anchor.m - 1]} ${faNum(anchor.y)}`, year: anchor.y, month: anchor.m };
  }
  // شمسی/شاهنشاهی — ماه شمسی
  const j = icuParts(toUTCDate(anchor), "persian", "en");
  const days: Ymd[] = [];
  let cur = fromCalendar("persian", j.year, j.month, 1);
  if (!cur) return { days, label: "", year: j.year, month: j.month };
  for (let i = 0; i < 32; i++) {
    const jp = icuParts(toUTCDate(cur), "persian", "en");
    if (jp.month !== j.month) break;
    days.push(cur);
    cur = addDays(cur, 1);
  }
  return { days, label: `${JALALI_MONTHS[j.month - 1]} ${faNum(j.year)}`, year: j.year, month: j.month };
}

function fmtJalali(iso: string): string {
  const p = describeIso("persian", iso);
  return `${faNum(p.day)} ${p.monthName} ${faNum(p.year)}`;
}
function fmtShahanshahi(iso: string): string {
  const p = describeIso("shahanshahi", iso);
  return `${faNum(p.day)} ${p.monthName} ${faNum(p.yearLabel)}`;
}
function fmtHijriText(iso: string): { text: string; official: boolean } {
  const ir = iranHijri(iso);
  if (ir) return { text: `${faNum(ir.d)} ${HIJRI_MONTHS[ir.m - 1] ?? ir.m} ${faNum(ir.y)}`, official: true };
  const p = describeIso("islamic-umalqura", iso);
  return { text: `${faNum(p.day)} ${p.monthName} ${faNum(p.year)} (تقریبی)`, official: false };
}

export interface MonthOccasionsResult {
  monthLabel: string;
  calendarLabel: string;
  /** منبع ویکی‌داده برای لجند UI */
  wikidata: { count: number; extractedAt: string; sourceUrl: string };
  days: MonthDayRow[];
  regions: string[];
  cachedAt: string;
}

/**
 * فهرست کامل مناسبت‌های ماه — روزبه‌روز در ۴ تقویم.
 * گیمر: categoryFilter="gaming" فقط رویدادهای گیم را می‌آورد (بخش ۱۱).
 */
export async function getMonthOccasions(
  anchorIso: string,
  calendar: "persian" | "shahanshahi" | "gregorian" = "persian",
  todayIso = "",
  categoryFilter?: string,
  /** دستهٔ «تاریخی» پیش‌فرض پنهان است تا فهرست فقط مناسبت بماند (بخش ۱۰) */
  includeHistorical = false,
): Promise<MonthOccasionsResult> {
  const anchor = parseYmd(anchorIso) ?? { y: 2026, m: 1, d: 1 };
  const range = monthRange(calendar, anchor);
  const cacheKey = `${calendar}:${range.year}:${range.month}:${range.days[0]?.d ?? 1}:${categoryFilter ?? "all"}:${includeHistorical ? "h" : "o"}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL) {
    return { monthLabel: hit.monthLabel, calendarLabel: range.label, wikidata: WIKIDATA.meta, days: hit.days, regions: regionsOf(hit.days), cachedAt: new Date(hit.at).toISOString() };
  }

  await ensureOccasionsSeeded();
  const years = [...new Set(range.days.map((d) => d.y))];

  // ---------- ۱) DB: seed + کرالر (شرط (calendar,month,day) برای همهٔ روزها) ----------
  const groups = range.days.map((g) => {
    const d = toUTCDate(g);
    const jalali = icuParts(d, "persian", "en");
    const hijri = icuParts(d, "islamic-umalqura", "en");
    const hebrew = icuParts(d, "hebrew", "en");
    const chinese = icuParts(d, "chinese", "en");
    return {
      iso: ymdToString(g),
      conds: {
        OR: [
          { calendar: "gregorian", month: g.m, day: g.d },
          { calendar: "jalali", month: jalali.month, day: jalali.day },
          { calendar: "hijri", month: hijri.month, day: hijri.day },
          { calendar: "hebrew", month: hebrewMonthNumber(hebrew.monthName), day: hebrew.day },
          { calendar: "chinese", month: chinese.month, day: chinese.day },
        ],
      },
    };
  });
  const yearFilter = { OR: years.flatMap((y) => [{ year: null }, { year: y }]) };
  const dbRows = await db.calendarEvent.findMany({
    where: { AND: [{ OR: groups.map((g) => g.conds) }, yearFilter] },
    orderBy: [{ calendar: "asc" }, { month: "asc" }, { day: "asc" }],
  });
  // نگاشت (calendar,month,day) → iso
  const condIso = new Map<string, string>();
  for (const g of groups) {
    for (const c of g.conds.OR as { calendar: string; month: number; day: number }[]) {
      condIso.set(`${c.calendar}-${c.month}-${c.day}`, g.iso);
    }
  }

  // ---------- ۲) منابع زنده: مذهبی (Aladhan/Hebcal) + Nager ----------
  const [religious, nager] = await Promise.all([
    Promise.all(years.map((y) => getReligiousOccasions(y).catch(() => []))).then((a) => a.flat()),
    Promise.all(years.map((y) => getPublicHolidaysForYear(y).catch(() => [] as PublicHoliday[]))).then((a) => a.flat()),
  ]);
  const religiousByIso = new Map<string, typeof religious>();
  for (const r of religious) {
    const arr = religiousByIso.get(r.iso) ?? [];
    arr.push(r);
    religiousByIso.set(r.iso, arr);
  }
  const nagerByIso = new Map<string, PublicHoliday[]>();
  for (const h of nager) {
    const arr = nagerByIso.get(h.date) ?? [];
    arr.push(h);
    nagerByIso.set(h.date, arr);
  }

  // ---------- ۳) Wikidata P837 (مشارکتی) — نمایهٔ (میلادی m-d) → آیتم‌ها ----------
  const wdByMd = new Map<string, WikidataItem[]>();
  for (const w of WIKIDATA.items) {
    const k = `${w.month}-${w.day}`;
    const arr = wdByMd.get(k) ?? [];
    arr.push(w);
    wdByMd.set(k, arr);
  }

  // ---------- ۴) ساخت ردیف‌ها ----------
  const days: MonthDayRow[] = [];
  // مجموعهٔ عنوان‌های استفاده‌شده در کل ماه (فارسی + انگلیسی) برای حذف تکراری دوزبانه
  const seenFa = new Set<string>();
  const seenEn = new Set<string>();
  const titleIsoMap = new Map<string, { iso: string; holiday: boolean }>();

  const tryAdd = (iso: string, raw: RawOcc, collected: MonthOccasionItem[]): boolean => {
    // ردیف‌های قدیمی کرالر که هنوز type=national دارند اما رویداد تاریخی‌اند → تاریخی
    if (raw.type !== "history" && raw.type !== "holiday" && raw.type !== "gaming" && isHistoricalEventTitle(raw.title)) {
      raw = { ...raw, type: "history", categories: null };
    }
    const item = polish(rowToItem(raw));
    // «مناسبت‌های امروز فقط مناسبت» — تاریخی فقط با فیلتر تاریخی می‌آید
    if (!includeHistorical && categoryFilter !== "historical" && (item.type === "history" || item.categories.includes("historical"))) return false;
    // فیلتر دسته (حالت گیمر: فقط gaming)
    if (categoryFilter && !item.categories.includes(categoryFilter as OccCategoryId)) return false;
    const faKey = normOccasionTitle(item.title);
    const enKey = item.titleEn ? normOccasionTitle(item.titleEn) : null;
    // تکرار دوزبانه: اگر همین مناسبت (فارسی یا انگلیسی) قبلاً در این ماه آمده — حذف
    if (seenFa.has(faKey) || (enKey && seenEn.has(enKey))) return false;
    seenFa.add(faKey);
    if (enKey) seenEn.add(enKey);
    collected.push(item);
    return true;
  };

  for (const g of range.days) {
    const iso = ymdToString(g);
    const items: MonthOccasionItem[] = [];

    // ۴-الف) DB rows
    for (const r of dbRows) {
      const isoOf = condIso.get(`${r.calendar}-${r.month}-${r.day}`);
      if (isoOf !== iso) continue;
      if (r.year && r.year !== g.y) continue;
      tryAdd(iso, {
        id: String(r.id), title: r.title, titleEn: r.titleEn, type: r.type, region: r.region,
        emoji: r.emoji, calendar: r.calendar, categories: r.categories ? (JSON.parse(r.categories) as OccCategoryId[]) : null,
        rule: r.rule ?? `fixed:${r.calendar}`, sourceRef: r.sourceRef, sourceUrl: r.sourceUrl,
        reliability: (r.reliability as Reliability | null) ?? null, isHoliday: r.isHoliday ?? r.type === "holiday",
        origin: r.origin,
      }, items);
    }

    // ۴-ب) time.ir — رسمی ایران
    for (const o of iranOccasionRows(iso, -1000)) {
      tryAdd(iso, {
        id: o.id as unknown as string, title: o.title, titleEn: null, type: o.type, region: o.region,
        emoji: o.emoji, calendar: "jalali", categories: (["jalali", "countries", ...(o.type === "holiday" ? ["holiday"] : ["national"])] as OccCategoryId[]),
        rule: "official-iran", sourceRef: o.sourceRef, sourceUrl: "https://time.ir",
        reliability: "official", isHoliday: o.type === "holiday", origin: "timeir",
      }, items);
    }

    // ۴-ج) مذهبی زندهٔ سال (Aladhan/Hebcal)
    for (const r of religiousByIso.get(iso) ?? []) {
      tryAdd(iso, {
        id: `rel-${r.source}-${iso}`, title: r.title, titleEn: r.titleEn, type: "religious",
        region: r.source === "Hebcal" ? "یهودی" : "اسلامی", emoji: r.source === "Hebcal" ? "✡️" : "🕌",
        calendar: r.source === "Hebcal" ? "hebrew" : "hijri", categories: ["religious"],
        rule: "lunar", sourceRef: r.source, sourceUrl: r.source === "Hebcal" ? "https://www.hebcal.com" : "https://api.aladhan.com/v1/specialDays",
        reliability: "credible", isHoliday: r.holiday, origin: "religious-live",
      }, items);
    }

    // ۴-د) تعطیلات کشورها (Nager.Date) — عنوان دوزبانه فقط وقتی متفاوت است
    for (const h of nagerByIso.get(iso) ?? []) {
      const localName = h.localName || h.name;
      tryAdd(iso, {
        id: `nager-${h.countryCode}-${h.name}-${iso}`, title: localName, titleEn: h.name !== localName ? h.name : null,
        type: "holiday", region: COUNTRY_FA[h.countryCode] ?? h.countryCode, emoji: "🏳️",
        calendar: "gregorian", categories: ["countries", "holiday", "gregorian"],
        rule: `fixed:gregorian`, sourceRef: "Nager.Date", sourceUrl: "https://date.nager.at",
        reliability: "credible", isHoliday: true, origin: "nager",
      }, items);
    }

    // ۴-ه) Wikidata P837 — روزهای خاص/ملی (مشارکتی)
    for (const w of wdByMd.get(`${g.m}-${g.d}`) ?? []) {
      tryAdd(iso, {
        id: `wd-${w.qid}`, title: w.titleFa ?? w.titleEn, titleEn: w.titleEn, type: "weird",
        region: "جهانی", emoji: "🎉", calendar: "gregorian", categories: ["gregorian", "weird"],
        rule: "fixed:gregorian", sourceRef: "ویکی‌داده — P837 (مشارکتی)", sourceUrl: w.sourceUrl,
        reliability: "community", isHoliday: false, origin: "wikidata",
      }, items);
    }

    const jal = describeIso("persian", iso);
    const hij = fmtHijriText(iso);
    const weekday = toUTCDate(g).getUTCDay();
    days.push({
      iso,
      dates: {
        jalali: `${faNum(jal.day)} ${jal.monthName} ${faNum(jal.year)}`,
        gregorian: `${faNum(g.d)} ${GREGORIAN_MONTHS_FA[g.m - 1]} ${faNum(g.y)}`,
        hijri: hij.text,
        shahanshahi: fmtShahanshahi(iso),
      },
      hijriOfficial: hij.official,
      weekdayFa: WEEKDAYS_FA[weekday],
      isToday: iso === todayIso,
      isHoliday: items.some((i) => i.isHoliday),
      iranOfficial: items.some((i) => i.sourceRef.includes("time.ir") || i.region === "ایران (رسمی)"),
      occasions: items,
    });
  }

  // ---------- ۵) اختلاف منابع: یک عنوان در دو روز مختلف (مثلاً ام‌القورا vs رؤیتی) ----------
  for (const day of days) {
    for (const it of day.occasions) {
      const key = normOccasionTitle(it.title);
      const prev = titleIsoMap.get(key);
      if (prev && prev.iso !== day.iso) it.conflict = true;
      else titleIsoMap.set(key, { iso: day.iso, holiday: it.isHoliday });
    }
  }

  const monthLabel = range.label;
  cache.set(cacheKey, { days, at: Date.now(), monthLabel });
  return { monthLabel, calendarLabel: range.label, wikidata: WIKIDATA.meta, days, regions: regionsOf(days), cachedAt: new Date().toISOString() };
}

/** کشور/شهرهای حاضر در ماه — برای فیلتر انتخابی */
function regionsOf(days: MonthDayRow[]): string[] {
  const set = new Set<string>();
  for (const d of days) for (const o of d.occasions) if (o.region) set.add(o.region);
  return [...set].sort((a, b) => a.localeCompare(b, "fa"));
}
