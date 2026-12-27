/* Calendar conversion engine.
 * Living calendars via Intl (ICU) + ancient/obsolete calendars via algorithms.
 * All computations are done in UTC on a civil date (y, m, d).
 */

import { faNum } from "@/lib/format";

/* =======================================================================
 * تقویم شاهنشاهی — اصل ۲
 * ساختار سال شاهنشاهی «دقیقاً» مانند جلالی است: همان نام ماه‌ها، همان
 * تعداد روزها و همان کبیسه‌گیری؛ فقط سال = سال جلالی + ۱۱۸۰ (مبدأ تاجگذاری
 * کوروش بزرگ ۵۵۹ پ.م). مثال: ۱۴۰۳ شمسی = ۲۵۸۳ شاهنشاهی.
 * (این بلوک در بالای فایل است چون EXTRA_YEAR_OFFSETS در ابتدای ماژول به آن نیاز دارد)
 * ======================================================================= */

export const SHAHANSHAHI_YEAR_OFFSET = 1180;

export function jalaliToShahanshahiYear(jy: number): number {
  return jy + SHAHANSHAHI_YEAR_OFFSET;
}

export function shahanshahiToJalaliYear(sy: number): number {
  return sy - SHAHANSHAHI_YEAR_OFFSET;
}

export interface CalendarDate {
  id: string;
  name: string;
  nameEn: string;
  group: "living" | "religious" | "regional" | "ancient" | "technical" | "historical-iran";
  year: string;
  month: string; // month name
  monthNumber: number;
  day: number;
  formatted: string;
  note?: string;
}

/** ایموجی اختصاصی تقویم‌ها در سراسر سایت — تقویم پادشاهی ایران همیشه با تاج */
export const CALENDAR_EMOJI: Record<string, string> = {
  shahanshahi: "👑",
  persian: "",
  gregorian: "",
  "islamic-umalqura": "",
  "islamic-civil": "",
  hebrew: "",
  chinese: "",
  dangi: "",
};

export function calendarEmoji(id: string): string {
  return CALENDAR_EMOJI[id] ?? "";
}

/** گزینه‌های قابل انتخاب برای «تقویم اصلی/دوم» در تنظیمات (پلاس شاهنشاهی که ICU نیست) */
export const SELECTABLE_CALENDARS: { id: string; name: string; nameEn: string }[] = [
  { id: "persian", name: "هجری شمسی (جلالی)", nameEn: "Solar Hijri (Jalali)" },
  { id: "shahanshahi", name: "شاهنشاهی (شاهی/کوروشی)", nameEn: "Shahanshahi (Imperial)" },
  { id: "gregorian", name: "میلادی (گرگوری)", nameEn: "Gregorian" },
  { id: "islamic-umalqura", name: "هجری قمری (ام‌القری)", nameEn: "Islamic (Umm al-Qura)" },
  { id: "hebrew", name: "عبری", nameEn: "Hebrew" },
  { id: "chinese", name: "چینی (قمری-شمسی)", nameEn: "Chinese" },
  { id: "julian", name: "ژولینی (یولیانی)", nameEn: "Julian" },
  { id: "mayan", name: "مایا (شمارش بلند)", nameEn: "Maya Long Count" },
];

export const SELECTABLE_CALENDAR_MAP = Object.fromEntries(SELECTABLE_CALENDARS.map((c) => [c.id, c]));

export const ICU_CALENDARS: {
  id: string;
  icu: string;
  name: string;
  nameEn: string;
  group: CalendarDate["group"];
  locale: string;
  note?: string;
}[] = [
  { id: "gregorian", icu: "gregory", name: "میلادی (گرگوری)", nameEn: "Gregorian", group: "living", locale: "en" },
  { id: "persian", icu: "persian", name: "هجری شمسی (جلالی)", nameEn: "Solar Hijri (Jalali)", group: "living", locale: "fa" },
  { id: "islamic-umalqura", icu: "islamic-umalqura", name: "هجری قمری (ام‌القری)", nameEn: "Islamic (Umm al-Qura)", group: "religious", locale: "ar" },
  { id: "islamic-civil", icu: "islamic-civil", name: "هجری قمری (جدولی)", nameEn: "Islamic (Tabular)", group: "religious", locale: "ar" },
  { id: "hebrew", icu: "hebrew", name: "عبری", nameEn: "Hebrew", group: "religious", locale: "en" },
  { id: "chinese", icu: "chinese", name: "چینی (قمری-شمسی)", nameEn: "Chinese", group: "living", locale: "zh" },
  { id: "dangi", icu: "dangi", name: "کره‌ای (دانگی)", nameEn: "Korean (Dangi)", group: "regional", locale: "ko" },
  { id: "japanese", icu: "japanese", name: "ژاپنی (دوره امپراتوری)", nameEn: "Japanese Era", group: "regional", locale: "ja" },
  { id: "buddhist", icu: "buddhist", name: "بودایی (تایلند)", nameEn: "Thai Buddhist", group: "religious", locale: "th" },
  { id: "roc", icu: "roc", name: "مینگوئو (تایوان)", nameEn: "Minguo (ROC)", group: "regional", locale: "zh-TW" },
  { id: "indian", icu: "indian", name: "ملی هند (ساکا)", nameEn: "Indian National (Saka)", group: "regional", locale: "hi" },
  { id: "coptic", icu: "coptic", name: "قبطی", nameEn: "Coptic", group: "religious", locale: "ar" },
  { id: "ethiopic", icu: "ethiopic", name: "اتیوپیایی", nameEn: "Ethiopian", group: "living", locale: "am" },
  { id: "ethioaa", icu: "ethioaa", name: "اتیوپیایی (آمته آلم)", nameEn: "Ethiopian Amete Alem", group: "religious", locale: "am" },
];

export interface Ymd {
  y: number;
  m: number;
  d: number;
}

export function toUTCDate({ y, m, d }: Ymd): Date {
  const dt = new Date(Date.UTC(2000, 0, 1));
  dt.setUTCFullYear(y, m - 1, d);
  dt.setUTCHours(12, 0, 0, 0);
  return dt;
}

