"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  describeIso,
  formatDualDate,
  formatDualMonth,
  fromCalendar,
  gregorianSpanText,
  GREGORIAN_MONTHS_FA,
  JALALI_MONTHS,
  JALALI_MONTH_TITLES,
  JALALI_MONTH_TITLE_INFO,
  PRIMARY_CALENDAR_OPTIONS,
  type PrimaryCalendarId,
} from "@/lib/calendars";
import { faNum } from "@/lib/format";
import { useCalendar } from "@/lib/calendar-context";
import { useSettings } from "@/lib/settings";
import { OCC_TYPE_FA } from "@/lib/occasion-categories";
import DayPanel from "@/components/calendar/DayPanel";
import MonthOccasions from "@/components/calendar/MonthOccasions";
import GamerView from "@/components/calendar/GamerView";
import Icon, { calendarIcon } from "@/components/common/Icon";
import BottomSheet from "@/components/common/BottomSheet";

interface GridCell {
  iso: string;
  day: number;
  gregorian: { y: number; m: number; d: number };
  gregDay: number;
  jalaliDay: number;
  hijriDay: number;
  weekday: number;
  inMonth: boolean;
  isToday: boolean;
}
interface MonthGrid {
  calendar: string;
  year: number;
  month: number;
  monthName: string;
  yearLabel: string;
  prevIso: string;
  nextIso: string;
  firstIso: string;
  cells: GridCell[];
  weekStart: number;
}
interface MonthResponse {
  grid: MonthGrid;
  occasions: Record<string, { title: string; emoji: string | null; type: string }[]>;
  today: string;
}

const WD = ["ی", "د", "س", "چ", "پ", "ج", "ش"];
const WD_FULL = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];

/** نام کوتاه ماه‌های میلادی برای عدد کوچک خانه‌ها (۲۳ سپ) */
const GREG_MONTHS_SHORT_FA = ["ژان", "فور", "مار", "آور", "مه", "ژون", "ژوی", "اوت", "سپت", "اکت", "نوا", "دس"];

const TYPE_COLOR: Record<string, string> = {
  holiday: "bg-red-500",
  international: "bg-sky-400",
  religious: "bg-emerald-400",
  festival: "bg-fuchsia-400",
  weird: "bg-amber-400",
  national: "bg-orange-400",
  awareness: "bg-violet-400",
  gaming: "bg-pink-400",
  history: "bg-slate-400",
};

/** «مناسبت رسمی» = فقط این نوع‌ها در شمارندهٔ +N خانه می‌آیند (بخش ۴ مشخصات) */
const OFFICIAL_TYPES = new Set(["holiday", "international", "national", "religious"]);

/** رنگ اختصاصی ۱۲ ماه — هر ماه هویت رنگی خودش را دارد */
export const MONTH_COLORS = [
  "#4ade80", "#2dd4bf", "#22d3ee", "#38bdf8", "#60a5fa", "#818cf8",
  "#a78bfa", "#e879f9", "#f472b6", "#fb923c", "#fbbf24", "#a3e635",
];

