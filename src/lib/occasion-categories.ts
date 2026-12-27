/**
 * بخش ۱۰ مشخصات — مدل دسته‌بندی مناسبت‌ها (۱۵ دسته، هر مناسبت می‌تواند چند دسته داشته باشد)
 * + قاعدهٔ «بدون منبع نمایش داده نشود»: هر ردیف seed بر اساس (type, calendar, region)
 *   منبعِ واقعی خودش را می‌گیرد؛ explicit sourceRef همیشه برتری دارد.
 * + اعتبار منبع: official (رسمی) > credible (معتبر) > community (مشارکتی)
 */

export type OccCategoryId =
  | "gregorian"
  | "jalali"
  | "religious"
  | "shahanshahi"
  | "global"
  | "countries"
  | "cities"
  | "weird"
  | "national"
  | "festivals"
  | "awareness"
  | "historical"
  | "science"
  | "holiday"
  | "gaming";

export interface OccCategory {
  id: OccCategoryId;
  /** برچسب فارسی مطابق مشخصات */
  label: string;
  emoji: string;
  /** رنگ tailwind برای چیپ فیلتر */
  color: string;
}

/** ۱۵ دستهٔ مشخصات — به‌ترتیب مشخصات */
export const OCC_CATEGORIES: OccCategory[] = [
  { id: "gregorian", label: "میلادی", emoji: "🌎", color: "#38bdf8" },
  { id: "jalali", label: "شمسی/ایرانی", emoji: "🇮🇷", color: "#4ade80" },
  { id: "religious", label: "قمری و مذهبی", emoji: "🕌", color: "#34d399" },
  { id: "shahanshahi", label: "شاهنشاهی/ایران باستان", emoji: "👑", color: "#fbbf24" },
  { id: "global", label: "جهانی", emoji: "🇺🇳", color: "#60a5fa" },
  { id: "countries", label: "کشورها", emoji: "🏳️", color: "#a78bfa" },
  { id: "cities", label: "شهرها و مناطق", emoji: "🏙️", color: "#22d3ee" },
  { id: "weird", label: "روزهای خاص و عجیب", emoji: "🎉", color: "#fbbf24" },
  { id: "national", label: "ملی", emoji: "🚩", color: "#fb923c" },
  { id: "festivals", label: "جشن‌ها و فستیوال‌ها", emoji: "🎪", color: "#e879f9" },
  { id: "awareness", label: "آگاهی‌بخشی", emoji: "🎗️", color: "#f472b6" },
  { id: "historical", label: "تاریخی", emoji: "🏛️", color: "#94a3b8" },
  { id: "science", label: "علمی و فضایی", emoji: "🚀", color: "#818cf8" },
  { id: "holiday", label: "تعطیلات رسمی", emoji: "🏖️", color: "#f87171" },
  { id: "gaming", label: "گیم", emoji: "🎮", color: "#e879f9" },
];

export const OCC_CATEGORY_MAP = Object.fromEntries(OCC_CATEGORIES.map((c) => [c.id, c])) as Record<OccCategoryId, OccCategory>;

/**
 * برچسب فارسی «نوع» مناسبت — منبع واحد مشترک داشبورد/پنل روز/تقویم.
 * قبلاً این نقشه در ۳ کامپوننت کپی شده بود و متن‌هایش هم اختلاف داشت.
 */
export const OCC_TYPE_FA: Record<string, string> = {
  holiday: "تعطیل رسمی",
  international: "روز جهانی",
  religious: "مذهبی",
  festival: "جشن",
  weird: "روز عجیب و بامزه",
  national: "ملی",
  awareness: "آگاهی‌بخشی",
  gaming: "رویداد گیم",
};

export type Reliability = "official" | "credible" | "community";

export const RELIABILITY_FA: Record<Reliability, string> = {
  official: "رسمی",
  credible: "معتبر",
  community: "مشارکتی",
};

/** توضیح اعتبار برای UI (لجند منابع) */
export const RELIABILITY_DESC: Record<Reliability, string> = {
  official: "سازمان رسمی یا مرجع دولتی (سازمان ملل، time.ir، سایت رسمی)",
  credible: "منبع معتبر تخصصی (Aladhan، Hebcal، Nager.Date، رسانهٔ شناخته‌شده)",
  community: "مشارکتی (ویکی‌پدیا/ویکی‌داده — CC BY-SA)",
};