export function fromUTCDate(dt: Date): Ymd {
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

export function parseYmd(s: string | null | undefined): Ymd | null {
  if (!s) return null;
  const m = /^(-?\d{1,6})-(\d{1,2})-(\d{1,2})$/.exec(s.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

/** تاریخ میلادی واقعی و در بازه‌ی محصولی — برای ورودی API. */
export function parseYmdStrict(s: string | null | undefined): Ymd | null {
  const v = parseYmd(s);
  if (!v || v.y < 1900 || v.y > 2100) return null;
  const dt = new Date(Date.UTC(v.y, v.m - 1, v.d));
  if (dt.getUTCFullYear() !== v.y || dt.getUTCMonth() !== v.m - 1 || dt.getUTCDate() !== v.d) return null;
  return v;
}

export function ymdToString({ y, m, d }: Ymd): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function addDays(ymd: Ymd, n: number): Ymd {
  const dt = toUTCDate(ymd);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fromUTCDate(dt);
}

// ---------- Julian Day ----------
export function gregorianToJDN({ y, m, d }: Ymd): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

export function jdnToJulian(jdn: number): Ymd {
  const c = jdn + 32082;
  const dd = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * dd) / 4);
  const mm = Math.floor((5 * e + 2) / 153);
  const d = e - Math.floor((153 * mm + 2) / 5) + 1;
  const m = mm + 3 - 12 * Math.floor(mm / 10);
  const y = dd - 4800 + Math.floor(mm / 10);
  return { y, m, d };
}

export function isGregorianLeap(y: number) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function dayOfYear({ y, m, d }: Ymd): number {
  const cum = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  return cum[m - 1] + d + (m > 2 && isGregorianLeap(y) ? 1 : 0);
}

// ---------- ICU based ----------
export interface IcuParts {
  year: number;
  month: number;
  leap?: boolean;
  day: number;
  monthName: string;
  era?: string;
  relatedYear?: number;
  yearName?: string;
}

const partsCache = new Map<string, Intl.DateTimeFormat>();
function fmt(locale: string, calendar: string, opts: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${calendar}|${JSON.stringify(opts)}`;
  let f = partsCache.get(key);
  if (!f) {
    // زنجیره fallback: لوکال کامل → بدون nu-latn → لوکال en با همان تقویم → en خالص.
    // هدف: هیچ‌وقت دادهٔ «تقویم» را از دست ندهیم (Bun در برخی محیط‌ها با ja-u-ca-japanese خطا می‌دهد).
    const candidates = [
      `${locale}-u-ca-${calendar}-nu-latn`,
      `${locale}-u-ca-${calendar}`,
      `en-u-ca-${calendar}`,
      "en",
    ];
    for (const tag of candidates) {
      try {
        f = new Intl.DateTimeFormat(tag, { timeZone: "UTC", ...opts });
        if (tag !== candidates[0]) {
          console.warn(`[calendars] "${candidates[0]}" failed (${JSON.stringify(opts)}) — fell back to "${tag}"`);
        }
        break;
      } catch (err) {
        if (tag === "en") {
          console.error(`[calendars] all DateTimeFormat candidates failed for "${candidates[0]}"`, err instanceof Error ? err.message : err);
        }
      }
    }
    f ??= new Intl.DateTimeFormat("en", { timeZone: "UTC", ...opts });
    partsCache.set(key, f);
  }
  return f;
}

export function icuParts(date: Date, calendar: string, locale = "en"): IcuParts {
  const numeric = fmt("en", calendar, { year: "numeric", month: "numeric", day: "numeric", era: "short" }).formatToParts(date);
  const named = fmt(locale, calendar, { month: "long" }).formatToParts(date);
  const get = (type: string, parts: Intl.DateTimeFormatPart[]) => parts.find((p) => p.type === type)?.value;
  const rawMonth = get("month", numeric) ?? "1";
  const year = parseInt(get("year", numeric) ?? get("relatedYear", numeric) ?? "0", 10);
  const relatedYearStr = get("relatedYear", numeric);
  // ICU may emit "Mo1", "Mo6bis" (Chinese leap month) or month names (Hebrew) even in numeric mode
  const digits = /(\d+)/.exec(rawMonth);
  let monthNum = digits ? parseInt(digits[1], 10) : NaN;
  if (isNaN(monthNum)) monthNum = calendar === "hebrew" ? hebrewMonthNumber(rawMonth) : 0;
  const leap = /bis/i.test(rawMonth);
  return {
    year: isNaN(year) ? 0 : year,
    month: monthNum || 1,
    leap,
    day: parseInt(get("day", numeric) ?? "1", 10),
    monthName: get("month", named) ?? rawMonth,
    era: get("era", numeric),
    relatedYear: relatedYearStr ? parseInt(relatedYearStr, 10) : undefined,
    yearName: get("yearName", numeric),
  };
}

export const JALALI_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

/** عنوان سنتی هر ماه در فرهنگ ایران باستان — نام جشن ماهانهٔ «گان» (فروردین = فروردینگان … اسفند = اسفندگان) */
export const JALALI_MONTH_TITLES = [
  "فروردینگان",
  "اردیبهشتگان",
  "خردادگان",
  "تیرگان",
  "مردادگان",
  "شهریورگان",
  "مهرگان",
  "آبانگان",
  "آذرگان",
  "دیگان",
  "بهمنگان",
  "اسفندگان",
];

/** توضیح کوتاه هر جشن ماهانه — «ماه X نامش را از این جشن و ایزدش گرفته است» */
export const JALALI_MONTH_TITLE_INFO = [
  "جشن بزرگداشت فروهرها، روانِ نگهبان نیاکان — گرامی‌داشت روان درگذشتگان و بازگشت فروهرها به خانه‌ها",
  "جشن بزرگداشت آتش و راستی (اشه) به یاد اردیبهشت امشاسپند — در آتشکده‌ها و شعله‌های پاکی",
  "جشن بزرگداشت آب‌ها و خورشید به یاد خرداد امشاسپند، ایزد آب و تازگی و بهبودی",
  "جشن تیشتر، ایزد بزرگ باران؛ با رسم بستن «بندِ تیر» و فال تیر — یکی از کهن‌ترین جشن‌های ایرانی",
  "جشن بزرگداشت امرداد امشاسپند، ایزد گیاهان و آب‌ها — ماهِ بی‌مرگی و رستنی‌ها",
  "جشن بزرگداشت شهریور امشاسپند، ایزد فلزات و شهریاری و فرمانروایی نیک",
  "از بزرگ‌ترین جشن‌های ایران باستان پس از نوروز — بزرگداشت مهر (میترا)، ایزد مهر و پیمان و روشنایی",
  "جشن بزرگداشت آبان‌بانو (آناهیتا)، ایزدبانوی آب‌ها — کنار رودها و چشمه‌ها به شکرانهٔ آب",
  "جشن بزرگداشت آذر، ایزد آتش — سرودن و شعله‌ور کردن آتشکده‌ها",
  "جشن بزرگداشت «دی» (نام آفریدگار در زبان اوستایی) — در سه روز: دی‌به‌آذر، دی‌به‌مهر و دی‌به‌دین",
  "جشن بزرگداشت بهمن (وهومن)، ایزد جانوران سودمند و اندیشهٔ نیک — سرچشمهٔ خوبی و آرامش",
  "جشن اسفندگان (سپندارمذگان) به یاد سپندارمذ امشاسپند، ایزدبانوی زمین و پاکدامنی — جشنِ زمین و بانوان",
];
export const HIJRI_MONTHS = ["محرم", "صفر", "ربیع‌الاول", "ربیع‌الثانی", "جمادی‌الاول", "جمادی‌الثانی", "رجب", "شعبان", "رمضان", "شوال", "ذی‌القعده", "ذی‌الحجه"];
export const GREGORIAN_MONTHS_FA = ["ژانویه", "فوریه", "مارس", "آوریل", "مه", "ژوئن", "ژوئیه", "اوت", "سپتامبر", "اکتبر", "نوامبر", "دسامبر"];
export const GREGORIAN_MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS_FA = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
export const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** نام فارسی ماه‌های عبری — برچسب‌ها مطابق کاربرد رایج فارسی (تیشری، نه Tishri) */
export const HEBREW_MONTHS_FA: Record<string, string> = {
  Tishri: "تیشری",
  Tishrei: "تیشری",
  Heshvan: "خشوان",
  Cheshvan: "خشوان",
  Kislev: "کیسلو",
  Tevet: "تبت",
  Shevat: "شوات",
  "Adar I": "آدار اول",
  Adar: "آدار",
  "Adar II": "آدار دوم (وآدار)",
  Nisan: "نیسان",
  Iyar: "ایار",
  Sivan: "سیوان",
  Tamuz: "تموز",
  Tammuz: "تموز",
  Av: "آب",
  Elul: "اِلول",
};

/** نام فارسی ماه‌های چینی/کره‌ای — ماه‌های این تقویم شماره‌ای‌اند (ماه ۱ … ماه ۱۲ + ماه کبیسه) */
export function cjkMonthFa(monthNumber: number, leap?: boolean): string {
  return `ماه ${faNum(monthNumber)}${leap ? " (کبیسه — دومین ماه، طبق قاعدهٔ قمری-شمسی چین)" : ""}`;
}

const HEBREW_MONTH_NUM: Record<string, number> = {
  Tishri: 1, Tishrei: 1, Heshvan: 2, Cheshvan: 2, Kislev: 3, Tevet: 4, Shevat: 5, "Adar I": 6, Adar: 7, "Adar II": 7,
  Nisan: 8, Iyar: 9, Sivan: 10, Tamuz: 11, Tammuz: 11, Av: 12, Elul: 13,
};

export function hebrewMonthNumber(monthName: string): number {
  return HEBREW_MONTH_NUM[monthName] ?? 0;
}

// ---------- Ancient / algorithmic ----------
const MAYA_TZOLKIN = ["Imix", "Ik'", "Ak'b'al", "K'an", "Chikchan", "Kimi", "Manik'", "Lamat", "Muluk", "Ok", "Chuwen", "Eb'", "B'en", "Ix", "Men", "K'ib'", "Kab'an", "Etz'nab'", "Kawak", "Ajaw"];
const MAYA_HAAB = ["Pop", "Wo'", "Sip", "Sotz'", "Sek", "Xul", "Yaxk'in", "Mol", "Ch'en", "Yax", "Sak'", "Keh", "Mak", "K'ank'in", "Muwan", "Pax", "K'ayab", "Kumk'u", "Wayeb'"];

export function mayan(jdn: number) {
  const days = jdn - 584283;
  const baktun = Math.floor(days / 144000);
  const katun = Math.floor((days % 144000) / 7200);
  const tun = Math.floor((days % 7200) / 360);
  const uinal = Math.floor((days % 360) / 20);
  const kin = days % 20;
  const tzNum = ((((days + 4) % 13) + 13) % 13) + 1;
  const tzName = MAYA_TZOLKIN[(((days + 19) % 20) + 20) % 20];
  const haabDay = (((days + 348) % 365) + 365) % 365;
  const haabMonth = MAYA_HAAB[Math.floor(haabDay / 20)];
  const haabD = haabDay % 20;
  return {
    longCount: `${baktun}.${katun}.${tun}.${uinal}.${kin}`,
    tzolkin: `${tzNum} ${tzName}`,
    haab: `${haabD} ${haabMonth}`,
  };
}

const EGYPT_MONTHS = ["Thoth", "Phaophi", "Athyr", "Choiak", "Tybi", "Mechir", "Phamenoth", "Pharmuthi", "Pachons", "Payni", "Epiphi", "Mesore", "Epagomenal"];
const EGYPT_MONTHS_FA = ["توت", "پائوفی", "آتیر", "خویاک", "طوبی", "مخیر", "فامنوت", "فارموتی", "پاخونس", "پاینی", "اپیفی", "مسوره", "روزهای افزوده"];
export function egyptian(jdn: number) {
  const days = jdn - 1448638;
  const year = Math.floor(days / 365) + 1;
  const doy = ((days % 365) + 365) % 365;
  const m = Math.floor(doy / 30);
  return { year, monthNumber: m + 1, month: EGYPT_MONTHS[m], monthFa: EGYPT_MONTHS_FA[m], day: (doy % 30) + 1 };
}

const ARMENIAN_MONTHS = ["Nawasard", "Hoṙi", "Sahmi", "Trē", "Kʿałocʿ", "Aracʿ", "Mehekan", "Areg", "Ahekan", "Mareri", "Margacʿ", "Hroticʿ", "Aweleacʿ"];
export function armenian(jdn: number) {
  const days = jdn - 1922867;
  const year = Math.floor(days / 365) + 1;
  const doy = ((days % 365) + 365) % 365;
  const m = Math.floor(doy / 30);
  return { year, monthNumber: m + 1, month: ARMENIAN_MONTHS[m], day: (doy % 30) + 1 };
}

const FR_MONTHS = ["Vendémiaire", "Brumaire", "Frimaire", "Nivôse", "Pluviôse", "Ventôse", "Germinal", "Floréal", "Prairial", "Messidor", "Thermidor", "Fructidor", "Sansculottides"];
const FR_MONTHS_FA = ["وندمیر (انگورچینی)", "برومر (مه)", "فریمر (یخبندان)", "نیوز (برف)", "پلوویوز (باران)", "وانتوز (باد)", "ژرمینال (جوانه)", "فلورئال (گل)", "پرریال (چمنزار)", "مسیدور (درو)", "ترمیدور (گرما)", "فروکتیدور (میوه)", "روزهای مکمل"];
function frLeap(y: number) {
  // Historical: III, VII, XI were leap; continuation with Romme rule
  if (y <= 15) return y % 4 === 3;
  const g = y + 1;
  return g % 4 === 0 && (g % 100 !== 0 || g % 400 === 0);
}
export function frenchRepublican(jdn: number) {
  let days = jdn - 2375840; // 22 Sept 1792 = 1 Vendémiaire An I
  if (days < 0) return null;
  let year = 1;
  for (;;) {
    const len = frLeap(year) ? 366 : 365;
    if (days < len) break;
    days -= len;
    year++;
  }
  const m = Math.floor(days / 30);
  const day = (days % 30) + 1;
  const decadeDays = ["Primidi", "Duodi", "Tridi", "Quartidi", "Quintidi", "Sextidi", "Septidi", "Octidi", "Nonidi", "Décadi"];
  return {
    year,
    monthNumber: m + 1,
    month: FR_MONTHS[m],
    monthFa: FR_MONTHS_FA[m],
    day,
    weekday: m < 12 ? decadeDays[(day - 1) % 10] : "",
  };
}

const ROMAN_MONTHS = ["Ianuarius", "Februarius", "Martius", "Aprilis", "Maius", "Iunius", "Iulius", "Augustus", "September", "October", "November", "December"];
const ROMAN_MONTHS_ACC = ["Ianuarias", "Februarias", "Martias", "Apriles", "Maias", "Iunias", "Iulias", "Augustas", "Septembres", "Octobres", "Novembres", "Decembres"];
const ROMAN_MONTHS_ABL = ["Ianuariis", "Februariis", "Martiis", "Aprilibus", "Maiis", "Iuniis", "Iuliis", "Augustis", "Septembribus", "Octobribus", "Novembribus", "Decembribus"];
function toRomanNumeral(n: number): string {
  const map: [number, string][] = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = "";
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}
export function roman(julian: Ymd) {
  const { y, m, d } = julian;
  const auc = y > 0 ? y + 753 : y + 754;
  const longMonths = [3, 5, 7, 10];
  const nones = longMonths.includes(m) ? 7 : 5;
  const ides = longMonths.includes(m) ? 15 : 13;
  const monthLen = [31, 28 + (y % 4 === 0 ? 1 : 0), 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  let text: string;
  if (d === 1) text = `Kalendis ${ROMAN_MONTHS_ABL[m - 1]}`;
  else if (d === nones) text = `Nonis ${ROMAN_MONTHS_ABL[m - 1]}`;
  else if (d === ides) text = `Idibus ${ROMAN_MONTHS_ABL[m - 1]}`;
  else if (d < nones) {
    const n = nones - d + 1;
    text = n === 2 ? `Pridie Nonas ${ROMAN_MONTHS_ACC[m - 1]}` : `Ante diem ${toRomanNumeral(n)} Nonas ${ROMAN_MONTHS_ACC[m - 1]}`;
  } else if (d < ides) {
    const n = ides - d + 1;
    text = n === 2 ? `Pridie Idus ${ROMAN_MONTHS_ACC[m - 1]}` : `Ante diem ${toRomanNumeral(n)} Idus ${ROMAN_MONTHS_ACC[m - 1]}`;
  } else {
    const nextMonth = m === 12 ? 0 : m;
    const n = monthLen - d + 2;
    text = n === 2 ? `Pridie Kalendas ${ROMAN_MONTHS_ACC[nextMonth]}` : `Ante diem ${toRomanNumeral(n)} Kalendas ${ROMAN_MONTHS_ACC[nextMonth]}`;
  }
  return { auc, text, aucRoman: toRomanNumeral(auc) };
}

const DISC_SEASONS = ["Chaos", "Discord", "Confusion", "Bureaucracy", "The Aftermath"];
const DISC_DAYS = ["Sweetmorn", "Boomtime", "Pungenday", "Prickle-Prickle", "Setting Orange"];
export function discordian(g: Ymd) {
  const yold = g.y + 1166;
  if (g.m === 2 && g.d === 29) return { year: yold, text: `St. Tib's Day, YOLD ${yold}` };
  let doy = dayOfYear(g);
  if (isGregorianLeap(g.y) && doy > 60) doy -= 1;
  const season = DISC_SEASONS[Math.floor((doy - 1) / 73)];
  const day = ((doy - 1) % 73) + 1;
  const weekday = DISC_DAYS[(doy - 1) % 5];
  return { year: yold, text: `${weekday}, ${season} ${day}, YOLD ${yold}` };
}

const CHINESE_ANIMALS_FA = ["موش", "گاو", "ببر", "خرگوش", "اژدها", "مار", "اسب", "بز", "میمون", "خروس", "سگ", "خوک"];
const CHINESE_ANIMALS_EN = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
const CHINESE_ANIMALS_EMOJI = ["🐀", "🐂", "🐅", "🐇", "🐉", "🐍", "🐎", "🐐", "🐒", "🐓", "🐕", "🐖"];
const STEMS = ["甲 Jia", "乙 Yi", "丙 Bing", "丁 Ding", "戊 Wu", "己 Ji", "庚 Geng", "辛 Xin", "壬 Ren", "癸 Gui"];
const BRANCHES = ["子 Zi", "丑 Chou", "寅 Yin", "卯 Mao", "辰 Chen", "巳 Si", "午 Wu", "未 Wei", "申 Shen", "酉 You", "戌 Xu", "亥 Hai"];
const ELEMENTS_FA = ["چوب", "چوب", "آتش", "آتش", "خاک", "خاک", "فلز", "فلز", "آب", "آب"];
export function chineseZodiac(relatedYear: number) {
  const idx = (((relatedYear - 4) % 12) + 12) % 12;
  const stem = (((relatedYear - 4) % 10) + 10) % 10;
  return {
    animalFa: CHINESE_ANIMALS_FA[idx],
    animalEn: CHINESE_ANIMALS_EN[idx],
    animalEmoji: CHINESE_ANIMALS_EMOJI[idx],
    element: ELEMENTS_FA[stem],
    sexagenary: `${STEMS[stem].split(" ")[0]}${BRANCHES[idx].split(" ")[0]} (${STEMS[stem].split(" ")[1]}-${BRANCHES[idx].split(" ")[1]})`,
    cycleYear: ((((relatedYear - 4) % 60) + 60) % 60) + 1,
  };
}

// Persian animal year (Turco-Mongol cycle used in Iran): same as Chinese animal for the Jalali year starting at Nowruz.
export function persianAnimalYear(jalaliYear: number) {
  const gregEquivalent = jalaliYear + 621; // year that begins with that Nowruz
  const idx = (((gregEquivalent - 4) % 12) + 12) % 12;
  const persianNames = ["موش", "گاو", "پلنگ", "خرگوش", "نهنگ", "مار", "اسب", "گوسفند", "میمون", "مرغ", "سگ", "خوک"];
  return persianNames[idx];
}

const ZOROASTRIAN_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "امرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند", "پنجه (گاهانبار)"];
const ZOROASTRIAN_DAY_NAMES = ["هرمزد", "بهمن", "اردیبهشت", "شهریور", "سپندارمذ", "خرداد", "امرداد", "دی‌به‌آذر", "آذر", "آبان", "خور", "ماه", "تیر", "گوش", "دی‌به‌مهر", "مهر", "سروش", "رشن", "فروردین", "ورهرام", "رام", "باد", "دی‌به‌دین", "دین", "ارد", "اشتاد", "آسمان", "زامیاد", "مانتره‌سپند", "انارام"];
export function zoroastrianFasli(jalali: IcuParts) {
  // Fasli calendar aligned to Nowruz; 12 x 30 days + 5 Gatha days. Yazdegerdi era.
  const cum = [0, 31, 62, 93, 124, 155, 186, 216, 246, 276, 306, 336];
  const doy = cum[jalali.month - 1] + jalali.day; // 1-based
  const m = Math.min(Math.floor((doy - 1) / 30), 12);
  const d = doy - m * 30;
  const yearYZ = jalali.year - 10; // 1403 SH ≈ 1393 Y.Z. (Fasli)
  const gathas = ["اهنود", "اشتود", "سپنتمد", "وهوخشتر", "وهیشتوایش"];
  return {
    year: yearYZ,
    month: ZOROASTRIAN_MONTHS[m],
    monthNumber: m + 1,
    day: d,
    dayName: m < 12 ? ZOROASTRIAN_DAY_NAMES[d - 1] : gathas[d - 1] ?? "",
  };
}