export default function CalendarView({ initialDate }: { initialDate?: string | null }) {
  // اصل ۱: تنها منبع حقیقت = CalendarContext سراسری (localStorage + mounted)
  const { calendar, setCalendar, todayIso } = useCalendar();
  const { settings } = useSettings();
  const gamer = settings.gamerMode;
  const [anchor, setAnchor] = useState<string | null>(initialDate ?? null);
  const [selected, setSelected] = useState<string | null>(initialDate ?? null);
  const [data, setData] = useState<MonthResponse | null>(null);
  const [loading, setLoading] = useState(false);
  // بخش ۴: لمس خانه در موبایل = bottom sheet با فهرست کامل همان روز
  const [sheetOpen, setSheetOpen] = useState(false);
  // بخش ۱۱: تب میان‌بر «تقویم گیمر» در بالای صفحهٔ تقویم — وقتی حالت گیمر روشن است
  const [gamerView, setGamerView] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ calendar });
    // «امروز» از ساعت دستگاه کاربر می‌آید (بخش ۲) — سرور فقط fallback دارد
    if (todayIso) params.set("today", todayIso);
    if (anchor) params.set("date", anchor);
    try {
      const res = await fetch(`/api/calendar/month?${params}`, { cache: "no-store" });
      const json = (await res.json()) as MonthResponse;
      setData(json);
      if (!anchor) {
        setAnchor(json.today);
        if (!selected) setSelected(json.today);
      }
    } catch {
      // بخش ۸: خطای شبکه → پیام فارسی؛ دادهٔ قبلی می‌ماند
    } finally {
      setLoading(false);
    }
  }, [calendar, anchor, todayIso, selected]);

  useEffect(() => {
    load();
  }, [calendar, anchor, todayIso]); // تغییر «امروز» در نیمه‌شب هم گرید را تازه می‌کند

  const weekdays = useMemo(() => {
    const ws = data?.grid.weekStart ?? 6;
    return Array.from({ length: 7 }, (_, i) => (ws + i) % 7);
  }, [data]);

  const isIranianCal = calendar === "persian" || calendar === "shahanshahi";
  const calMeta = PRIMARY_CALENDAR_OPTIONS.find((c) => c.id === calendar);

  /** هدر ماه — اصل ۳: بزرگ = ماه/سال تقویم اصلی · کوچک = دو تقویم دیگر */
  const monthDual = useMemo(
    () => (data ? formatDualMonth(calendar, data.grid.firstIso) : null),
    [data, calendar],
  );
  /** بخش ۴: زیرعنوان بازهٔ میلادی — «سپتامبر–اکتبر ۲۰۲۶» وقتی ماه اصلی دو ماه میلادی را می‌پوشاند */
  const gregSpan = useMemo(
    () => (data ? gregorianSpanText(data.grid.firstIso, data.grid.cells[data.grid.cells.length - 1]?.iso ?? data.grid.firstIso) : ""),
    [data],
  );

  /** نوار ۱۲ ماه رنگی */
  const monthChips = useMemo(() => {
    if (!data) return null;
    const isIranian = isIranianCal;
    const names = isIranian ? JALALI_MONTHS : GREGORIAN_MONTHS_FA;
    const chipYear = calendar === "shahanshahi" ? Number(data.grid.yearLabel) : data.grid.year;
    return names.map((name, i) => {
      const md = fromCalendar(calendar, chipYear, i + 1, 1);
      const iso = md ? `${md.y}-${String(md.m).padStart(2, "0")}-${String(md.d).padStart(2, "0")}` : null;
      const title = isIranian ? JALALI_MONTH_TITLES[i] : null;
      const titleInfo = isIranian ? JALALI_MONTH_TITLE_INFO[i] : null;
      const jalaliOf = !isIranian && iso ? describeIso("persian", iso) : null;
      return {
        m: i + 1,
        name,
        iso,
        color: MONTH_COLORS[i],
        title,
        titleInfo,
        primary: isIranian ? (title as string) : name,
        secondary: isIranian ? name : (jalaliOf?.monthName ?? ""),
      };
    });
  }, [data, calendar, isIranianCal]);

  return (
    <main className="grid gap-5 lg:grid-cols-5">
      <section className="min-w-0 space-y-4 lg:col-span-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-[22px] font-black tracking-tight text-white sm:text-2xl">
            <Icon name="calendar" className="h-6 w-6 text-brand" />
            تقویم جهانی
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={calendar}
              onChange={(e) => setCalendar(e.target.value as PrimaryCalendarId)}
              aria-label="انتخاب تقویم ماهانه"
              className="input max-w-full"
            >
              {PRIMARY_CALENDAR_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={selected ?? ""}
              onChange={(e) => {
                if (e.target.value) {
                  setSelected(e.target.value);
                  setAnchor(e.target.value);
                }
              }}
              className="input ltr"
              aria-label="انتخاب روز با تاریخ میلادی"
              title="تاریخ ISO — سال-ماه-روز (بدون ابهام)"
            />
            <button
              onClick={() => {
                if (todayIso) {
                  setAnchor(todayIso);
                  setSelected(todayIso);
                }
              }}
              className="btn btn-primary"
            >
              امروز
            </button>
          </div>
        </div>

        {gamer && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 p-2" role="group" aria-label="انتخاب نمای تقویم در حالت گیمر">
            <span className="inline-flex items-center gap-1.5 px-2 text-xs font-bold text-fuchsia-200">
              <Icon name="gamepad" className="h-3.5 w-3.5" />
              حالت گیمر فعال — نمای سایت:
            </span>
            <button
              onClick={() => setGamerView(true)}
              aria-pressed={gamerView}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${gamerView ? "bg-fuchsia-500 font-bold text-slate-950" : "bg-panel2/70 text-ink hover:bg-panel2"}`}
            >
              <Icon name="gamepad" className="h-3.5 w-3.5" />
              تقویم گیمر
            </button>
            <button
              onClick={() => setGamerView(false)}
              aria-pressed={!gamerView}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${!gamerView ? "bg-slate-700 font-bold text-white" : "bg-panel2/70 text-ink hover:bg-panel2"}`}
            >
              <Icon name="calendar" className="h-3.5 w-3.5" />
              تقویم مناسبت‌ها (فقط رویدادهای گیم روی تقویم)
            </button>
          </div>
        )}

        <div className="panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => data && setAnchor(data.grid.prevIso)} className="btn btn-ghost">
              → ماه قبل
            </button>
            <div className="text-center">
              <div
                className="inline-flex items-center rounded-full border px-3.5 py-1 text-xl font-black"
                title={data && isIranianCal ? JALALI_MONTH_TITLE_INFO[(data.grid.month - 1 + 12) % 12] : undefined}
                style={
                  data
                    ? {
                        color: MONTH_COLORS[(data.grid.month - 1 + 12) % 12],
                        borderColor: `${MONTH_COLORS[(data.grid.month - 1 + 12) % 12]}55`,
                        backgroundColor: `${MONTH_COLORS[(data.grid.month - 1 + 12) % 12]}14`,
                      }
                    : undefined
                }
              >
                <Icon name={calendarIcon(calendar)} className="h-5 w-5 shrink-0" />
                {monthDual ? monthDual.primaryText : "…"}
                {calendar === "shahanshahi" && <span className="ms-2 text-[11px] font-medium text-amber-300/80">تاریخی (منسوخ از ۱۳۵۷)</span>}
              </div>
              {/* اصل ۳ — خط کوچک: دو تقویم دیگر + بازهٔ میلادی دو-ماهه (بخش ۴) */}
              {data && monthDual && (
                <div className="mx-auto mt-1 max-w-[19rem] text-[11px] leading-4 text-ink2 sm:max-w-none">
                  {calendar === "persian" && (
                    <span
                      title={JALALI_MONTH_TITLE_INFO[(data.grid.month - 1 + 12) % 12]}
                      className="font-bold text-amber-300/90"
                    >
                      <Icon name="landmark" className="me-1 inline h-3.5 w-3.5" />
                      {JALALI_MONTH_TITLES[(data.grid.month - 1 + 12) % 12]}
                    </span>
                  )}
                  {calendar === "persian" && "  ·  "}
                  {monthDual.subs.map((s, i) => (
                    <span key={s.id}>
                      {i > 0 && "  ·  "}
                      {s.label}: <span className="font-bold text-ink">{s.text}</span>
                    </span>
                  ))}
                  {gregSpan && (
                    <span className="text-ink3">
                      {"  ·  "}بازهٔ میلادی: <span className="font-bold text-ink">{gregSpan}</span>
                    </span>
                  )}
                  {calMeta && <span className="text-ink3">  ·  {calMeta.nameEn}</span>}
                </div>
              )}
            </div>
            <button onClick={() => data && setAnchor(data.grid.nextIso)} className="btn btn-ghost">
              ماه بعد ←
            </button>
          </div>

          {/* نوار ۱۲ ماه: هر ماه با رنگ خودش */}
          {monthChips && (
            <div className="mb-3 flex flex-wrap justify-center gap-1.5" role="group" aria-label="پرش سریع به ماه">
              {monthChips.map((chip) => {
                const active = data?.grid.month === chip.m;
                return (
                  <button
                    key={chip.m}
                    onClick={() => chip.iso && setAnchor(chip.iso)}
                    disabled={!chip.iso}
                    title={chip.titleInfo ?? `رفتن به ${chip.name} · ${chip.secondary}`}
                    aria-pressed={active}
                    className="flex min-w-[4.25rem] flex-col items-center rounded-full border px-2.5 py-1 leading-tight transition hover:brightness-110"
                    style={
                      active
                        ? { color: "#0f172a", backgroundColor: chip.color, borderColor: chip.color }
                        : { color: chip.color, borderColor: `${chip.color}44`, backgroundColor: `${chip.color}0f` }
                    }
                  >
                    <span className="text-[11px] font-bold">{chip.primary}</span>
                    <span className={`text-[11px] font-medium ${active ? "opacity-80" : "opacity-70"}`}>{chip.secondary}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-ink2">
            {weekdays.map((w) => (
              <div key={w} className={`py-1 ${w === 5 ? "text-red-400" : ""}`} title={WD_FULL[w]}>
                {WD[w]}
              </div>
            ))}
          </div>
          <div className={`grid grid-cols-7 gap-1 ${loading ? "opacity-60" : ""}`}>
            {data?.grid.cells.map((c, ci) => {
              const all = data.occasions[c.iso] ?? [];
              const official = all.filter((o) => OFFICIAL_TYPES.has(o.type));
              const history = all.filter((o) => o.type === "history");
              const shown = gamer ? all.filter((o) => o.type === "gaming") : official;
              const isSel = c.iso === selected;
              const holiday = all.some((o) => o.type === "holiday");
              // اصل ۳ — سلول: بزرگ = روزِ تقویم اصلی · کوچک = روزِ تقویم فرعی
              const cellSub = calendar === "gregorian" ? c.jalaliDay : c.gregDay;
              const cellSubLabel = calendar === "gregorian" ? "شمسی/شاهنشاهی" : "میلادی";
              // بخش ۴: در مرز تغییر ماه، نام کوتاه ماه بیاید (۱ آبان / ۲۳ سپ) — حرف مبهم «م/ش» حذف شد
              let subSuffix = "";
              if (ci === 0 || data.grid.cells[ci - 1]) {
                if (calendar === "gregorian") {
                  const prev = ci > 0 ? data.grid.cells[ci - 1] : null;
                  const curJal = describeIso("persian", c.iso);
                  const prevJal = prev ? describeIso("persian", prev.iso) : null;
                  if (!prevJal || prevJal.month !== curJal.month) subSuffix = JALALI_MONTHS[curJal.month - 1];
                } else {
                  const prev = ci > 0 ? data.grid.cells[ci - 1] : null;
                  if (!prev || prev.gregDay > c.gregDay) subSuffix = GREG_MONTHS_SHORT_FA[c.gregorian.m - 1] ?? "";
                }
              }
              const dual = formatDualDate(calendar, c.iso);
              // بخش ۴: آیکون‌ها — حداکثر ۲ آیکون رسمی (ایموجی تکراری فقط یک‌بار) + شمارندهٔ رسمی + تاریخی کم‌رنگ
              const shownEmojis: string[] = [];
              for (const o of shown) {
                const e = o.emoji ?? "";
                if (e && shownEmojis.includes(e)) continue;
                shownEmojis.push(e || "•");
                if (shownEmojis.length >= 2) break;
              }
              const officialCount = gamer ? shown.length : official.length;
              const counter = officialCount > 2 ? officialCount : 0;
              return (
                <button
                  key={c.iso}
                  onClick={() => {
                    setSelected(c.iso);
                    // لمس خانه = bottom sheet با فهرست کامل همان روز (موبایل/تبلت)
                    if (typeof window !== "undefined" && window.innerWidth < 1024) setSheetOpen(true);
                  }}
                  title={`${dual.primaryText} — ${dual.subs.map((s) => `${s.label}: ${s.text}`).join(" · ")}${official.length ? ` — ${official.length} مناسبت رسمی` : ""}`}
                  aria-label={`${dual.primaryText} — ${dual.subs.map((s) => `${s.label}: ${s.text}`).join(" · ")}${official.length ? ` — ${official.length} مناسبت رسمی` : ""}`}
                  className={`relative flex min-h-[76px] flex-col items-stretch overflow-hidden rounded-lg border p-1.5 text-right transition [transition-timing-function:var(--ease-swift)] ${
                    isSel
                      ? "border-emerald-400/80 bg-emerald-400/10 shadow-[inset_0_0_0_1px_rgba(52,211,153,0.28)]"
                      : c.isToday
                        ? "border-sky-400/60 bg-sky-400/[0.07]"
                        : "border-line/70 bg-panel2/50 hover:border-line-2 hover:bg-panel2"
                  } ${!c.inMonth ? "opacity-35" : ""}`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className={`tnum text-lg font-bold leading-none ${holiday || c.weekday === 5 ? "text-red-400" : "text-white"}`}>
                      {faNum(c.day)}
                    </span>
                  </div>
                  <div className="ltr mt-1 w-full overflow-hidden whitespace-nowrap leading-none">
                    {c.isToday ? (
                      <span className="rounded-full bg-sky-400/20 px-1.5 py-0.5 text-[11px] font-bold text-sky-200">امروز</span>
                    ) : (
                      <span className="tnum text-[11px] text-ink2" title={cellSubLabel}>
                        {faNum(cellSub)}
                        {subSuffix && <span className="text-ink3"> {subSuffix}</span>}
                      </span>
                    )}
                  </div>
                  {(shownEmojis.length > 0 || history.length > 0) && (
                    <div className="mt-auto flex flex-wrap items-center gap-0.5 pt-1">
                      {shownEmojis.map((e, i) => (
                        <span key={i} className="text-[12px] leading-none">
                          {e}
                        </span>
                      ))}
                      {counter > 0 && (
                        <span
                          className="tnum rounded-full bg-panel2 px-1 text-[11px] font-bold text-ink"
                          title={`${counter} مناسبت رسمی — برای فهرست کامل خانه را لمس کنید`}
                        >
                          +{faNum(counter)}
                        </span>
                      )}
                      {/* رویدادهای تاریخی جدا و کم‌رنگ‌تر — بدون ایموجی 📜 تکراری */}
                      {history.length > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] leading-none text-ink3" title={`${history.length} رویداد تاریخی (کم‌رنگ — غیررسمی)`}>
                          <Icon name="landmark" className="h-3 w-3" />
                          {history.length > 1 ? faNum(history.length) : ""}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-ink3">
            {Object.entries(TYPE_COLOR).map(([k, v]) => (
              <span key={k} className="flex items-center gap-1">
                <span className={`h-2 w-2 rounded-full ${v}`} /> {OCC_TYPE_FA[k] ?? "تاریخی"}
              </span>
            ))}
            <span className="ms-auto">
              عدد کوچک هر خانه ={" "}
              {calendar === "gregorian"
                ? "روز شمسی/شاهنشاهی (روز هر دو یکی است)"
                : "روز میلادی همان روز"}{" "}
              · +N = تعداد مناسبت‌های رسمی
            </span>
          </div>
          {calMeta && (
            <div className="mt-2 text-center text-[11px] text-ink3">
              {calMeta.nameEn}
              {calendar === "shahanshahi" && " — سال = شمسی + ۱۱۸۰ · ماه‌ها همان ماه‌های شمسی با نام‌های کهن «گان» (شهریورگان، …) · تاریخی (منسوخ از ۱۳۵۷)"}
            </div>
          )}
        </div>
      </section>

      {/* پنل روز دسکتاپ */}
      <section className="hidden min-w-0 lg:col-span-2 lg:block">
        {selected ? <DayPanel iso={selected} /> : <div className="panel p-6 text-ink2">یک روز را انتخاب کنید</div>}
      </section>

      {/* بخش ۱۰: همهٔ مناسبت‌های این ماه — روزبه‌روز، جستجو/فیلتر/اسکرول‌سینک */}
      <section className="lg:col-span-5">
        {data && (
          <MonthOccasions
            anchorIso={data.grid.firstIso}
            calendar={calendar}
            todayIso={todayIso}
            selectedIso={selected}
            gamer={gamer && gamerView}
          />
        )}
      </section>

      {/* بخش ۱۱: تقویم گیمر — ریلیز/رویدادها/رایگان/تریلر/اخبار */}
      {gamer && gamerView && (
        <section className="lg:col-span-5">
          <GamerView todayIso={todayIso} />
        </section>
      )}

      {/* بخش ۴: لمس خانه در موبایل = bottom sheet با فهرست کامل همان روز */}
      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} label="فهرست کامل روز">
        <div className="min-h-0 px-1 pb-2 pt-1">{selected && <DayPanel iso={selected} />}</div>
      </BottomSheet>
    </main>
  );
}