/**
 * تشخیص «رویداد تاریخی» (زادروز/درگذشت/حمله/افتتاح/…) از «مناسبت» —
 * مشخصات بخش ۱۰: مناسبت‌ها و رویدادهای تاریخی جدا می‌مانند.
 * الگوها فقط فعل‌های رویدادی را می‌گیرند؛ «روز …» و «عید/جشن/بزرگداشت/شهادت» مناسبت می‌مانند.
 */
const HISTORICAL_EVENT_RE =
  /زادروز|درگذشت|تولد|حمله|تهاجم|تسخیر|ترور|انفجار|بمباران|سرنگونی|سقوط|فروپاشی|امضا|تأسیس|تاسیس|افتتاح|پرتاب|انتشار|رصد|ارائه|لایسنس|برندگان|اعلام|آغاز به کار|اولین|نخستین|پیمان|قرارداد|جنگ جهانی|اشغال|انحلال|اعدام|تصرف|کودتا|الحاق|ازدواج|جلسه|دستور|عزیمت|کشف/;

export function isHistoricalEventTitle(title: string): boolean {
  if (!title) return false;
  // عنوان‌هایی که با ورد «مناسبت» شروع می‌شوند همیشه مناسبت می‌مانند
  // (بررسی فقط در ابتدای عنوان — جمله‌های روایی مثل «…در این روز رسماً آغاز به کار کرد» تاریخی می‌مانند)
  if (/^(روز|عید|جشن|هفته|بزرگداشت|شهادت|ولادت|لحظه|اختتام|نامگذاری|نام‌گذاری|شب|سالگرد)/.test(title)) return false;
  return HISTORICAL_EVENT_RE.test(title);
}

/** منطقه‌های شهر/شهرستان — دستهٔ «شهرها و مناطق» */
const CITY_REGIONS = new Set([
  "تهران", "اصفهان", "شیراز", "مشهد", "تبریز", "یزد", "کاشان", "کلن", "بوستون",
  "لس‌آنجلس", "توکیو", "ماکوهاری مسه", "نیویورک", "پاریس", "لندن", "ریو",
]);

/** جشن‌های ایران باستان — دستهٔ شاهنشاهی (تاریخی، منسوخ از ۱۳۵۷) */
const ANCIENT_IRAN_PATTERNS = /نوروز|یلدا|چله|مهرگان|جشن سده|سده|چهارشنبه‌سوری|چهارشنبه سوری|تیرگان|اسفندگان|خوردادروز|هومانگان|بخش‌آبخش|پاییزگاه|آب‌ریزان|گان\b/;

/** علمی و فضایی */
const SCIENCE_PATTERNS = /فضا|ستاره|هوانوردی|سنجش از دور|هوا و فضا|یوری گاگارین|منظومه|کیوان|تلسکوپ|نجوم/i;

/** کشورها (نمونهٔ رایج مناطق seed) — دستهٔ کشورها */
const COUNTRY_REGIONS = new Set([
  "ایران", "هند", "هندوئیسم", "سیک", "بودایی", "مسیحیت", "مسیحیت ارتدکس", "آمریکا", "بریتانیا",
  "آلمان", "ژاپن", "چین", "کره", "ویتنام", "تایلند", "ترکیه", "مکزیک", "برزیل", "آرژانتین",
  "روسیه", "ایتالیا", "اسپانیا", "فرانسه", "هلند", "سوئد", "استرالیا", "کانادا", "آفریقای جنوبی",
  "مصر", "امارات", "عربستان", "عراق", "آذربایجان", "افغانستان", "پاکستان", "بنگلادش", "اندونزی",
  "مالزی", "اسرائیل", "یونان", "ایرلند", "اسکاتلند", "ولز", "انگلستان", "مکزیک‌های", "شمال آفریقا",
  "اروپای شرقی", "اسلاو", "مراکش", "تونس", "الجزایر", "یهودی", "یهودیان", "نپال", "سری‌لانکا",
  "میانمار", "کامبوج", "لائوس", "مغولستان", "بوتان", "فیجی", "جامائیکا", "هائیتی", "نیجریه",
  "کنیا", "اتمیوپیا", "غانا", "سنگال", "ایواریدکس",
]);

interface Rowish {
  calendar: string;
  type: string;
  region: string;
  title?: string | null;
}