const BAHAI_MONTHS = ["بهاء", "جلال", "جمال", "عظمت", "نور", "رحمت", "کلمات", "کمال", "اسماء", "عزت", "مشیت", "علم", "قدرت", "قول", "مسائل", "شرف", "سلطان", "ملک", "علاء"];
export function bahai(jalali: IcuParts, g: Ymd) {
  const cum = [0, 31, 62, 93, 124, 155, 186, 216, 246, 276, 306, 336];
  const doy0 = cum[jalali.month - 1] + jalali.day - 1; // 0-based since Naw-Rúz
  const year = jalali.year - 1222;
  const yearLenJalali = 365 + (isJalaliLeap(jalali, g) ? 1 : 0);
  const ayyamStart = 18 * 19; // 342
  const alaStart = yearLenJalali - 19;
  if (doy0 < ayyamStart) return { year, month: BAHAI_MONTHS[Math.floor(doy0 / 19)], monthNumber: Math.floor(doy0 / 19) + 1, day: (doy0 % 19) + 1 };
  if (doy0 < alaStart) return { year, month: "ایام هاء", monthNumber: 0, day: doy0 - ayyamStart + 1 };
  return { year, month: BAHAI_MONTHS[18], monthNumber: 19, day: doy0 - alaStart + 1 };
}
/** Exact leap check via ICU: does 30 Esfand exist in this Jalali year? */
export function isJalaliLeap(jalali: IcuParts, g: Ymd): boolean {
  const cum = [0, 31, 62, 93, 124, 155, 186, 216, 246, 276, 306, 336];
  const doy = cum[jalali.month - 1] + jalali.day; // 1-based
  const candidate = addDays(g, 365 - doy); // would be 30 Esfand if leap, else 1 Farvardin next year
  const p = icuParts(toUTCDate(candidate), "persian", "fa");
  return p.month === 12 && p.day === 30;
}

