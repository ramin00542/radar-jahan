"use client";

import { useEffect, useState } from "react";
import { faNum, timeAgoFa } from "@/lib/format";

const TEHRAN = "Asia/Tehran";

/** ساعت قطعی تهران — یکسان روی سرور و کلاینت */
function timeTehran(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TEHRAN,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

/** تاریخ امروز تهران به شکل YYYY-MM-DD برای مقایسه */
function todayIsoTehran(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TEHRAN }).format(new Date());
}

/** تاریخ کوتاه شمسی مثل «۱۴ شهریور» برای اخبار قدیمی‌تر از امروز */
function jalaliDayMonth(d: Date): string {
  try {
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian-nu-latn", {
      timeZone: TEHRAN,
      day: "numeric",
      month: "long",
    }).format(d);
  } catch {
    return "";
  }
}

/**
 * نمایش زمان خبر: بعد از mount «۱۲ دقیقه پیش · ۱۴:۳۲» و اگر خبر قدیمی است
 * تاریخ شمسی هم اضافه می‌شود («۲ روز پیش · ۱۲ شهریور، ۰۹:۱۵»).
 * ساعت همیشه به وقت ایران است (ساعت واقعی انتشار خبر در سایت منبع).
 * در SSR فقط مهر قطعی «۱۴:۳۲» رندر می‌شود تا Hydration mismatch رخ ندهد.
 */
export default function TimeAgo({ date, className }: { date: string | Date; className?: string }) {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    const update = () => {
      const d = typeof date === "string" ? new Date(date) : date;
      if (isNaN(d.getTime())) {
        setLabel("—");
        return;
      }
      const t = timeTehran(d);
      const dayMonth = jalaliDayMonth(d);
      const isToday = new Intl.DateTimeFormat("en-CA", { timeZone: TEHRAN }).format(d) === todayIsoTehran();
      setLabel(isToday ? `${timeAgoFa(d)} · ساعت ${faNum(t)}` : `${timeAgoFa(d)} · ${dayMonth}، ${faNum(t)}`);
    };
    update();
    const t = setInterval(update, 30_000);
    return () => clearInterval(t);
  }, [date]);

  return (
    <span className={className} suppressHydrationWarning title={`ساعت ${timeTehran(typeof date === "string" ? new Date(date) : date)} به وقت ایران`}>
      {label ?? `${faNum(timeTehran(typeof date === "string" ? new Date(date) : date))}`}
    </span>
  );
}