/**
 * استخراج دسته‌ها از ردیف (هر مناسبت چند دسته دارد):
 * تقویم پایه + نوع + منطقه + الگوی عنوان.
 */
export function deriveCategories(row: Rowish): OccCategoryId[] {
  const out = new Set<OccCategoryId>();
  const { calendar, type, region } = row;
  const title = row.title ?? "";

  // دستهٔ تقویم پایه
  if (calendar === "gregorian") out.add("gregorian");
  if (calendar === "jalali") out.add("jalali");
  if (calendar === "hijri" || calendar === "hebrew" || calendar === "chinese") out.add("religious");

  // از نوع
  switch (type) {
    case "holiday":
      out.add("holiday");
      break;
    case "international":
      out.add("global");
      break;
    case "religious":
      out.add("religious");
      break;
    case "festival":
      out.add("festivals");
      break;
    case "weird":
      out.add("weird");
      break;
    case "national":
      out.add("national");
      break;
    case "awareness":
      out.add("awareness");
      break;
    case "gaming":
      out.add("gaming");
      break;
    case "history":
      out.add("historical");
      break;
  }

  // از منطقه
  if (CITY_REGIONS.has(region)) out.add("cities");
  else if (COUNTRY_REGIONS.has(region)) out.add("countries");

  // الگوی عنوان — ایران باستان / علمی
  if (ANCIENT_IRAN_PATTERNS.test(title)) out.add("shahanshahi");
  if (SCIENCE_PATTERNS.test(title)) out.add("science");

  // روزهای سازمان ملل/یونسکو قطعاً جهانی
  if (/سازمان ملل|یونسکو|بهداشت جهانی/.test(region)) out.add("global");

  // همهٔ تاریخی‌های ایران باستان، تاریخی هم حساب می‌شوند
  if (out.has("shahanshahi")) out.add("historical");

  // ایران: تعطیلات رسمی هم شمسی هم کشورها
  if (type === "holiday" && calendar === "jalali") out.add("jalali");

  // دستهٔ تعطیل رسمی همیشه کشور/منطقه هم دارد
  if (out.has("holiday")) out.add("countries");

  return OCC_CATEGORIES.filter((c) => out.has(c.id)).map((c) => c.id);
}

interface SourceOut {
  ref: string;
  url: string;
  reliability: Reliability;
}

/**
 * منبع پیش‌فرض هر ردیف بر اساس (type, calendar, region) — قاعدهٔ «بدون منبع نمایش داده نشود».
 * ترتیب: explicit > سازمان ملل/یونسکو > time.ir > منبع تقویم/فهرست ویکی.
 * همهٔ URLها صفحهٔ واقعی عمومی‌اند (فهرست/منبع اصلی همان دسته).
 */
