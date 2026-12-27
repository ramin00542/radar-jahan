"use client";

import { useEffect, useRef, useState } from "react";
import Icon, { type IconName } from "@/components/common/Icon";

/**
 * تصویر خبری مقاوم — هیچ‌وقت آیکن «عکس خرابِ» مرورگر دیده نمی‌شود.
 *
 * چرا؟ بعضی CDNهای خبری (مثل cdn.mashreghnews.ir که در اسکرین‌شات کاربر خراب بود)
 * یا 403 می‌دهند یا چند ده ثانیه هیچ جوابی نمی‌فرستند؛ <img> معمولی در این حالت
 * یک کادر سفیدِ شکسته نشان می‌دهد.
 *
 * راه‌حل: اول بلافاصله یک پلیس‌هولدر رنگیِ دسته‌نما نشان می‌دهیم (ایموجی دسته +
 * گرادیان رنگ دسته)، عکس در پس‌زمینه لود می‌شود و اگر کامل لود شد با fade جای
 * پلیس‌هولدر را می‌گیرد. اگر خطا داد یا ۱۰ ثانیه پاسخ نداد، پلیس‌هولدر می‌ماند —
 * که عمداً قشنگ و رنگی است، نه یک کادر خراب.
 */
export default function SmartImage({
  src,
  alt = "",
  className = "",
  gradient = "from-slate-700 to-slate-800",
  icon,
  emoji,
  label,
}: {
  /** بدون تصویر → فقط پلیس‌هولدر رنگی (null/undefined مجاز) */
  src?: string | null;
  alt?: string;
  /** اندازه و شکل ظرف — مثلاً «h-14 w-20 rounded-md» */
  className?: string;
  /** کلاس گرادیان tailwind پلیس‌هولدر — معمولاً رنگ دسته خبر (from-x to-y) */
  gradient?: string;
  /** آیکون SVG دسته روی پلیس‌هولدر (جایگزین ایموجی) */
  icon?: IconName;
  /** ایموجی دسته — فقط سازگاری با فراخوانی‌های قدیمی؛ اگر icon باشد نادیده گرفته می‌شود */
  emoji?: string;
  /** نام منبع — حرف اولش روی پلیس‌هولدر می‌آید */
  label?: string;
}) {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // سقف ۱۰ ثانیه: CDNهایی که هنگ می‌کنند (مثل مشرق) برای همیشه پلیس‌هولدر می‌گیرند
  useEffect(() => {
    setState("loading");
    timerRef.current = setTimeout(() => setState((s) => (s === "ok" ? s : "error")), 10_000);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [src]);

  const done = state === "ok";
  return (
    <span className={`relative block overflow-hidden bg-slate-900 ${className}`}>
      <span
        aria-hidden
        className={`absolute inset-0 grid place-items-center bg-gradient-to-br ${gradient} transition-opacity duration-500 ${done ? "opacity-0" : "opacity-100"}`}
      >
        <span className="flex flex-col items-center gap-1">
          {icon ? (
            <Icon name={icon} className="h-5 w-5 text-white/85" strokeWidth={1.5} />
          ) : (
            <span className="text-base leading-none">{emoji ?? ""}</span>
          )}
          {label && <span className="max-w-full truncate px-1 text-[9px] font-bold text-white/80">{label}</span>}
        </span>
      </span>
      {state !== "error" && src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => {
            if (timerRef.current) clearTimeout(timerRef.current);
            setState("ok");
          }}
          onError={() => {
            if (timerRef.current) clearTimeout(timerRef.current);
            setState("error");
          }}
          className={`h-full w-full object-cover transition-opacity duration-500 ${done ? "opacity-100" : "opacity-0"}`}
        />
      ) : null}
    </span>
  );
}