export function stardate(g: Ymd) {
  // Kelvin-timeline convention: YYYY.DDD (year + day of year)
  return `${g.y}.${String(dayOfYear(g)).padStart(3, "0")}`;
}

// ---------- Aggregate ----------
export interface DayInfo {
  gregorian: Ymd;
  iso: string;
  jdn: number;
  weekday: number;
  weekdayFa: string;
  weekdayEn: string;
  dayOfYear: number;
  weekNumber: number;
  jalali: IcuParts;
  hijri: IcuParts;
  hebrew: IcuParts & { monthNumberStd: number };
  chinese: IcuParts;
  calendars: CalendarDate[];
  zodiac: { chinese: ReturnType<typeof chineseZodiac>; persianAnimal: string; western: { fa: string; en: string; emoji: string } };
}

function westernZodiac(m: number, d: number) {
  const signs = [
    [1, 20, "دلو", "Aquarius", "♒"], [2, 19, "حوت", "Pisces", "♓"], [3, 21, "حمل", "Aries", "♈"], [4, 20, "ثور", "Taurus", "♉"],
    [5, 21, "جوزا", "Gemini", "♊"], [6, 21, "سرطان", "Cancer", "♋"], [7, 23, "اسد", "Leo", "♌"], [8, 23, "سنبله", "Virgo", "♍"],
    [9, 23, "میزان", "Libra", "♎"], [10, 23, "عقرب", "Scorpio", "♏"], [11, 22, "قوس", "Sagittarius", "♐"], [12, 22, "جدی", "Capricorn", "♑"],
  ] as const;
  let idx = signs.findIndex((s) => s[0] === m);
  if (d < signs[idx][1]) idx = (idx + 11) % 12;
  return { fa: signs[idx][2], en: signs[idx][3], emoji: signs[idx][4] };
}

function isoWeekNumber(g: Ymd) {
  const dt = toUTCDate(g);
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = Date.UTC(dt.getUTCFullYear(), 0, 1);
  return Math.ceil(((dt.getTime() - yearStart) / 86400000 + 1) / 7);
}