export function defaultSource(row: Rowish & { sourceRef?: string | null }): SourceOut | null {
  const { calendar, type, region, title } = row;
  const regionStr = region ?? "";

  if (/سازمان ملل/.test(regionStr)) {
    return { ref: "سازمان ملل متحد — فهرست روزهای جهانی", url: "https://www.un.org/en/observances/list?years=2026", reliability: "official" };
  }
  if (/یونسکو/.test(regionStr)) {
    return { ref: "یونسکو — International Days", url: "https://www.unesco.org/en/international-days", reliability: "official" };
  }
  if (/بهداشت جهانی|WHO/.test(regionStr)) {
    return { ref: "سازمان جهانی بهداشت — کمپین‌های سلامت", url: "https://www.who.int/campaigns", reliability: "official" };
  }
  if (calendar === "jalali") {
    return { ref: "تقویم رسمی ایران — time.ir", url: "https://time.ir", reliability: "official" };
  }
  if (calendar === "hijri") {
    return { ref: "ویکی‌پدیا — تقویم‌های اسلامی (CC BY-SA)", url: "https://en.wikipedia.org/wiki/Islamic_holidays", reliability: "community" };
  }
  if (calendar === "hebrew") {
    return { ref: "ویکی‌پدیا — Jewish holidays (CC BY-SA)", url: "https://en.wikipedia.org/wiki/Jewish_holidays", reliability: "community" };
  }
  if (calendar === "chinese") {
    return { ref: "ویکی‌پدیا — Traditional Chinese holidays (CC BY-SA)", url: "https://en.wikipedia.org/wiki/Traditional_Chinese_holidays", reliability: "community" };
  }
  // میلادی بر اساس نوع
  if (type === "weird") {
    return { ref: "ویکی‌پدیا — فهرست روزهای غذا و روزهای خاص (CC BY-SA)", url: "https://en.wikipedia.org/wiki/List_of_food_days", reliability: "community" };
  }
  if (type === "national") {
    return { ref: "ویکی‌پدیا — Public holiday (CC BY-SA)", url: "https://en.wikipedia.org/wiki/Public_holiday", reliability: "community" };
  }
  if (type === "festival") {
    return { ref: "ویکی‌پدیا — فهرست جشن‌ها (CC BY-SA)", url: "https://en.wikipedia.org/wiki/List_of_festivals", reliability: "community" };
  }
  if (type === "religious") {
    return { ref: "ویکی‌پدیا — مسیحیت/آیین‌ها (CC BY-SA)", url: "https://en.wikipedia.org/wiki/Category:Christian_holy_days", reliability: "community" };
  }
  if (type === "holiday") {
    return { ref: "Nager.Date — تعطیلات رسمی کشورها", url: "https://date.nager.at", reliability: "credible" };
  }
  if (type === "international" || type === "awareness") {
    return { ref: "سازمان ملل متحد — un.org/en/observances", url: "https://www.un.org/en/observances", reliability: "official" };
  }
  if (type === "history") {
    return { ref: "ویکی‌پدیا — On this day (CC BY-SA)", url: "https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/all", reliability: "community" };
  }
  if (type === "gaming") {
    return { ref: title && /Steam Next Fest/i.test(title) ? "Steam — صفحهٔ رسمی Next Fest" : "ویکی‌پدیا (CC BY-SA)", url: /Steam Next Fest/i.test(title ?? "") ? "https://store.steampowered.com/sale/nextfest" : "https://en.wikipedia.org/wiki/Category:Video_game_culture", reliability: "community" };
  }
  return null;
}

/** برچسب دستهٔ «تاریخی (منسوخ از ۱۳۵۷)» برای شاهنشاهی‌ها */
export const SHAHANSHAHI_NOTE = "تاریخی (منسوخ از ۱۳۵۷)";

/**
 * نرمال‌سازی عنوان برای حذف تکراری (فارسی/انگلیسی):
 * نویسه‌های کنترلی، یاء/ک عربی، ارقام فارسی، نیم‌فاصله، فاصله‌ها + هم‌معنی‌های رایج.
 */
const TITLE_SYNONYMS: [RegExp, string][] = [
  [/جهانگردی|توریستی/g, "گردشگری"],
  [/چندگانگی|چندپارگی/g, "چندگانگی"],
];

export function normOccasionTitle(s: string): string {
  let t = (s ?? "")
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/[ئي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/\u200c/g, " ");
  for (const [re, rep] of TITLE_SYNONYMS) t = t.replace(re, rep);
  return t
    .replace(/[«»"'():.,،؛!?_–—-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** تاریخ و مناسبت‌های یک روز از خروجی API ماه */
export interface MonthOccasionItem {
  id: string;
  title: string;
  titleEn: string | null;
  type: string;
  region: string;
  emoji: string | null;
  calendar: string;
  categories: OccCategoryId[];
  /** قاعدهٔ تاریخ: fixed:gregorian · computed:2026 · nth-weekday:m:w:n */
  rule: string;
  sourceRef: string;
  sourceUrl: string;
  reliability: Reliability;
  isHoliday: boolean;
  /** true = دو منبع برای همین مناسبت تاریخ/وضعیت متفاوت داده‌اند */
  conflict?: boolean;
}

/** یک ردیف روز از فهرست «همهٔ مناسبت‌های این ماه» */
export interface MonthDayRow {
  iso: string;
  /** تاریخ در ۴ تقویم — شمسی/میلادی/قمری/شاهنشاهی */
  dates: { jalali: string; gregorian: string; hijri: string; shahanshahi: string };
  /** قمری رسمی (time.ir) یا تقریبی (ام‌القورا) */
  hijriOfficial: boolean;
  weekdayFa: string;
  isToday: boolean;
  /** پرچم تعطیل رسمی ایران/جهانی (برای رنگ‌بندی ردیف) */
  isHoliday: boolean;
  /** یک پرچم ایران به‌ازای کل ردیف (اگر مناسبت رسمی ایران دارد) — نه تکرار روی هر آیتم */
  iranOfficial: boolean;
  occasions: MonthOccasionItem[];
}
