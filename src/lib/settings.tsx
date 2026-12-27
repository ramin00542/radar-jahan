"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/**
 * تنظیمات سراسری سایت — حالت نمایش، حالت گیمر و دامنهٔ زبان اخبار.
 * «تقویم اصلی» از این فایل خارج شد و به CalendarContext (calendar-context.tsx)
 * منتقل شد تا تنها یک منبع حقیقت برای نوع تقویم در کل سایت وجود داشته باشد.
 * روی سرور همیشه با مقادیر پیش‌فرض رندر می‌شود و پس از mount
 * تنظیمات ذخیره‌شدهٔ کاربر از localStorage اعمال می‌گردد
 * (بدون خطای Hydration؛ چون اولین رندر کلاینت هم پیش‌فرض است).
 */

export type DisplayMode = "single" | "dual" | "all";

/** دامنهٔ زبان اخبار: "fa" = فقط فارسی · "all" = همهٔ زبان‌ها (فارسی + جهانی) */
export type LanguageScope = "fa" | "all";

export interface AppSettings {
  /** حالت نمایش: single = فقط اصلی · dual = اصلی + دومی کوچک · all = اصلی بزرگ + بقیه ردیفی */
  displayMode: DisplayMode;
  /** تقویم دوم در حالت دوتایی */
  secondaryCalendar: string;
  /** حالت گیمر: در تقویم فقط رویدادهای گیم + اخبار بازی */
  gamerMode: boolean;
  /** دامنهٔ زبان اخبار در کل سایت (داشبورد، تب اخبار، همهٔ دسته‌ها) */
  languageScope: LanguageScope;
}

export const DEFAULT_SETTINGS: AppSettings = {
  displayMode: "all",
  secondaryCalendar: "shahanshahi",
  gamerMode: false,
  languageScope: "all",
};

const STORAGE_KEY = "radar-settings-v1";

interface SettingsCtx {
  settings: AppSettings;
  /** بعد از mount و خواندن localStorage true می‌شود */
  ready: boolean;
  update: (patch: Partial<AppSettings>) => void;
  reset: () => void;
}

const Ctx = createContext<SettingsCtx>({
  settings: DEFAULT_SETTINGS,
  ready: false,
  update: () => undefined,
  reset: () => undefined,
});

function sanitize(raw: unknown): Partial<AppSettings> {
  const p = (raw ?? {}) as Record<string, unknown>;
  const out: Partial<AppSettings> = {};
  if (typeof p.secondaryCalendar === "string" && p.secondaryCalendar) out.secondaryCalendar = p.secondaryCalendar;
  if (p.displayMode === "single" || p.displayMode === "dual" || p.displayMode === "all") out.displayMode = p.displayMode;
  if (typeof p.gamerMode === "boolean") out.gamerMode = p.gamerMode;
  if (p.languageScope === "fa" || p.languageScope === "all") out.languageScope = p.languageScope;
  return out;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setSettings((s) => ({ ...s, ...sanitize(JSON.parse(raw)) }));
    } catch {
      // localStorage در دسترس نیست — پیش‌فرض
    }
    setReady(true);
  }, []);

  const update = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo(() => ({ settings, ready, update, reset }), [settings, ready, update, reset]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings() {
  return useContext(Ctx);
}

/* ---------- کمکی‌های مشترک برای نمایش چندتقویمی ---------- */

export interface PickedCalendars {
  primary: CalRow;
  secondary: CalRow | null;
  others: CalRow[];
}

/** ساختار حداقلی موردنیاز برای نمایش (زیرمجموعهٔ CalendarDate) */
export interface CalRow {
  id: string;
  name: string;
  formatted: string;
  year: string;
  month: string;
  monthNumber: number;
  day: number;
  note?: string;
}

export function isImperial(id: string): boolean {
  return id === "shahanshahi";
}

/**
 * بر اساس تقویم اصلی (از CalendarContext) و تنظیمات نمایش،
 * تقویم اصلی/دومی/بقیه را از DayInfo انتخاب می‌کند.
 * calendars همان info.calendars سرور است (به‌ترتیب گروه‌ها).
 */
export function pickCalendars(
  calendars: CalRow[],
  primaryCalendarId: string,
  settings: Pick<AppSettings, "displayMode" | "secondaryCalendar">,
): PickedCalendars {
  const fallback = calendars.find((c) => c.id === "persian") ?? calendars[0];
  const primary = calendars.find((c) => c.id === primaryCalendarId) ?? fallback;
  if (settings.displayMode === "dual") {
    const sec =
      calendars.find((c) => c.id === settings.secondaryCalendar && c.id !== primary.id) ?? null;
    return { primary, secondary: sec, others: [] };
  }
  if (settings.displayMode === "single") {
    return { primary, secondary: null, others: [] };
  }
  const others = calendars.filter((c) => c.id !== primary.id);
  return { primary, secondary: null, others };
}