export function getDayInfo(g: Ymd): DayInfo {
  const date = toUTCDate(g);
  const jdn = gregorianToJDN(g);
  const weekday = date.getUTCDay();
  const jalali = icuParts(date, "persian", "fa");
  const hijri = icuParts(date, "islamic-umalqura", "fa");
  const hebrewRaw = icuParts(date, "hebrew", "en");
  const hebrew = { ...hebrewRaw, monthNumberStd: hebrewMonthNumber(hebrewRaw.monthName) };
  const chinese = icuParts(date, "chinese", "en");
  const julian = jdnToJulian(jdn);
  const calendars: CalendarDate[] = [];

  for (const c of ICU_CALENDARS) {
    const p = icuParts(date, c.icu, c.locale);
    const full = fmt(c.locale, c.icu, { year: "numeric", month: "long", day: "numeric", era: c.icu === "japanese" || c.icu === "roc" ? "short" : undefined }).format(date);
    let yearLabel = String(p.year);
    let note: string | undefined;
    let monthLabel = p.monthName;
    let formatted = full;
    if (c.icu === "chinese" || c.icu === "dangi") {
      const z = chineseZodiac(p.relatedYear ?? p.year);
      yearLabel = `${p.relatedYear ?? p.year} (${z.sexagenary})`;
      note = `سال ${z.animalFa} ${z.animalEmoji} ${z.element} · روش: تقویم قمری-شمسی رسمی چین${c.icu === "dangi" ? " (نسخهٔ کره‌ای همان تقویم)" : ""}`;
      monthLabel = cjkMonthFa(p.month, p.leap);
      formatted = `${faNum(p.day)} ${monthLabel} ${faNum(p.relatedYear ?? p.year)}`;
    }
    if (c.icu === "hebrew") {
      monthLabel = HEBREW_MONTHS_FA[p.monthName] ?? p.monthName;
      note = "روش: تقویم قمری-شمسی عبری (محاسبهٔ ICU بر پایهٔ قواعد هلِی)؛ سال از تیشری آغاز می‌شود";
      formatted = `${faNum(p.day)} ${monthLabel} ${faNum(p.year)}`;
    }
    if (c.icu === "islamic-umalqura") {
      note = "روش: تقویم ام‌القورا — حساب نجومی تقویم رسمی عربستان (مبنای رؤیتی نیست)";
    }
    if (c.icu === "islamic-civil") {
      note = "روش: جدولی (تبدیل) — قاعدهٔ ریاضی ثابت ۳۰-ساله؛ با تقویم رؤیتی ممکن است ۱± روز اختلاف داشته باشد";
    }
    if (c.icu === "japanese") yearLabel = `${p.era ?? ""} ${p.year}`.trim();
    if (c.icu === "gregorian" || c.icu === "gregory") {
      // یکدست: «۱۱ اکتبر ۲۰۲۶» — روز، نام فارسی ماه، سال — ارقام فارسی
      calendars.push({ id: c.id, name: c.name, nameEn: c.nameEn, group: c.group, year: String(g.y), month: GREGORIAN_MONTHS_FA[g.m - 1], monthNumber: g.m, day: g.d, formatted: `${faNum(g.d)} ${GREGORIAN_MONTHS_FA[g.m - 1]} ${faNum(g.y)}`, note: "روش: تقویم گرگوری (مبنای بین‌المللی)" });
      continue;
    }
    if (c.icu === "persian") {
      calendars.push({ id: c.id, name: c.name, nameEn: c.nameEn, group: c.group, year: String(p.year), month: JALALI_MONTHS[p.month - 1], monthNumber: p.month, day: p.day, formatted: `${faNum(p.day)} ${JALALI_MONTHS[p.month - 1]} ${faNum(p.year)}`, note: `سال ${persianAnimalYear(p.year)} · روش: تقویم جلالی (دقیق‌ترین گاه‌شماری خورشیدی)` });
      continue;
    }
    if (c.icu.startsWith("islamic")) {
      calendars.push({ id: c.id, name: c.name, nameEn: c.nameEn, group: c.group, year: String(p.year), month: HIJRI_MONTHS[p.month - 1], monthNumber: p.month, day: p.day, formatted: `${faNum(p.day)} ${HIJRI_MONTHS[p.month - 1]} ${faNum(p.year)}`, note });
      continue;
    }
    calendars.push({ id: c.id, name: c.name, nameEn: c.nameEn, group: c.group, year: yearLabel, month: monthLabel, monthNumber: p.month, day: p.day, formatted, note });
  }

  // Regional / era-based calendars
  const push = (cd: CalendarDate) => calendars.push(cd);
  const jm = jalali.month;
  push({ id: "kurdish", name: "کردی", nameEn: "Kurdish", group: "regional", year: String(jalali.year + 1321), month: JALALI_MONTHS[jm - 1], monthNumber: jm, day: jalali.day, formatted: `${jalali.day} ${JALALI_MONTHS[jm - 1]} ${jalali.year + 1321}`, note: "مبدأ: فتح نینوا ۶۱۲ پ.م" });
  const zr = zoroastrianFasli(jalali);
  push({ id: "zoroastrian", name: "زرتشتی (فصلی، یزدگردی)", nameEn: "Zoroastrian Fasli", group: "religious", year: String(zr.year), month: zr.month, monthNumber: zr.monthNumber, day: zr.day, formatted: `روز ${zr.dayName}، ${zr.day} ${zr.month} ${zr.year} یزدگردی`, note: `نام روز: ${zr.dayName}` });
  const bh = bahai(jalali, g);
  push({ id: "bahai", name: "بدیع (بهائی)", nameEn: "Badíʿ (Baháʼí)", group: "religious", year: String(bh.year), month: bh.month, monthNumber: bh.monthNumber, day: bh.day, formatted: `${bh.day} ${bh.month} ${bh.year} بدیع` });
  const afghanMonths = ["حمل", "ثور", "جوزا", "سرطان", "اسد", "سنبله", "میزان", "عقرب", "قوس", "جدی", "دلو", "حوت"];
  push({ id: "afghan", name: "هجری شمسی (افغانستان)", nameEn: "Solar Hijri (Afghan)", group: "regional", year: String(jalali.year), month: afghanMonths[jm - 1], monthNumber: jm, day: jalali.day, formatted: `${jalali.day} ${afghanMonths[jm - 1]} ${jalali.year}` });
  // شاهنشاهی (شاهی/کوروشی): مبدأ تاجگذاری کوروش بزرگ ۵۵۹ پ.م؛ سال = جلالی + ۱۱۸۰ (در ۱۳۵۵ رسماً جایگزین جلالی شد)
  // نام ماه‌های شاهنشاهی = نام‌های کهن «گان» (فروردینگان … اسفندگان)
  push({ id: "shahanshahi", name: "شاهنشاهی (شاهی/کوروشی) — تاریخی (منسوخ از ۱۳۵۷)", nameEn: "Shahanshahi (Imperial) — historical", group: "historical-iran", year: String(jalaliToShahanshahiYear(jalali.year)), month: JALALI_MONTH_TITLES[jm - 1], monthNumber: jm, day: jalali.day, formatted: `${faNum(jalali.day)} ${JALALI_MONTH_TITLES[jm - 1]} ${faNum(jalaliToShahanshahiYear(jalali.year))}`, note: "تاریخی (منسوخ از ۱۳۵۷) · مبدأ: تاجگذاری کوروش ۵۵۹ پ.م — سال = شمسی + ۱۱۸۰ · ماه‌ها با نام کهن «گان»" });
  push({ id: "vikram", name: "ویکرام سَموَت (هند/نپال)", nameEn: "Vikram Samvat", group: "regional", year: String(g.y + (g.m >= 4 ? 57 : 56)), month: "—", monthNumber: 0, day: g.d, formatted: `سال ${g.y + (g.m >= 4 ? 57 : 56)} ویکرام سموت`, note: "تقریبی" });
  push({ id: "bengali", name: "بنگالی", nameEn: "Bengali", group: "regional", year: String(g.y - (g.m > 4 || (g.m === 4 && g.d >= 14) ? 593 : 594)), month: "—", monthNumber: 0, day: g.d, formatted: `سال ${g.y - (g.m > 4 || (g.m === 4 && g.d >= 14) ? 593 : 594)} بنگابدا`, note: "تقریبی" });
  push({ id: "berber", name: "آمازیغی (بربر)", nameEn: "Berber", group: "regional", year: String(g.y + (g.m > 1 || g.d >= 12 ? 950 : 949)), month: "—", monthNumber: 0, day: g.d, formatted: `سال ${g.y + (g.m > 1 || g.d >= 12 ? 950 : 949)} آمازیغی` });
  push({ id: "assyrian", name: "آشوری", nameEn: "Assyrian", group: "regional", year: String(g.y + (g.m >= 4 ? 4750 : 4749)), month: "—", monthNumber: 0, day: g.d, formatted: `سال ${g.y + (g.m >= 4 ? 4750 : 4749)} آشوری` });
  push({ id: "dangun", name: "دانگون (کره)", nameEn: "Dangun Era", group: "regional", year: String(g.y + 2333), month: GREGORIAN_MONTHS_FA[g.m - 1], monthNumber: g.m, day: g.d, formatted: `${faNum(g.d)} ${GREGORIAN_MONTHS_FA[g.m - 1]} ${faNum(g.y + 2333)}` });
  push({ id: "juche", name: "جوچه (کره شمالی)", nameEn: "Juche", group: "regional", year: String(g.y - 1911), month: GREGORIAN_MONTHS_FA[g.m - 1], monthNumber: g.m, day: g.d, formatted: `${faNum(g.d)} ${GREGORIAN_MONTHS_FA[g.m - 1]} جوچه ${faNum(g.y - 1911)}` });

  // Ancient
  push({ id: "julian", name: "ژولینی (یولیانی)", nameEn: "Julian", group: "ancient", year: String(julian.y), month: GREGORIAN_MONTHS_FA[julian.m - 1], monthNumber: julian.m, day: julian.d, formatted: `${faNum(julian.d)} ${GREGORIAN_MONTHS_FA[julian.m - 1]} ${faNum(julian.y)}`, note: "تقویم قدیمی اروپا تا ۱۵۸۲ (هنوز در کلیسای ارتدکس)" });
  const rm = roman(julian);
  push({ id: "roman", name: "رومی (AUC)", nameEn: "Roman (Ab Urbe Condita)", group: "ancient", year: `${rm.auc} (${rm.aucRoman})`, month: ROMAN_MONTHS[julian.m - 1], monthNumber: julian.m, day: julian.d, formatted: rm.text, note: `سال ${rm.aucRoman} از بنای شهر روم` });
  const my = mayan(jdn);
  push({ id: "mayan", name: "مایا (شمارش بلند)", nameEn: "Maya Long Count", group: "ancient", year: my.longCount, month: my.haab, monthNumber: 0, day: 0, formatted: `${my.longCount} · ${my.tzolkin} · ${my.haab}`, note: `تزولکین: ${my.tzolkin} — هاب: ${my.haab}` });
  const eg = egyptian(jdn);
  push({ id: "egyptian", name: "مصر باستان (مدنی)", nameEn: "Ancient Egyptian Civil", group: "ancient", year: String(eg.year), month: eg.monthFa, monthNumber: eg.monthNumber, day: eg.day, formatted: `${eg.day} ${eg.month} ${eg.year}`, note: "دوره نبونصر — سال ۳۶۵ روزه سرگردان" });
  const fr = frenchRepublican(jdn);
  if (fr) push({ id: "french", name: "جمهوری فرانسه", nameEn: "French Republican", group: "ancient", year: `${toRomanNumeral(fr.year)} (${fr.year})`, month: fr.monthFa, monthNumber: fr.monthNumber, day: fr.day, formatted: `${fr.weekday ? fr.weekday + ", " : ""}${fr.day} ${fr.month} An ${toRomanNumeral(fr.year)}`, note: "۱۷۹۳–۱۸۰۵ در فرانسه استفاده می‌شد" });
  const ar = armenian(jdn);
  push({ id: "armenian", name: "ارمنی باستان", nameEn: "Ancient Armenian", group: "ancient", year: String(ar.year), month: ar.month, monthNumber: ar.monthNumber, day: ar.day, formatted: `${ar.day} ${ar.month} ${ar.year}`, note: "مبدأ ۵۵۲ میلادی" });
  push({ id: "byzantine", name: "بیزانسی (آفرینش جهان)", nameEn: "Byzantine Anno Mundi", group: "ancient", year: String(julian.y + (julian.m >= 9 ? 5509 : 5508)), month: GREGORIAN_MONTHS_FA[julian.m - 1], monthNumber: julian.m, day: julian.d, formatted: `${faNum(julian.d)} ${GREGORIAN_MONTHS_FA[julian.m - 1]} ${faNum(julian.y + (julian.m >= 9 ? 5509 : 5508))} AM`, note: "سال از ۱ سپتامبر آغاز می‌شود" });
  push({ id: "seleucid", name: "سلوکی", nameEn: "Seleucid Era", group: "ancient", year: String(g.y + (g.m >= 10 ? 312 : 311)), month: GREGORIAN_MONTHS_FA[g.m - 1], monthNumber: g.m, day: g.d, formatted: `سال ${faNum(g.y + (g.m >= 10 ? 312 : 311))} سلوکی`, note: "مبدأ ۳۱۲ پ.م، مقدونی" });
  push({ id: "holocene", name: "هولوسن (عصر انسان)", nameEn: "Holocene Era", group: "ancient", year: String(g.y + 10000), month: GREGORIAN_MONTHS_FA[g.m - 1], monthNumber: g.m, day: g.d, formatted: `${faNum(g.d)} ${GREGORIAN_MONTHS_FA[g.m - 1]} ${faNum(g.y + 10000)} HE` });
  const dc = discordian(g);
  push({ id: "discordian", name: "دیسکوردین", nameEn: "Discordian", group: "ancient", year: String(dc.year), month: "—", monthNumber: 0, day: g.d, formatted: dc.text, note: "تقویم طنزآمیز ۱۹۶۳" });

  // Technical
  const unix = Math.floor(Date.UTC(g.y, g.m - 1, g.d) / 1000);
  push({ id: "jdn", name: "روز ژولینی (JDN)", nameEn: "Julian Day Number", group: "technical", year: String(jdn), month: "—", monthNumber: 0, day: 0, formatted: `JD ${jdn}`, note: `MJD ${jdn - 2400001}` });
  push({ id: "unix", name: "یونیکس", nameEn: "Unix Time", group: "technical", year: String(unix), month: "—", monthNumber: 0, day: 0, formatted: `${unix}`, note: "ثانیه از ۱ ژانویه ۱۹۷۰" });
  push({ id: "ratadie", name: "راتا دیه", nameEn: "Rata Die", group: "technical", year: String(jdn - 1721425), month: "—", monthNumber: 0, day: 0, formatted: `RD ${jdn - 1721425}` });
  push({ id: "stardate", name: "استاردیت (پیشتازان فضا)", nameEn: "Stardate", group: "technical", year: stardate(g), month: "—", monthNumber: 0, day: 0, formatted: `Stardate ${stardate(g)}`, note: "قرارداد سال.روزِ سال" });

  return {
    gregorian: g,
    iso: ymdToString(g),
    jdn,
    weekday,
    weekdayFa: WEEKDAYS_FA[weekday],
    weekdayEn: WEEKDAYS_EN[weekday],
    dayOfYear: dayOfYear(g),
    weekNumber: isoWeekNumber(g),
    jalali,
    hijri,
    hebrew,
    chinese,
    calendars,
    zodiac: {
      chinese: chineseZodiac(chinese.relatedYear ?? chinese.year),
      persianAnimal: persianAnimalYear(jalali.year),
      western: westernZodiac(g.m, g.d),
    },
  };
}

