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
  // تاریخ نامعتبر در رندر اول نباید Intl را با RangeError بیندازد و کارت خبر را بیندازد (ممیزی ۲۷ دسامبر)
  const d = typeof date === "string" ? new Date(date) : date;
  const valid = !isNaN(d.getTime());

  useEffect(() => {
    const update = () => {
      const parsed = typeof date === "string" ? new Date(date) : date;
      if (isNaN(parsed.getTime())) {
        setLabel("—");
        return;
      }
      const t = timeTehran(parsed);
      const dayMonth = jalaliDayMonth(parsed);
      const isToday = new Intl.DateTimeFormat("en-CA", { timeZone: TEHRAN }).format(parsed) === todayIsoTehran();
      setLabel(isToday ? `${timeAgoFa(parsed)} · ساعت ${faNum(t)}` : `${timeAgoFa(parsed)} · ${dayMonth}، ${faNum(t)}`);
    };
    update();
    const t = setInterval(update, 30_000);
    return () => clearInterval(t);
  }, [date]);

  if (!valid) return <span className={className}>—</span>;

  return (
    <span className={className} suppressHydrationWarning title={`ساعت ${timeTehran(d)} به وقت ایران`}>
      {label ?? faNum(timeTehran(d))}
    </span>
  );
}
