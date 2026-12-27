/**
 * آیکون‌های SVG دسته‌های مناسبت — هم‌زبانِ طراحی سایت (بدنهٔ تیره، خطی، currentColor)
 * بخش «استفاده از SVG در طراحی سایت»: به‌جای ایموجی در چیپ‌های دسته، آیکون برداری
 * با viewBox 24، stroke 1.6 و aria-hidden (متنِ برچسب همیشه کنار آیکون است).
 * همهٔ شکل‌ها با primitives ساده ساخته شده‌اند تا در هر مرورگری یکسان رندر شوند.
 */
import type { OccCategoryId } from "@/lib/occasion-categories";
import type { ReactNode } from "react";

const ICONS: Record<OccCategoryId, ReactNode> = {
  // میلادی — تقویم شبکه‌ای
  gregorian: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      <path d="M7.5 13h2M12 13h2M16.5 13h.5M7.5 17h2M12 17h2" />
    </>
  ),
  // شمسی/ایرانی — خورشید
  jalali: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M19.2 4.8l-1.8 1.8M6.6 17.4l-1.8 1.8" />
    </>
  ),
  // قمری و مذهبی — هلال و ستاره
  religious: (
    <>
      <path d="M14.5 3.2A9 9 0 1 0 20.8 15 7.2 7.2 0 0 1 14.5 3.2Z" />
      <path d="M17.5 6.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4Z" />
    </>
  ),
  // شاهنشاهی/ایران باستان — تاج
  shahanshahi: (
    <>
      <path d="M3.5 16.5h17l-1.6-8.5-4.2 3-2.7-5.5-2.7 5.5-4.2-3-1.6 8.5Z" />
      <path d="M5 19.5h14" />
    </>
  ),
  // جهانی — کرهٔ زمین
  global: (
    <>
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="3.6" ry="9" />
      <path d="M3 12h18" />
    </>
  ),
  // کشورها — نشان مکان روی نقشه
  countries: (
    <>
      <path d="M12 21.5s7-5.6 7-11.2A7 7 0 1 0 5 10.3c0 5.6 7 11.2 7 11.2Z" />
      <circle cx="12" cy="10" r="2.6" />
    </>
  ),
  // شهرها و مناطق — آسمان‌خراش‌ها
  cities: (
    <>
      <path d="M3 20.5h18" />
      <rect x="4.5" y="10" width="5.5" height="10.5" />
      <rect x="12" y="4" width="7" height="16.5" />
      <path d="M14.5 7h2M14.5 10h2M14.5 13h2M6.5 13h1.5M6.5 16h1.5" />
    </>
  ),
  // روزهای خاص و عجیب — درخشش
  weird: (
    <>
      <path d="M12 2.5l1.8 6.2 6.2 1.8-6.2 1.8L12 18.5l-1.8-6.2L4 10.5l6.2-1.8L12 2.5Z" />
      <path d="M19 16.5l.7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7.7-2.3Z" />
    </>
  ),
  // ملی — پرچم
  national: (
    <>
      <path d="M5.5 21V3" />
      <path d="M5.5 4h10l-2.2 3.5L15.5 11h-10" />
    </>
  ),
  // جشن‌ها و فستیوال‌ها — خیمه/سیرک
  festivals: (
    <>
      <path d="M3 20.5h18L12 3.5 3 20.5Z" />
      <path d="M12 3.5v17M8 11.5l-3 9M16 11.5l3 9" />
    </>
  ),
  // آگاهی‌بخشی — روبان
  awareness: (
    <>
      <path d="M8.5 3.5c4 3 4 5.5 0 8.5s-4 5.5 0 8.5M15.5 3.5c-4 3-4 5.5 0 8.5s4 5.5 0 8.5" />
      <path d="M8.5 12c1.2.8 2.4 1.2 3.5 1.2S14.3 12.8 15.5 12" />
    </>
  ),
  // تاریخی — ستون‌های بنای تاریخی
  historical: (
    <>
      <path d="M3 4.5h18M3 19.5h18" />
      <rect x="5" y="7" width="3.6" height="12.5" />
      <rect x="15.4" y="7" width="3.6" height="12.5" />
      <path d="M10.2 7h3.6v12.5h-3.6z" />
    </>
  ),
  // علمی و فضایی — موشک
  science: (
    <>
      <path d="M12 2.5c2.6 2 3.8 5.2 3.8 8.4l2.2 4.2-4-1.1-2 3.2-2-3.2-4 1.1 2.2-4.2c0-3.2 1.2-6.4 3.8-8.4Z" />
      <circle cx="12" cy="9" r="1.8" />
      <path d="M12 18v3.5" />
    </>
  ),
  // تعطیلات رسمی — چتر ساحلی
  holiday: (
    <>
      <path d="M3 12.5a9 9 0 0 1 18 0H3Z" />
      <path d="M12 3v2.5M12 12.5V21M8 21h8" />
      <circle cx="18.5" cy="4.5" r="1.6" />
    </>
  ),
  // گیم — دستهٔ بازی
  gaming: (
    <>
      <rect x="2.5" y="8" width="19" height="10.5" rx="5" />
      <path d="M7.5 11v4M5.5 13h4" />
      <circle cx="15.5" cy="12" r="1.1" />
      <circle cx="18" cy="14" r="1.1" />
    </>
  ),
};

export function CategoryIcon({
  id,
  className = "h-4 w-4 shrink-0",
}: {
  id: OccCategoryId;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[id]}
    </svg>
  );
}