// ---------- Month grid for any ICU calendar ----------
export interface GridCell {
  iso: string;
  gregorian: Ymd;
  day: number; // day in the grid calendar
  gregDay: number;
  jalaliDay: number;
  hijriDay: number;
  weekday: number;
  inMonth: boolean;
  isToday: boolean;
}

export interface MonthGrid {
  calendar: string;
  year: number;
  month: number;
  monthName: string;
  yearLabel: string;
  firstIso: string;
  lastIso: string;
  prevIso: string;
  nextIso: string;
  cells: GridCell[];
  weekStart: number; // 6 = Saturday, 0 = Sunday, 1 = Monday
}

export function buildMonthGrid(anchor: Ymd, calendarId: string, todayIso: string): MonthGrid {
  // شاهنشاهی ساختار ماه‌های جلالی را دارد؛ فقط شمارش سال فرق می‌کند (جلالی + ۱۱۸۰)
  const structureId = calendarId === "shahanshahi" ? "persian" : calendarId;
  const icu = ICU_CALENDARS.find((c) => c.id === structureId)?.icu ?? "gregory";
  const locale = ICU_CALENDARS.find((c) => c.id === structureId)?.locale ?? "en";
  const ref = icuParts(toUTCDate(anchor), icu, locale);
  // walk back to first day of month
  let first = anchor;
  for (let i = 0; i < 40; i++) {
    const prev = addDays(first, -1);
    const p = icuParts(toUTCDate(prev), icu, locale);
    if (p.month !== ref.month || p.year !== ref.year || !!p.leap !== !!ref.leap) break;
    first = prev;
  }
  let last = anchor;
  for (let i = 0; i < 40; i++) {
    const next = addDays(last, 1);
    const p = icuParts(toUTCDate(next), icu, locale);
    if (p.month !== ref.month || p.year !== ref.year || !!p.leap !== !!ref.leap) break;
    last = next;
  }
  const weekStart = structureId === "persian" || calendarId === "shahanshahi" || icu.startsWith("islamic") || calendarId === "hebrew" ? 6 : calendarId === "gregorian" ? 1 : 0;
  const firstDate = toUTCDate(first);
  const lead = (firstDate.getUTCDay() - weekStart + 7) % 7;
  const start = addDays(first, -lead);
  const totalDays = Math.round((toUTCDate(last).getTime() - toUTCDate(first).getTime()) / 86400000) + 1;
  const cellsCount = Math.ceil((lead + totalDays) / 7) * 7;
  const cells: GridCell[] = [];
  for (let i = 0; i < cellsCount; i++) {
    const g = addDays(start, i);
    const d = toUTCDate(g);
    const p = icuParts(d, icu, locale);
    const j = icuParts(d, "persian", "fa");
    const h = icuParts(d, "islamic-umalqura", "ar");
    const iso = ymdToString(g);
    cells.push({
      iso,
      gregorian: g,
      day: p.day,
      gregDay: g.d,
      jalaliDay: j.day,
      hijriDay: h.day,
      weekday: d.getUTCDay(),
      inMonth: p.month === ref.month && p.year === ref.year && !!p.leap === !!ref.leap,
      isToday: iso === todayIso,
    });
  }
  let monthName = ref.leap ? `${ref.monthName} (کبیسه)` : ref.monthName;
  if (calendarId === "persian") monthName = JALALI_MONTHS[ref.month - 1];
  else if (calendarId === "shahanshahi") monthName = JALALI_MONTH_TITLES[ref.month - 1];
  else if (icu.startsWith("islamic")) monthName = HIJRI_MONTHS[ref.month - 1];
  else if (calendarId === "gregorian") monthName = GREGORIAN_MONTHS_FA[ref.month - 1];
  else if (icu === "hebrew") monthName = HEBREW_MONTHS_FA[ref.monthName] ?? ref.monthName;
  else if (icu === "chinese" || icu === "dangi") monthName = cjkMonthFa(ref.month, ref.leap);
  let yearLabel = String(ref.year);
  if (calendarId === "shahanshahi") yearLabel = String(jalaliToShahanshahiYear(ref.year));
  if (icu === "chinese" || icu === "dangi") yearLabel = `${ref.relatedYear ?? ref.year} · ${chineseZodiac(ref.relatedYear ?? ref.year).animalFa}`;
  if (icu === "japanese") yearLabel = `${ref.era ?? ""} ${ref.year}`;
  return {
    calendar: calendarId,
    year: ref.year,
    month: ref.month,
    monthName,
    yearLabel,
    firstIso: ymdToString(first),
    lastIso: ymdToString(last),
    prevIso: ymdToString(addDays(first, -1)),
    nextIso: ymdToString(addDays(last, 1)),
    cells,
    weekStart,
  };
}

