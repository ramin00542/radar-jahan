/**
 * سازندهٔ holidays-ir.json — تعطیلات رسمی و مناسبت‌های ایران سال ۱۴۰۵
 * منبع: time.ir (صفحهٔ رویداد هر روز) — «منبع کنترل» طبق مشخصات کاربر.
 *
 * خروجی: src/data/holidays-ir-1405.json
 *   {
 *     meta: { source, extractedAt, year, note },
 *     days: {
 *       "1405-1-1": {
 *         gy: "2026-03-21",                    // میلادی معادل
 *         hijri: { y: 1447, m: 10, d: 1 },     // قمری رسمی ایران (رؤیتی — از time.ir)
 *         occ: [ { t: "جشن نوروز/جشن سال نو", h: 1 } ]  // h=1 ⇒ تعطیل رسمی
 *       }, ...
 *     }
 *   }
 *
 * اجرا: bun scripts/build-holidays-ir.ts [--resume]
 * کش روزها در scripts/.holidays-cache/ برای ادامهٔ کار پس از قطعی.
 */
import { mkdirSync, existsSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const YEAR = 1405;
const OUT = join(import.meta.dir, "..", "src", "data", "holidays-ir-1405.json");
const CACHE = join(import.meta.dir, ".holidays-cache");

const JALALI_MONTH_LEN = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29]; // ۱۴۰۵ غیرکبیسه (is_leap_year=false از time.ir)

/** تبدیل تاریخ شمسی به میلادی (الگوریتم جلالی استاندارد) */
function jalaliToGregorian(jy: number, jm: number, jd: number): { gy: number; gm: number; gd: number } {
  let gy = jy <= 979 ? 621 : 1600;
  jy -= jy <= 979 ? 0 : 979;
  let days =
    365 * jy + Math.floor(jy / 33) * 8 + Math.floor(((jy % 33) + 3) / 4) +
    78 + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  gy += 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  const cum = [0, 31, leap ? 60 : 59, leap ? 91 : 90, leap ? 121 : 120, leap ? 152 : 151, leap ? 182 : 181, leap ? 213 : 212, leap ? 244 : 243, leap ? 274 : 273, leap ? 305 : 304, leap ? 335 : 334];
  let gm = 0;
  for (let i = 0; i < 12; i++) if (gd > cum[i]) gm = i + 1;
  gd -= cum[gm - 1];
  return { gy, gm, gd };
}

const AR_DIGITS: Record<string, string> = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" };
const arToEn = (s: string) => s.replace(/[٠-٩]/g, (d) => AR_DIGITS[d] ?? d);

function stripTags(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&zwnj;/g, "\u200c")
    .replace(/&laquo;/g, "«")
    .replace(/&raquo;/g, "»")
    .replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(Number(c)))
    .replace(/\s+/g, " ")
    .trim();
}

interface DayOcc {
  t: string;
  h: number;
}
interface DayData {
  gy: string;
  gregFromPage?: string | null;
  hijri: { y: number; m: number; d: number } | null;
  occ: DayOcc[];
}

function parseDayPage(html: string, jm: number, jd: number): DayData | null {
  if (!html.includes("SpecialDayEventList") && !html.includes("تاریخ قمری")) return null;

  // تاریخ قمری رسمی: برچسب و مقدار در <p>های جدا هستند:
  // <p>تاریخ قمری</p><p>١٤٤٧/١٠/٠١</p><p>السبت - ٠١ شوال ١٤٤٧</p>
  let hijri: DayData["hijri"] = null;
  const hi = html.indexOf("تاریخ قمری");
  if (hi !== -1) {
    const hm = /[٠-٩]{3,4}\/[٠-٩]{1,2}\/[٠-٩]{1,2}/.exec(html.slice(hi, hi + 400));
    if (hm) {
      const [y, m, d] = hm[0].split("/").map((x) => Number(arToEn(x)));
      hijri = { y, m, d };
    }
  }
  // تاریخ میلادی معادل — از خود صفحه (کنترل متقابل با محاسبهٔ ما)
  let gregFromPage: string | null = null;
  const gi = html.indexOf("تاریخ میلادی");
  if (gi !== -1) {
    const gm = /\d{4}\/\d{2}\/\d{2}/.exec(html.slice(gi, gi + 400));
    if (gm) gregFromPage = gm[0].split("/").join("-"); // YYYY/MM/DD → YYYY-MM-DD (بدون جابه‌جایی)
  }

  // مناسبت‌ها: <div class="…SpecialDayEventListItem…__root [__holiday]"><div class="…__title">عنوان<span …>[ تاریخ ]</span></div></div>
  const occ: DayOcc[] = [];
  const re = /<div class="([^"›]*SpecialDayEventListItem[^"›]*)"[^>]*>\s*<div class="[^"]*__title[^"]*">([\s\S]*?)<\/div>/g;
  let m: RegExpExecArray | null;
  const seen = new Set<string>();
  while ((m = re.exec(html))) {
    const cls = m[1];
    // حذف span تاریخ «[ ۱ فروردین ]»
    const t = stripTags(m[2].replace(/<span[\s\S]*?<\/span>/g, ""));
    if (!t || t.length < 3 || t.length > 200) continue;
    const key = t;
    if (seen.has(key)) continue;
    seen.add(key);
    occ.push({ t, h: /__holiday/.test(cls) ? 1 : 0 });
  }

  const g = jalaliToGregorian(YEAR, jm, jd);
  const gy = `${g.gy}-${String(g.gm).padStart(2, "0")}-${String(g.gd).padStart(2, "0")}`;
  return { gy, hijri, occ, gregFromPage };
}

