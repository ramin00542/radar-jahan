"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { clientTodayIso, isPrimaryCalendarId, msToNextTehranMidnight, type PrimaryCalendarId } from "@/lib/calendars";

/**
 * CalendarContext — اصل ۱: مدیریت سراسری و پایدار نوع تقویم در کل سایت.
 *
 * - تنها منبع حقیقت برای «تقویم اصلی» (JALALI | SHAHANSHAHI | GREGORIAN)
 * - ذخیرهٔ پایدار در localStorage (کلید radar-calendar-v1)
 * - تغییر تقویم در هر نقطهٔ سایت (تب تقویم، تنظیمات، …) → رندر مجدد فوریِ
 *   همهٔ نمایشگرهای تاریخ (داشبورد، تقویم، ساعت زنده، مبدل، پنل روز)
 * - الگوی mounted: روی سرور همیشه پیش‌فرض رندر می‌شود و اولین رندر کلاینت
 *   هم همان پیش‌فرض است؛ بعد از mount مقدار ذخیره‌شده اعمال می‌شود
 *   → صفر خطای Hydration Mismatch
 * - مهاجرت خودکار از کلید قدیمی radar-settings-v1 (انتخاب قبلی کاربر حفظ می‌شود)
 *
 * «امروز» (todayIso) هم از اینجا تأمین می‌شود — بخش ۲ مشخصات:
 *   محاسبه فقط سمت کلاینت با منطقهٔ زمانی Asia/Tehran (نه UTC و نه ساعت سرور)؛
 *   با تایمر نیمه‌شبِ تهران، «امروز» خودکار عوض می‌شود و همهٔ مصرف‌کننده‌ها
 *   (هایلایت امروز، روز سال، شماره هفته، فاز ماه، گرید، داشبورد) همگام می‌مانند.
 */

const STORAGE_KEY = "radar-calendar-v1";
const LEGACY_SETTINGS_KEY = "radar-settings-v1";

interface CalendarContextValue {
  /** تقویم اصلی سایت — قبل از mount همیشه «persian» است (پیش‌فرض پایدار برای SSR) */
  calendar: PrimaryCalendarId;
  /** پس از mount و خواندن localStorage → true */
  mounted: boolean;
  /** تغییر تقویم اصلی + ذخیرهٔ پایدار */
  setCalendar: (c: PrimaryCalendarId) => void;
  /**
   * ISO «امروز» بر پایهٔ Asia/Tehran از ساعت دستگاه کاربر.
   * تا پیش از mount همان مقدار سمت سرور بازگردانده می‌شود (بدون خطای hydration)؛
   * پس از mount با تایمر نیمه‌شب خودکار به‌روز می‌شود.
   */
  todayIso: string;
}

const CalendarCtx = createContext<CalendarContextValue>({
  calendar: "persian",
  mounted: false,
  setCalendar: () => undefined,
  todayIso: "",
});

function readStoredCalendar(): PrimaryCalendarId | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isPrimaryCalendarId(parsed)) return parsed;
      if (typeof parsed === "string" && isPrimaryCalendarId(parsed.trim())) return parsed.trim() as PrimaryCalendarId;
    }
  } catch {
    // localStorage ناخوانا — پیش‌فرض
  }
  // مهاجرت یک‌باره از تنظیمات قدیمی
  try {
    const legacy = window.localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as { primaryCalendar?: unknown };
      if (isPrimaryCalendarId(parsed?.primaryCalendar)) return parsed.primaryCalendar;
    }
  } catch {
    // ignore
  }
  return null;
}

export function CalendarProvider({ children, serverToday }: { children: ReactNode; serverToday?: string }) {
  const [calendar, setCal] = useState<PrimaryCalendarId>("persian");
  const [mounted, setMounted] = useState(false);
  // سمت سرور مقدار داده‌شده (یا محاسبهٔ تهران سرور)؛ پس از mount ساعتِ دستگاه کاربر ملاک است
  const [todayIso, setTodayIso] = useState<string>(() => serverToday ?? "");

  useEffect(() => {
    const stored = readStoredCalendar();
    if (stored) setCal(stored);
    setMounted(true);
  }, []);

  // «امروز» تهران سمت کلاینت + تایمر نیمه‌شب (بخش ۲ مشخصات)
  useEffect(() => {
    const apply = () => setTodayIso(clientTodayIso());
    apply();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      const ms = msToNextTehranMidnight();
      timer = setTimeout(() => {
        apply();
        schedule();
      }, Math.max(1000, ms + 500)); // ۵۰۰ms حاشیهٔ اطمینان بعد از نیمه‌شب
    };
    schedule();
    // اگر دستگاه suspend شد و تایمر از دست رفت، روی بازگشت فوکوس هم چک شود
    const onVisible = () => document.visibilityState === "visible" && apply();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const setCalendar = useCallback((c: PrimaryCalendarId) => {
    setCal(c);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(c));
    } catch {
      // حافظه در دسترس نیست — فقط برای همین نشست
    }
  }, []);

  const value = useMemo(() => ({ calendar, mounted, setCalendar, todayIso }), [calendar, mounted, setCalendar, todayIso]);
  return <CalendarCtx.Provider value={value}>{children}</CalendarCtx.Provider>;
}

export function useCalendar(): CalendarContextValue {
  return useContext(CalendarCtx);
}

/** هوک راحت «امروز تهران» — پس از mount همیشه درست است؛ تا mount از مقدار سرور استفاده می‌کند */
export function useTodayIso(): string {
  const { todayIso } = useCalendar();
  return todayIso;
}