/** آفست سال تقویم‌های غیر-ICU برای تبدیل معکوس */
export const EXTRA_YEAR_OFFSETS: Record<string, number> = {
  shahanshahi: SHAHANSHAHI_YEAR_OFFSET, // سال شاهنشاهی = جلالی + ۱۱۸۰
};

/** تقویم‌هایی که نمای ماهانهٔ گرید (تب تقویم) از آن‌ها پشتیبانی می‌کند — ICU + شاهنشاهی */
export const GRID_CALENDAR_IDS: string[] = [
  ...ICU_CALENDARS.map((c) => c.id).filter((id) => id !== "ethioaa"),
  "shahanshahi",
];

/** خلاصهٔ یک تاریخ ISO در هر تقویم: روز/شمارهٔ ماه/نام ماه/سال/برچسب سال — برای داشبورد و رابط کاربری */
export function describeIso(calendarId: string, iso: string): {
  day: number;
  month: number;
  monthName: string;
  year: number;
  yearLabel: string;
} {
  const structureId = calendarId === "shahanshahi" ? "persian" : calendarId;
  const info = ICU_CALENDARS.find((c) => c.id === structureId);
  const icu = info?.icu ?? "gregory";
  const ymd = parseYmd(iso) ?? { y: 1970, m: 1, d: 1 };
  const p = icuParts(toUTCDate(ymd), icu, info?.locale ?? "en");
  let monthName = p.monthName;
  // نام ماه شاهنشاهی = نام‌های کهن «گان» (فروردینگان، شهریورگان، …) — شمسی = نام رایج
  if (calendarId === "persian") monthName = JALALI_MONTHS[p.month - 1];
  else if (calendarId === "shahanshahi") monthName = JALALI_MONTH_TITLES[p.month - 1];
  else if (icu.startsWith("islamic")) monthName = HIJRI_MONTHS[p.month - 1];
  else if (calendarId === "gregorian") monthName = GREGORIAN_MONTHS_FA[p.month - 1];
  else if (icu === "hebrew") monthName = HEBREW_MONTHS_FA[p.monthName] ?? p.monthName;
  else if (icu === "chinese" || icu === "dangi") monthName = cjkMonthFa(p.month, p.leap);
  let yearLabel = String(p.year);
  if (calendarId === "shahanshahi") yearLabel = String(jalaliToShahanshahiYear(p.year));
  if (icu === "chinese" || icu === "dangi") yearLabel = `${p.relatedYear ?? p.year} · ${chineseZodiac(p.relatedYear ?? p.year).animalFa}`;
  return { day: p.day, month: p.month, monthName, year: p.year, yearLabel };
}

/** Inverse conversion: find the Gregorian date for (y, m, d) in a given calendar by iterative search. */
export function fromCalendar(calendarId: string, y: number, m: number, d: number): Ymd | null {
  if (calendarId === "gregorian") return { y, m, d };
  // تقویم‌های غیر-ICU با آفست سال شناخته‌شده → به تقویم پایه نگاشت می‌شوند
  const offset = EXTRA_YEAR_OFFSETS[calendarId];
  if (offset !== undefined) {
    const base = calendarId === "shahanshahi" ? "persian" : calendarId;
    return fromCalendar(base, y - offset, m, d);
  }
  const icu = ICU_CALENDARS.find((c) => c.id === calendarId)?.icu;
  if (!icu) return null;
  const yearOffsets: Record<string, number> = {
    persian: 621, hebrew: -3761, chinese: 0, dangi: 0, japanese: 2018, buddhist: -543, roc: 1911,
    indian: 78, coptic: 283, ethiopic: 7, ethioaa: -5493,
  };
  let guess: Ymd;
  if (icu.startsWith("islamic")) {
    const gy = Math.floor(y * 0.970224 + 621.57);
    guess = { y: gy, m: Math.min(12, Math.max(1, m)), d: 1 };
  } else if (icu === "japanese") {
    guess = { y: y + 2018, m, d: Math.min(d, 28) }; // Reiwa assumption; corrected by iteration below
  } else {
    guess = { y: y + (yearOffsets[calendarId] ?? 0), m: Math.min(12, m), d: Math.min(d, 28) };
  }
  // Binary search on days: (year, month, day) keys are monotonic in time for every calendar.
  const keyOf = (g: Ymd): number => {
    const p = icuParts(toUTCDate(g), icu, "en");
    const py = icu === "chinese" || icu === "dangi" ? (p.relatedYear ?? p.year) : p.year;
    return py * 10000 + (p.month + (p.leap ? 0.5 : 0)) * 100 + p.day;
  };
  const target = y * 10000 + m * 100 + d;
  const base = gregorianToJDN(guess);
  let lo = base - 900;
  let hi = base + 900;
  const fromJdn = (jdn: number): Ymd => addDays(guess, jdn - base);
  // expand window if needed
  for (let i = 0; i < 6 && keyOf(fromJdn(lo)) > target; i++) lo -= 3000;
  for (let i = 0; i < 6 && keyOf(fromJdn(hi)) < target; i++) hi += 3000;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (keyOf(fromJdn(mid)) < target) lo = mid + 1;
    else hi = mid;
  }
  const result = fromJdn(lo);
  return keyOf(result) === target ? result : null;
}

export function todayYmd(): Ymd {
  // «امروز» مرجع کل سایت بر پایهٔ منطقهٔ زمانی تهران است (پیش‌فرض بدون DST —
  // تهران از ۱۴۰۱ ساعت تابستانی ندارد) تا نیمه‌شبِ ایران تاریخ سایت را همان
  // لحظه عوض کند، نه ۳:۳۰ ساعت بعد (رفع باگ «۱۹ مهر در ساعت ۰:۰۵ بامداد ۲۰ مهر»).
  // محاسبهٔ نمایشی همیشه سمت کلاینت هم انجام می‌شود (calendar-context → useTodayIso)
  // تا ساعت اشتباه سرور هرگز تاریخ نمایش را خراب نکند.
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day") };
}

/** ISO («YYYY-MM-DD») امروز بر پایهٔ تهران — مرجع واحد برای گرید، داشبورد، ساعت و رویدادها */
export function todayIsoUtc(): string {
  return ymdToString(todayYmd());
}

/**
 * ISO امروز تهران از یک لحظهٔ مشخص (برای سمت کلاینت با Date مرورگر کاربر).
 * برخلاف زمان سرور، ساعتِ دستگاه کاربر ملاک نمایش است.
 */
export function clientTodayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return `${get("year")}-${String(get("month")).padStart(2, "0")}-${String(get("day")).padStart(2, "0")}`;
}

/** میلی‌ثانیه تا نیمه‌شب بعدی تهران (برای تایمر تغییر خودکار «امروز») */
export function msToNextTehranMidnight(now: Date = new Date()): number {
  // «امروز تهران» → نیمه‌شب بعدی = ۰۰:۰۰ تهران فردا
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tehran", hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const secOfDay = (get("hour") % 24) * 3600 + get("minute") * 60 + get("second");
  return 86400_000 - secOfDay * 1000;
}

