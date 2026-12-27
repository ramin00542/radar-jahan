"use client";

import { useEffect, useRef, useState } from "react";
import Icon, { type IconName } from "@/components/common/Icon";
import { ErrorBox, SectionTitle } from "@/components/common/Bits";
import { calendarEmoji, ICU_CALENDARS, JALALI_MONTHS, JALALI_MONTH_TITLES, HIJRI_MONTHS, GREGORIAN_MONTHS_FA, jalaliToShahanshahiYear, type DayInfo, type CalendarDate } from "@/lib/calendars";
import { faNum } from "@/lib/format";
import { useSettings } from "@/lib/settings";
import { useCalendar } from "@/lib/calendar-context";

const GROUP_FA: Record<CalendarDate["group"], string> = {
  living: "تقویم‌های رایج امروز",
  religious: "تقویم‌های مذهبی",
  regional: "تقویم‌های منطقه‌ای و دوره‌ای",
  "historical-iran": "تقویم‌های تاریخی ایران",
  ancient: "تقویم‌های باستانی و منسوخ",
  technical: "شمارش‌های فنی و علمی",
};

const GROUP_ICON: Record<CalendarDate["group"], IconName> = {
  living: "sun",
  religious: "moon",
  regional: "globe",
  "historical-iran": "crown",
  ancient: "landmark",
  technical: "chip",
};

const INPUT_CALENDARS = [
  ...ICU_CALENDARS.filter((c) => !["ethioaa", "islamic-civil"].includes(c.id)),
  { id: "shahanshahi", icu: "", name: "شاهنشاهی (شاهی/کوروشی) 👑", nameEn: "Shahanshahi (Imperial)", group: "historical-iran" as const, locale: "fa" },
];