async function fetchDay(jm: number, jd: number): Promise<DayData | null> {
  const pad = (n: number) => String(n).padStart(2, "0");
  const url = `https://time.ir/fa/event/list/0/${YEAR}/${pad(jm)}/${pad(jd)}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      const res = await fetch(url, {
        signal: controller.signal,
        redirect: "follow",
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36", "Accept-Language": "fa,en;q=0.8" },
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const html = await res.text();
      const parsed = parseDayPage(html, jm, jd);
      if (parsed) return parsed;
    } catch {
      // retry
    }
    await new Promise((s) => setTimeout(s, 800 + attempt * 1200));
  }
  return null;
}

async function main() {
  const resume = process.argv.includes("--resume");
  mkdirSync(CACHE, { recursive: true });
  mkdirSync(join(import.meta.dir, "..", "src", "data"), { recursive: true });

  const all: Record<string, DayData> = {};
  let cachedCount = 0;
  const tasks: { key: string; jm: number; jd: number }[] = [];
  for (let jm = 1; jm <= 12; jm++) {
    for (let jd = 1; jd <= JALALI_MONTH_LEN[jm - 1]; jd++) {
      tasks.push({ key: `${YEAR}-${jm}-${jd}`, jm, jd });
    }
  }

  if (resume) {
    for (const t of tasks) {
      const p = join(CACHE, `${t.key}.json`);
      if (existsSync(p)) {
        all[t.key] = JSON.parse(readFileSync(p, "utf8"));
        cachedCount++;
      }
    }
  }
  console.log(`total ${tasks.length} days — cached ${cachedCount}, fetching ${tasks.length - cachedCount} …`);

  // استخر با ۵ کارگر + مکث کوتاه (احترام به سرور)
  let index = 0;
  let done = 0;
  let failed = 0;
  const workers = Array.from({ length: 5 }, async () => {
    while (index < tasks.length) {
      const t = tasks[index++];
      if (all[t.key]) {
        done++;
        continue;
      }
      const data = await fetchDay(t.jm, t.jd);
      if (data) {
        all[t.key] = data;
        writeFileSync(join(CACHE, `${t.key}.json`), JSON.stringify(data));
      } else {
        failed++;
        console.warn(`FAIL ${t.key}`);
      }
      done++;
      if (done % 25 === 0) console.log(`progress ${done}/${tasks.length} (failed ${failed})`);
      await new Promise((s) => setTimeout(s, 220));
    }
  });
  await Promise.all(workers);

  const missing = tasks.filter((t) => !all[t.key]).map((t) => t.key);
  const hijriOk = Object.values(all).filter((d) => d.hijri).length;
  const holidayDays = Object.values(all).filter((d) => d.occ.some((o) => o.h === 1)).length;
  const gregMismatch = Object.values(all).filter((d) => d.gregFromPage && d.gregFromPage !== d.gy).length;

  const out = {
    meta: {
      source: "time.ir",
      sourceUrl: `https://time.ir/fa/event/list/0/${YEAR}/{month}/{day}`,
      year: YEAR,
      extractedAt: new Date().toISOString(),
      daysFetched: Object.keys(all).length,
      daysFailed: missing,
      hijriDays: hijriOk,
      officialHolidayDays: holidayDays,
      note:
        "تعطیلات و مناسبت‌های رسمی ایران ۱۴۰۵ مستقیماً از time.ir استخراج شده است. تاریخ‌های قمری (hijri) همان تقویم رسمی ایران (وابسته به رؤیت ماه) است و ممکن است با ام‌القورا/جدولی یک روز اختلاف داشته باشد.",
    },
    days: Object.fromEntries(tasks.filter((t) => all[t.key]).map((t) => [t.key, all[t.key]])),
  };
  writeFileSync(OUT, JSON.stringify(out, null, 0) + "\n");
  console.log(`written ${OUT}`);
  console.log(`days=${Object.keys(all).length} hijriOk=${hijriOk} holidayDays=${holidayDays} gregMismatch=${gregMismatch} failed=${missing.length}`);
  if (hijriOk < 300 || holidayDays < 15) {
    console.error("⚠️ parse looks broken (hijri/holiday counts too low) — NOT deleting cache");
    process.exitCode = 2;
  }
  if (missing.length) console.log("missing:", missing.slice(0, 20).join(", "));
  if (missing.length === 0 && hijriOk >= 300 && holidayDays >= 15) rmSync(CACHE, { recursive: true, force: true });
}

void main();
