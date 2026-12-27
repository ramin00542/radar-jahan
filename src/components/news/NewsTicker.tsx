"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface TickerItem {
  id: number;
  title: string;
  url: string;
  language: string;
}

/**
 * نوار خبر فوری — بخش ۶ مشخصات:
 *  - محتوا فقط «یک‌بار» در DOM است (بدون کپی دوباره برای حلقهٔ بی‌درز)
 *  - انیمیشن با requestAnimationFrame و بازیافت آیتم‌ها: هر آیتم که از لبه خارج
 *    شد به انتهای صف می‌رود → حلقهٔ بی‌درز با DOM تک‌نسخه‌ای
 *  - aria-label و role="region" برای دسترس‌پذیری؛ hover = توقف؛
 *    prefers-reduced-motion = بدون حرکت (لیست ثابت)
 * سرعت ثابت ~۳۰ پیکسل بر ثانیه.
 */
export default function NewsTicker({ items }: { items: TickerItem[] }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const offsetRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const step = useCallback(
    (dtMs: number) => {
      const viewport = viewportRef.current;
      const track = trackRef.current;
      if (!viewport || !track) return;
      const speed = 30; // px/s
      offsetRef.current += (speed * dtMs) / 1000;
      // بازیافت: وقتی اولین آیتم (در RTL از راست) کامل از دید خارج شد، به انتها می‌رود
      const first = track.firstElementChild as HTMLElement | null;
      if (first) {
        // در RTL، محتوای track به سمت راست حرکت می‌کند؛ translateX مثبت = راست
        const w = first.getBoundingClientRect().width;
        const gap = 48; // mx-6 دو طرف = 24+24
        if (offsetRef.current >= w + gap) {
          offsetRef.current -= w + gap;
          track.appendChild(first); // DOM تک‌نسخه‌ای — فقط جابه‌جایی
        }
      }
      track.style.transform = `translateX(${offsetRef.current}px)`;
    },
    [],
  );

  useEffect(() => {
    if (items.length === 0) return;
    // prefers-reduced-motion → بدون حرکت (لیست ثابت خوانا)
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(100, t - last);
      last = t;
      if (!paused) step(dt);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [items, paused, step]);

  if (items.length === 0) return null;

  return (
    <div className="panel overflow-hidden py-2.5" role="region" aria-label="نوار خبرهای فوری">
      <div className="flex items-center gap-3 px-3">
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-red-500/12 px-2.5 py-1 text-xs font-bold text-red-300">
          <span className="live-dot h-1.5 w-1.5 rounded-full bg-red-400" />
          فوری
        </span>
        <div
          ref={viewportRef}
          className="ticker-viewport flex-1 overflow-hidden whitespace-nowrap"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <div ref={trackRef} className="ticker-track-raf inline-flex items-center">
            {items.map((a) => (
              <a
                key={a.id}
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mx-6 text-sm text-ink hover:text-emerald-300"
                dir={a.language === "fa" ? "rtl" : "ltr"}
                style={a.language === "fa" ? { unicodeBidi: "plaintext" } : undefined}
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 align-middle" /> {a.title}
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