export default function Converter() {
  const { settings } = useSettings();
  // مبدأ پیش‌فرض = تقویم اصلی سایت (CalendarContext سراسری)
  const { calendar: primaryCalendar } = useCalendar();
  const [from, setFrom] = useState("persian");
  const [y, setY] = useState(1403);
  const [m, setM] = useState(1);
  const [d, setD] = useState(1);
  const [info, setInfo] = useState<DayInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [init, setInit] = useState(false);

  // initialise with today
  useEffect(() => {
    fetch("/api/calendar/convert")
      .then((r) => r.json())
      .then((j: DayInfo) => {
        setInfo(j);
        // مقادیر اولیه از خودِ تقویم مبدأ انتخابی خوانده شود (نه همیشه شمسی)
        const entry = j.calendars.find((c) => c.id === from && c.monthNumber > 0);
        const yr = entry ? parseInt(entry.year, 10) : j.jalali.year;
        setY(!isNaN(yr) ? yr : j.jalali.year);
        setM(entry?.monthNumber || j.jalali.month);
        setD(entry?.day ?? j.jalali.day);
        setInit(true);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!init) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    const params =
      from === "gregorian"
        ? new URLSearchParams({ date: `${y}-${m}-${d}` })
        : new URLSearchParams({ from, y: String(y), m: String(m), d: String(d) });
    fetch(`/api/calendar/convert?${params}`, { signal: ctrl.signal })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "خطا");
        setInfo(j as DayInfo);
      })
      .catch((e: Error) => e.name !== "AbortError" && setError(e.message))
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [from, y, m, d, init]);

  const isIranian = from === "persian" || from === "shahanshahi";
  // نام ماه‌ها بسته به تقویم مبدأ: شاهنشاهی = نام‌های کهن «گان» (شهریورگان) · شمسی = نام رایج (شهریور)
  const monthNames = isIranian
    ? JALALI_MONTHS
    : from.startsWith("islamic")
      ? HIJRI_MONTHS
      : from === "gregorian"
        ? GREGORIAN_MONTHS_FA
        : null;
  // برای شاهنشاهی، برچسب گزینه‌ها = «گان» اصلی + نام رایج در پرانتز؛ برای شمسی برعکس
  const monthOption = (i: number): string =>
    from === "shahanshahi"
      ? `${JALALI_MONTH_TITLES[i]} (${JALALI_MONTHS[i]})`
      : isIranian
        ? `${JALALI_MONTHS[i]} (${JALALI_MONTH_TITLES[i]})`
        : monthNames![i];
  const maxMonth = from === "hebrew" || from === "chinese" || from === "dangi" || from === "coptic" || from === "ethiopic" ? 13 : 12;

  function switchTo(id: string) {
    // when switching input calendar, preload current values from info
    const c = info?.calendars.find((x) => x.id === id);
    setFrom(id);
    if (c && c.monthNumber > 0) {
      const yr = parseInt(c.year, 10);
      if (!isNaN(yr)) setY(yr);
      setM(c.monthNumber);
      setD(c.day);
    }
  }

  // تقویم مبدأ پیش‌فرض = تقویم اصلی سایت؛ هنگام تغییر، همان روزِ جاری در تقویم جدید
  // پیش‌بارگذاری می‌شود تا سالِ تقویم قبلی (مثلاً ۱۴۰۵ شمسی) به‌عنوان شاهنشاهی تفسیر نشود
  useEffect(() => {
    if (INPUT_CALENDARS.some((c) => c.id === primaryCalendar)) {
      switchTo(primaryCalendar);
    }
  }, [primaryCalendar]);

  return (
    <main className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-[22px] font-black tracking-tight text-white sm:text-2xl">
          <Icon name="swap" className="h-6 w-6 text-brand" />
          تبدیل تاریخ بین همه تقویم‌ها
        </h1>
        <p className="text-sm text-ink2">یک تاریخ در هر تقویمی وارد کنید؛ معادل آن را در بیش از ۳۵ تقویم زنده، مذهبی، باستانی و فنی ببینید.</p>
      </div>

      <div className="panel p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="text-xs text-ink2">
            تقویم مبدأ
            <select
              value={from}
              onChange={(e) => switchTo(e.target.value)}
              className="input mt-1 w-full"
            >
              {INPUT_CALENDARS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-ink2">
            سال
            <input
              type="number"
              value={y}
              onChange={(e) => setY(Number(e.target.value))}
              className="ltr input mt-1 w-full"
            />
            {/* راهنمای سال جاری شاهنشاهی — جلوگیری از اشتباه رایجِ ورود سالِ شمسی */}
            {from === "shahanshahi" && info && (
              <span className="mt-1 flex items-center gap-1 text-[11px] text-amber-300/80">
                <Icon name="crown" className="h-3.5 w-3.5 shrink-0" />
                امسال به شاهنشاهی: {faNum(jalaliToShahanshahiYear(info.jalali.year))} (شمسی: {faNum(info.jalali.year)})
              </span>
            )}
          </label>
          <label className="text-xs text-ink2">
            ماه
            {monthNames ? (
              <select
                value={m}
                onChange={(e) => setM(Number(e.target.value))}
                className="input mt-1 w-full"
              >
                {monthNames.map((n, i) => (
                  <option key={n} value={i + 1}>
                    {faNum(i + 1)} — {monthOption(i)}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="number"
                min={1}
                max={maxMonth}
                value={m}
                onChange={(e) => setM(Number(e.target.value))}
                className="ltr input mt-1 w-full"
              />
            )}
          </label>
          <label className="text-xs text-ink2">
            روز
            <input
              type="number"
              min={1}
              max={31}
              value={d}
              onChange={(e) => setD(Number(e.target.value))}
              className="ltr input mt-1 w-full"
            />
          </label>
        </div>
        {error && (
          <div className="mt-3">
            <ErrorBox title={error} />
          </div>
        )}
      </div>

      {info && (
        <div className={`space-y-5 ${loading ? "opacity-60" : ""}`}>
          <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="text-xs text-ink2">
                {info.weekdayFa} · {info.weekdayEn}
              </div>
              {(() => {
                const pri = info.calendars.find((c) => c.id === primaryCalendar) ?? info.calendars.find((c) => c.id === "persian");
                return (
                  <div className="text-2xl font-black text-white">
                    {pri && calendarEmoji(pri.id) && <span className="me-1">{calendarEmoji(pri.id)}</span>}
                    {pri?.formatted}
                  </div>
                );
              })()}
              <div className="ltr text-left text-ink">
                {info.calendars.find((c) => c.id === "gregorian")?.formatted} · {info.iso}
              </div>
            </div>
            <div className="tnum flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-panel2 px-2 py-1">
                {info.zodiac.western.emoji} {info.zodiac.western.fa} / {info.zodiac.western.en}
              </span>
              <span className="rounded-lg bg-panel2 px-2 py-1">
                {info.zodiac.chinese.animalEmoji} سال {info.zodiac.chinese.animalFa} {info.zodiac.chinese.element} · {info.zodiac.chinese.sexagenary} — تقویم چینی
              </span>
              <span className="flex items-center gap-1 rounded-lg bg-panel2 px-2 py-1">
                <Icon name="sun" className="h-3.5 w-3.5" />
                سال ایرانی: {info.zodiac.persianAnimal}
              </span>
              <span className="rounded-lg bg-panel2 px-2 py-1">
                روز {faNum(info.dayOfYear)} · هفته {faNum(info.weekNumber)}
              </span>
            </div>
          </div>

          {(["living", "religious", "regional", "historical-iran", "ancient", "technical"] as const).map((g) => {
            const list = info.calendars.filter((c) => c.group === g);
            return (
              <section key={g}>
                <SectionTitle icon={GROUP_ICON[g]} title={GROUP_FA[g]} />
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((c) => (
                    <div key={c.id} className="panel p-3">
                      <div className="flex items-center justify-between text-xs text-ink2">
                        <span>
                          {calendarEmoji(c.id) && <span className="me-1">{calendarEmoji(c.id)}</span>}
                          {c.name}
                        </span>
                        <span className="ltr">{c.nameEn}</span>
                      </div>
                      <div className="ltr mt-1 text-left text-base font-bold text-white">{c.formatted}</div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-ink3">
                        <span>{c.monthNumber > 0 ? `ماه ${faNum(c.monthNumber)} · روز ${faNum(c.day)}` : ""}</span>
                        <span>{c.note}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