/* =======================================================================
 * تقویم اصلی سایت — اصل ۱ و ۳
 * حالت سراسری فقط یکی از این سه است؛ نمایش = تاریخ اصلی (بزرگ) + دو تقویم
 * دیگر (کوچک) همیشه بر پایهٔ همان ISO میلادی.
 * ======================================================================= */

export const PRIMARY_CALENDAR_IDS = ["persian", "shahanshahi", "gregorian"] as const;
export type PrimaryCalendarId = (typeof PRIMARY_CALENDAR_IDS)[number];

export function isPrimaryCalendarId(v: unknown): v is PrimaryCalendarId {
  return typeof v === "string" && (PRIMARY_CALENDAR_IDS as readonly string[]).includes(v);
}

export const PRIMARY_CALENDAR_OPTIONS: { id: PrimaryCalendarId; name: string; nameEn: string }[] = [
  { id: "persian", name: "هجری شمسی (جلالی)", nameEn: "Solar Hijri (Jalali)" },
  { id: "shahanshahi", name: "شاهنشاهی (کوروشی) 👑 — تاریخی (منسوخ از ۱۳۵۷)", nameEn: "Shahanshahi (Imperial) — historical, obsolete since 1978" },
  { id: "gregorian", name: "میلادی (گرگوری)", nameEn: "Gregorian" },
];

export interface DualDateLine {
  id: string;
  /** برچسب فارسی کوچک: «شاهنشاهی»، «شمسی»، «میلادی» */
  label: string;
  /** متن کامل: «۱۴ شهریور ۲۵۸۳» یا «۶ سپتامبر ۲۰۲۶» */
  text: string;
}

export interface DualDateView {
  iso: string;
  /** متن اصلی بزرگ: «۱۴ شهریور ۱۴۰۳» */
  primaryText: string;
  /** «۱۴ شهریور» — برای جاهای کم‌ارتفاع (کارت، سلول) */
  primaryDayMonth: string;
  /** فقط سال اصلی به‌صورت فارسی */
  primaryYearText: string;
  /** دو تقویم فرعی (متن کوچک) */
  subs: DualDateLine[];
  /** عدد کوچکِ سلول گرید: روزِ تقویم فرعی اصلی */
  cellSubDay: number;
  /** برچسب عدد کوچک سلول برای راهنمای زیر گرید */
  cellSubLabel: string;
}

/**
 * نمایش دوگانهٔ یک روز — اصل ۳:
 * شمسی → بزرگ: «۱۴ شهریور ۱۴۰۳» · کوچک: شاهنشاهی (۲۵۸۳) + میلادی
 * شاهنشاهی → بزرگ: «۱۴ شهریور ۲۵۸۳» · کوچک: شمسی (۱۴۰۳) + میلادی
 * میلادی → بزرگ: «۶ سپتامبر ۲۰۲۶» · کوچک: شمسی + شاهنشاهی
 */
export function formatDualDate(primary: PrimaryCalendarId, iso: string): DualDateView {
  const j = describeIso("persian", iso);
  const g = describeIso("gregorian", iso);
  // نام ماه شاهنشاهی همیشه با نام‌های کهن «گان» است (شهریورگان ۲۵۸۵) — شمسی با نام رایج (شهریور ۱۴۰۵)
  const sMonth = JALALI_MONTH_TITLES[(j.month - 1 + 12) % 12];
  const jText = `${faNum(j.day)} ${j.monthName} ${faNum(j.year)}`;
  const sYear = jalaliToShahanshahiYear(j.year);
  const sText = `${faNum(j.day)} ${sMonth} ${faNum(sYear)}`;
  const gText = `${faNum(g.day)} ${g.monthName} ${faNum(g.year)}`;
  if (primary === "persian") {
    return {
      iso,
      primaryText: jText,
      primaryDayMonth: `${faNum(j.day)} ${j.monthName}`,
      primaryYearText: faNum(j.year),
      subs: [
        { id: "shahanshahi", label: "شاهنشاهی", text: sText },
        { id: "gregorian", label: "میلادی", text: gText },
      ],
      cellSubDay: g.day,
      cellSubLabel: "میلادی",
    };
  }
  if (primary === "shahanshahi") {
    return {
      iso,
      primaryText: sText,
      primaryDayMonth: `${faNum(j.day)} ${sMonth}`,
      primaryYearText: faNum(sYear),
      subs: [
        { id: "persian", label: "شمسی", text: jText },
        { id: "gregorian", label: "میلادی", text: gText },
      ],
      cellSubDay: g.day,
      cellSubLabel: "میلادی",
    };
  }
  return {
    iso,
    primaryText: gText,
    primaryDayMonth: `${faNum(g.day)} ${g.monthName}`,
    primaryYearText: faNum(g.year),
    subs: [
      { id: "persian", label: "شمسی", text: jText },
      { id: "shahanshahi", label: "شاهنشاهی", text: sText },
    ],
    // روزِ شمسی و شاهنشاهی در هر سلول یکی است (فقط سال +۱۱۸۰ فرق دارد)
    cellSubDay: j.day,
    cellSubLabel: "شمسی / شاهنشاهی (روز یکسان)",
  };
}

export interface DualMonthView {
  /** «شهریور ۱۴۰۳» یا «شهریور ۲۵۸۳» یا «سپتامبر ۲۰۲۶» */
  primaryText: string;
  /** خط کوچک هدر: دو تقویم دیگر برای این ماه (از روز اول ماه) */
  subs: DualDateLine[];
}

/** نمایش دوگانهٔ سطح ماه برای هدر گرید — مبنای مقایسه، روز اول ماه است */
export function formatDualMonth(primary: PrimaryCalendarId, isoInMonth: string): DualMonthView {
  const j = describeIso("persian", isoInMonth);
  const g = describeIso("gregorian", isoInMonth);
  const sYear = jalaliToShahanshahiYear(j.year);
  // نام ماه شاهنشاهی = نام‌های کهن «گان» — نام ماه شمسی = نام رایج
  const sMonth = JALALI_MONTH_TITLES[(j.month - 1 + 12) % 12];
  if (primary === "persian") {
    return {
      primaryText: `${j.monthName} ${faNum(j.year)}`,
      subs: [
        { id: "shahanshahi", label: "شاهنشاهی (تاریخی)", text: `${sMonth} ${faNum(sYear)}` },
        { id: "gregorian", label: "میلادی", text: `${GREGORIAN_MONTHS_FA[g.month - 1]} ${faNum(g.year)}` },
      ],
    };
  }
  if (primary === "shahanshahi") {
    return {
      primaryText: `${sMonth} ${faNum(sYear)}`,
      subs: [
        { id: "persian", label: "شمسی", text: `${j.monthName} ${faNum(j.year)}` },
        { id: "gregorian", label: "میلادی", text: `${GREGORIAN_MONTHS_FA[g.month - 1]} ${faNum(g.year)}` },
      ],
    };
  }
  return {
    primaryText: `${GREGORIAN_MONTHS_FA[g.month - 1]} ${faNum(g.year)}`,
    subs: [
      { id: "persian", label: "شمسی", text: `${j.monthName} ${faNum(j.year)}` },
      { id: "shahanshahi", label: "شاهنشاهی (تاریخی)", text: `${sMonth} ${faNum(sYear)}` },
    ],
  };
}

/**
 * بازهٔ میلادیِ ماه جاری — عنوان دو-ماهه وقتی ماهِ تقویم اصلی دو ماه میلادی را می‌پوشاند:
 * «سپتامبر–اکتبر ۲۰۲۶» یا در عبور از سال: «دسامبر ۲۰۲۶–ژانویه ۲۰۲۷»؛ در حالت تک‌ماهه: «اکتبر ۲۰۲۶»
 */
export function gregorianSpanText(firstIso: string, lastIso: string): string {
  const a = parseYmd(firstIso);
  const b = parseYmd(lastIso);
  if (!a || !b) return "";
  const mA = GREGORIAN_MONTHS_FA[a.m - 1];
  const mB = GREGORIAN_MONTHS_FA[b.m - 1];
  if (a.y === b.y && a.m === b.m) return `${mA} ${faNum(a.y)}`;
  if (a.y === b.y) return `${mA}–${mB} ${faNum(a.y)}`;
  return `${mA} ${faNum(a.y)}–${mB} ${faNum(b.y)}`;
}
