/**
 * تقویم رسمی ایران — از فایل data/holidays-ir-1405.json
 * (استخراج‌شده مستقیماً از time.ir — «منبع کنترل» طبق مشخصات؛ اسکریپت: scripts/build-holidays-ir.ts)
 *
 * فراهم می‌کند:
 *  1) تعطیلات رسمی و مناسبت‌های ایران ۱۴۰۵ (با پرچم تعطیل رسمی)
 *  2) تاریخ هجری قمری «رسمی ایران» برای هر روز (رؤیتی — همان مبنای تعطیلات رسمی)
 *     → ردیف «ایران (رسمی)» در کنار ام‌القورا/جدولی
 *
 * تاریخ‌های خارج از بازهٔ فایل → null (تماس‌گیرنده برچسب «تقریبی» می‌زند).
 * فایل server-only است (حجم ~۱۴۰KB) و هرگز به باندل کلاینت نمی‌رود.
 */
import raw from "@/data/holidays-ir-1405.json";
import { isHistoricalEventTitle } from "@/lib/occasion-categories";

export interface IranDayData {
  gy: string;
  hijri: { y: number; m: number; d: number } | null;
  occ: { t: string; h: number }[];
}

interface IranJson {
  meta: {
    source: string;
    sourceUrl: string;
    year: number;
    extractedAt: string;
    daysFetched: number;
    hijriDays: number;
    officialHolidayDays: number;
    note: string;
  };
  days: Record<string, IranDayData>;
}

const data = raw as IranJson;

/** نمایهٔ سریع بر پایهٔ ISO میلادی: "2026-10-12" → دادهٔ روز */
const byIso = new Map<string, IranDayData>();
for (const [key, d] of Object.entries(data.days)) {
  byIso.set(d.gy, d);
}

export const IRAN_CAL_META = data.meta;

/** بازهٔ پوشش داده‌شده (ISO میلادی) — بیرون این بازه «تقریبی» می‌شماریم */
export function iranCoverage(): { from: string | null; to: string | null } {
  let from: string | null = null;
  let to: string | null = null;
  for (const iso of byIso.keys()) {
    if (!from || iso < from) from = iso;
    if (!to || iso > to) to = iso;
  }
  return { from, to };
}

/** دادهٔ رسمی ایران برای یک تاریخ ISO میلادی (یا null اگر بیرون از بازهٔ فایل است) */
export function iranDay(iso: string): IranDayData | null {
  return byIso.get(iso) ?? null;
}

/** هجری قمری رسمی ایران (رؤیتی) برای یک تاریخ ISO — یا null */
export function iranHijri(iso: string): { y: number; m: number; d: number } | null {
  return byIso.get(iso)?.hijri ?? null;
}

/** عنوان‌های تعطیل رسمی ایران برای یک تاریخ ISO */
export function iranHolidays(iso: string): string[] {
  const d = byIso.get(iso);
  return d ? d.occ.filter((o) => o.h === 1).map((o) => o.t) : [];
}

/** همهٔ مناسبت‌های ثبت‌شدهٔ time.ir برای این روز (تعطیل + غیرتعطیل) */
export function iranOccasions(iso: string): { title: string; holiday: boolean }[] {
  const d = byIso.get(iso);
  return d ? d.occ.map((o) => ({ title: o.t, holiday: o.h === 1 })) : [];
}

export interface SyntheticOccasionRow {
  id: number;
  title: string;
  titleEn: string | null;
  description: string | null;
  type: string;
  region: string;
  emoji: string | null;
  calendar: string;
  sourceRef: string | null;
  isoDate: string;
}

/** ردیف‌های سینتتیک مناسبت برای ادغام در خروجی APIهای روز/ماه (بدون نوشتن در DB) */
export function iranOccasionRows(iso: string, idBase: number): SyntheticOccasionRow[] {
  return iranOccasions(iso).map((o, i) => {
    // بخش ۱۰: رویدادهای تاریخی (زادروز/درگذشت/حمله/…) جدا از مناسبت‌ها برچسب می‌خورند
    const historical = isHistoricalEventTitle(o.title);
    return {
      id: idBase - i, // شناسهٔ منفی تا با ردیف‌های DB تداخل نکند
      title: o.title,
      titleEn: null,
      description: null,
      type: o.holiday ? "holiday" : historical ? "history" : "national",
      region: historical ? "رویداد تاریخی (time.ir)" : "ایران (رسمی)",
      emoji: historical ? "🏛️" : "🇮🇷",
      calendar: "gregorian",
      sourceRef: `time.ir · تقویم رسمی ${data.meta.year}`,
      isoDate: iso,
    };
  });
}
