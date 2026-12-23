"use client";

import { useEffect, useState } from "react";
import { calendarEmoji, formatDualDate } from "@/lib/calendars";
import { useCalendar } from "@/lib/calendar-context";

/**
 * ساعت زندهٔ تهران + تاریخ تقویم اصلی سایت.
 * اصل ۳: بزرگ = تاریخ تقویم اصلی · کوچک = دو تقویم دیگر.
 * بخش ۲ مشخصات: «امروز» از CalendarContext می‌آید — محاسبهٔ سمت کلاینت با
 * Asia/Tehran و تایمر نیمه‌شب (ساعت سرور هیچ نقشی در تاریخ نمایش ندارد).
 */
export default function LiveClock() {
  const { calendar, todayIso } = useCalendar();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!now) return <span className="tnum text-4xl font-black text-ink3">--:--:--</span>;
  const tehran = new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(now);
  const utc = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" }).format(now);
  const ny = new Intl.DateTimeFormat("en-GB", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit" }).format(now);
  const tokyo = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit" }).format(now);
  // «امروز» کلاینت (تهران) — اگر هنوز mount نشده، خالی است و نمایش نمی‌دهیم
  const dual = todayIso ? formatDualDate(calendar, todayIso) : null;
  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex items-baseline gap-2">
        <span className="tnum text-[38px] font-black leading-none tracking-tight text-white">{tehran}</span>
        <span className="text-[11px] font-semibold text-ink3">تهران</span>
      </div>
      {/* بزرگ: تاریخ تقویم اصلی */}
      <span
        className="text-[13px] font-bold text-emerald-300"
        title={dual?.subs.map((s) => `${s.label}: ${s.text}`).join(" · ")}
      >
        {calendarEmoji(calendar) && <span className="me-1">{calendarEmoji(calendar)}</span>}
        {dual ? dual.primaryText : "…"}
      </span>
      {/* کوچک: دو تقویم دیگر */}
      <span className="max-w-full truncate text-[11px] leading-4 text-ink2">
        {dual?.subs.map((s) => `${s.label}: ${s.text}`).join(" · ")}
      </span>
      <span className="divider-h ltr mt-1 w-full pt-2 text-[10.5px] leading-4 text-ink3">
        UTC {utc} · NYC {ny} · TYO {tokyo}
      </span>
    </div>
  );
}
