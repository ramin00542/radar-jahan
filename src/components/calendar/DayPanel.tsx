"use client";

import { useEffect, useState } from "react";
import { calendarEmoji, type CalendarDate, type DayInfo } from "@/lib/calendars";
import type { OnThisDayData, PublicHoliday } from "@/lib/day";
import type { NewsItemDTO } from "@/lib/types";
import { faNum } from "@/lib/format";
import { CATEGORY_MAP, type CategoryId } from "@/lib/feeds";
import { pickCalendars, useSettings } from "@/lib/settings";
import { useCalendar, useTodayIso } from "@/lib/calendar-context";
import { formatDualDate, HIJRI_MONTHS } from "@/lib/calendars";
import { moonOf } from "@/lib/moon";
import SmartImage from "@/components/common/SmartImage";
import TimeAgo from "@/components/common/TimeAgo";
import Icon, { CATEGORY_ICON, OCC_TYPE_ICON } from "@/components/common/Icon";
import { Empty, Skeleton } from "@/components/common/Bits";
import { OCC_TYPE_FA } from "@/lib/occasion-categories";

interface OccasionDTO {
  id: number;
  title: string;
  titleEn: string | null;
  description: string | null;
  type: string;
  region: string;
  emoji: string | null;
  calendar: string;
  sourceRef?: string | null;
}

interface DayResponse {
  info: DayInfo;
  occasions: OccasionDTO[];
  onThisDay: OnThisDayData | null;
  publicHolidays: (PublicHoliday & { flag: string; source?: string })[];
  news: NewsItemDTO[];
  /** قمری رسمی ایران (time.ir) — خارج از بازه فایل = null → برچسب «تقریبی» */
  iran?: { hijri: { y: number; m: number; d: number } | null; holidays: string[] } | null;
}

type Tab = "occasions" | "events" | "births" | "deaths" | "holidays" | "calendars" | "news";

const CAL_FA: Record<string, string> = { gregorian: "میلادی", jalali: "شمسی", hijri: "قمری", hebrew: "عبری", chinese: "چینی" };
const GROUP_FA: Record<CalendarDate["group"], string> = {
  living: "تقویم‌های رایج",
  religious: "تقویم‌های مذهبی",
  regional: "تقویم‌های منطقه‌ای و دوره‌ای",
  "historical-iran": "تقویم‌های تاریخی ایران",
  ancient: "تقویم‌های باستانی و منسوخ",
  technical: "شمارش‌های فنی و علمی",
};

export default function DayPanel({ iso }: { iso: string }) {
  const { settings } = useSettings();
  // اصل ۱: تقویم اصلی = CalendarContext سراسری
  const { calendar: primaryCalendar } = useCalendar();
  // بخش ۲: «امروز» از ساعت دستگاه کاربر (تیمر نیمه‌شب تهران) — نه UTC و نه سرور
  const todayIso = useTodayIso();
  const gamer = settings.gamerMode;
  const [data, setData] = useState<DayResponse | null>(null);
  const [tab, setTab] = useState<Tab>("occasions");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setData(null);
    setTab("occasions");
    fetch(`/api/calendar/day?date=${iso}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j: DayResponse) => {
        if (alive) {
          setData(j);
          setLoading(false);
        }
      })
      .catch(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [iso]);

  if (loading && !data) return <Skeleton className="h-96" />;
  if (!data) return <div className="panel p-6 text-ink2">خطا در دریافت اطلاعات روز</div>;

  const { info, occasions, onThisDay, publicHolidays, news } = data;
  // اصل ۳: بزرگ = تقویم اصلی · کوچک = دو تقویم دیگر (شمسی/شاهنشاهی/میلادی)
  const dual = formatDualDate(primaryCalendar, info.iso);
  const picked = pickCalendars(info.calendars, primaryCalendar, settings);
  const pri = picked.primary;
  const headerExtra =
    settings.displayMode === "all"
      ? picked.others.filter((c) => !dual.subs.some((s) => s.id === c.id)).slice(0, 4)
      : settings.displayMode === "dual" &&
          picked.secondary &&
          !dual.subs.some((s) => s.id === picked.secondary?.id)
        ? [picked.secondary]
        : [];
  // بخش ۱۰: «مناسبت‌های امروز فقط مناسبت» — رویدادهای تاریخی (زادروز/درگذشت/حمله/…) به تب رویدادهای تاریخی می‌روند
  const hiddenHistory = occasions.filter((o) => o.type === "history");
  const occList = gamer
    ? occasions.filter((o) => o.type === "gaming")
    : occasions.filter((o) => o.type !== "history");
  const newsList = gamer ? news.filter((n) => n.category === "gaming") : news;
  const isToday = iso === todayIso;
  // قمری رسمی ایران (time.ir) — با برچسب منبع/تقریبی
  const iranHijriText = (() => {
    const h = data.iran?.hijri ?? null;
    if (h) return `${faNum(h.d)} ${HIJRI_MONTHS[h.m - 1] ?? h.m} ${faNum(h.y)} — منبع: time.ir (رسمی/رؤیتی)`;
    return `${faNum(info.hijri.day)} ${HIJRI_MONTHS[info.hijri.month - 1] ?? ""} ${faNum(info.hijri.year)} — تقریبی (ام‌القورا؛ خارج از بازهٔ فایل رسمی)»`.replace("»", "");
  })();

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "occasions", label: gamer ? "رویدادهای گیم" : "مناسبت‌ها", count: occList.length },
    { id: "events", label: "رویدادهای تاریخی", count: onThisDay?.events.length },
    { id: "births", label: "زادروزها", count: onThisDay?.births.length },
    { id: "deaths", label: "درگذشت‌ها", count: onThisDay?.deaths.length },
    { id: "holidays", label: "تعطیلات کشورها", count: publicHolidays.length + (onThisDay?.holidays.length ?? 0) },
    { id: "calendars", label: "همه تقویم‌ها", count: info.calendars.length },
    { id: "news", label: isToday ? "اخبار زنده امروز" : "اخبار این روز", count: newsList.length },
  ];

  return (
    <div className={`panel sticky top-20 flex max-h-[calc(100vh-6rem)] flex-col overflow-hidden ${loading ? "opacity-70" : ""}`}>
      <div className="shrink-0 border-b border-line bg-gradient-to-l from-emerald-400/[0.06] via-transparent to-sky-400/[0.06] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-ink2">
              {info.weekdayFa} · {info.weekdayEn}
            </div>
            <div className="text-2xl font-black text-white">
              {calendarEmoji(pri.id) && <span className="me-1">{calendarEmoji(pri.id)}</span>}
              {pri.formatted}
            </div>
            {/* اصل ۳: دو تقویم دیگر — همیشه زیر تاریخ اصلی */}
            <div className="mt-1 text-[11px] leading-4 text-ink2">
              {dual.subs.map((s, i) => (
                <span key={s.id}>
                  {i > 0 && "  ·  "}
                  {s.label}: <span className="font-bold text-ink">{s.text}</span>
                </span>
              ))}
            </div>
            <div className="mt-1 space-y-0.5">
              {headerExtra.map((c) => (
                  <div key={c.id} className="truncate text-xs text-ink2">
                    {calendarEmoji(c.id) && <span className="me-1">{calendarEmoji(c.id)}</span>}
                    {c.name}: <span className="text-ink">{c.formatted}</span>
                  </div>
                ))}
            </div>
          </div>
          <div className="shrink-0 text-right text-[11px] text-ink2">
            {(() => {
              const moon = moonOf(iso);
              if (!moon) return null;
              return (
                <div title={`روشنایی قرص: ${moon.illumination}٪ · سن ماه: ${moon.ageDays} روز`}>
                  {moon.emoji} {moon.fa} · {faNum(moon.illumination)}٪
                </div>
              );
            })()}
            <div>
              {info.zodiac.western.emoji} برج {info.zodiac.western.fa}
            </div>
            <div>
              {info.zodiac.chinese.animalEmoji} سال {info.zodiac.chinese.animalFa} ({info.zodiac.chinese.element}) — تقویم چینی
            </div>
            <div>روز {faNum(info.dayOfYear)} سال</div>
            <div className="ltr">JD {info.jdn}</div>
          </div>
        </div>
      </div>

      {/* نوار تب‌ها — fade لبه‌ها با mask (بخش ۴: برش «اخبار زنده ا…» دیده نشود) */}
      <div
        className="shrink-0 border-b border-line p-2"
        style={{
          WebkitMaskImage: "linear-gradient(to left, transparent 0, black 14px, black calc(100% - 14px), transparent 100%)",
          maskImage: "linear-gradient(to left, transparent 0, black 14px, black calc(100% - 14px), transparent 100%)",
        }}
      >
        <div className="flex gap-1 overflow-x-auto p-2 text-xs">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`tab shrink-0 ${tab === t.id ? "tab-on" : ""}`}
          >
            {t.label}
            {typeof t.count === "number" && (
              <span className="ms-1 rounded-full bg-panel2/70 px-1.5 text-[11px] text-ink2">{faNum(t.count)}</span>
            )}
          </button>
        ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-4">
        {tab === "occasions" && (
          <ul className="space-y-2">
            {!gamer && hiddenHistory.length > 0 && (
              <li>
                <button
                  onClick={() => setTab("events")}
                  className="w-full rounded-lg border border-dashed border-line px-3 py-2 text-center text-[11px] text-ink2 hover:border-ink3 hover:text-ink"
                >
                  <Icon name="landmark" className="me-1 inline h-3.5 w-3.5" />
                  {faNum(hiddenHistory.length)} رویداد تاریخی این روز در تب «رویدادهای تاریخی» دیده می‌شود — منبع: time.ir
                </button>
              </li>
            )}
            {occList.length === 0 && (
              <Empty
                title={
                  gamer
                    ? "در حالت گیمر فقط رویدادهای گیم (ریلیز، نمایشگاه، تورنمنت) نشان داده می‌شود؛ برای این روز رویداد گیمی ثبت نشده."
                    : "مناسبتی برای این روز ثبت نشده است."
                }
              />
            )}
            {occList.map((o) => (
              <li key={o.id} className="flex gap-3 rounded-lg bg-panel2/70 p-3">
                <Icon name={OCC_TYPE_ICON[o.type] ?? "info"} className="h-6 w-6 shrink-0 text-ink3" />
                <div className="min-w-0">
                  <div className="font-bold text-ink">{o.title}</div>
                  <div className="ltr text-left text-[11px] text-ink3">{o.titleEn}</div>
                  <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
                    <span className="rounded bg-panel2/70 px-1.5 py-0.5 text-ink">{OCC_TYPE_FA[o.type] ?? o.type}</span>
                    <span className="rounded bg-panel2/70 px-1.5 py-0.5 text-ink">{o.region}</span>
                    <span className="rounded bg-panel2/70 px-1.5 py-0.5 text-ink2">تقویم {CAL_FA[o.calendar] ?? o.calendar}</span>
                    {o.sourceRef && (
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300" title={`منبع: ${o.sourceRef}`}>
                        منبع: {o.sourceRef}
                      </span>
                    )}
                  </div>
                  {o.description && <p className="mt-1 text-xs text-ink2">{o.description}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}

        {(tab === "events" || tab === "births" || tab === "deaths") && (
          <div>
            {/* بخش ۱۰: رویدادهای تاریخی رسمی ایران (time.ir) — در تب رویدادهای تاریخی، جدا از مناسبت‌ها */}
            {tab === "events" && hiddenHistory.length > 0 && (
              <div className="mb-2">
                <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] text-ink3">
                  <span>رویدادهای تاریخی ایران — منبع: time.ir · تقویم رسمی</span>
                </div>
                <ul className="space-y-1.5">
                  {hiddenHistory.map((o) => (
                    <li key={`ir-hist-${o.id}`} className="flex gap-3 rounded-lg bg-panel2/70 p-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-panel2/70">
                        <Icon name="landmark" className="h-5 w-5 text-ink3" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm text-ink">{o.title}</div>
                        <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">منبع: {o.sourceRef}</span>
                          {o.region && <span className="rounded bg-panel2/70 px-1.5 py-0.5 text-ink2">{o.region}</span>}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {/* بخش ۵: برچسب منبع + ترجمهٔ ماشینی (وقتی دادهٔ فارسی نبود) */}
            {onThisDay && (
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-ink3">
                <span>منبع: {onThisDay.meta?.sourceLabel ?? "ویکی‌پدیا (CC BY-SA)"}</span>
                {onThisDay.meta?.machineTranslated && (
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-bold text-amber-300">ترجمه ماشینی</span>
                )}
              </div>
            )}
          <ul className="space-y-2">
            {!onThisDay && <Empty title="دسترسی به ویکی‌پدیا ممکن نشد." />}
            {onThisDay && onThisDay[tab].length === 0 && <Empty title="موردی یافت نشد." />}
            {onThisDay?.[tab].map((e, i) => (
              <li key={i} className="flex gap-3 rounded-lg bg-panel2/70 p-3">
                {e.pages[0]?.thumbnail ? (
                   
                  <SmartImage
                    src={e.pages[0].thumbnail}
                    className="h-14 w-14 shrink-0 rounded-md"
                    gradient="from-slate-700 to-slate-800"
                    icon={tab === "births" ? "users" : tab === "deaths" ? "hourglass" : "landmark"}
                  />
                ) : (
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-md bg-panel2/70">
                    <Icon name={tab === "births" ? "users" : tab === "deaths" ? "hourglass" : "landmark"} className="h-6 w-6 text-ink3" />
                  </span>
                )}
                <div className="min-w-0" dir={onThisDay?.meta?.machineTranslated ? "rtl" : "ltr"} style={{ textAlign: onThisDay?.meta?.machineTranslated ? "right" : "left" }}>
                  {e.year !== 0 && (
                    <span className="me-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-300 ltr">
                      {e.year <= 0 ? `${faNum(1 - e.year)} پ.م` : faNum(Math.abs(e.year))}{e.year < 0 ? " پ.م" : ""}
                    </span>
                  )}
                  <span className="text-sm text-ink">{e.text}</span>
                  {e.originalText && (
                    <span className="mt-0.5 block text-[11px] leading-4 text-ink3 ltr text-left" title="متن اصلی ویکی‌پدیا">
                      {e.originalText}
                    </span>
                  )}
                  <div className="mt-1 flex flex-wrap gap-1">
                    {e.pages.map((p) => (
                      <a
                        key={p.title}
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded bg-panel2/70 px-1.5 py-0.5 text-[11px] text-sky-300 hover:underline"
                      >
                        {p.title}
                      </a>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          </div>
        )}

        {tab === "holidays" && (
          <div className="space-y-4">
            <div>
              <h4 className="mb-2 text-xs font-bold text-ink2">تعطیلات رسمی کشورها (این تاریخ)</h4>
              {publicHolidays.length === 0 ? (
                <Empty title="تعطیلی رسمی در کشورهای پایش‌شده نیست." />
              ) : (
                <ul className="grid gap-1.5 sm:grid-cols-2">
                  {publicHolidays.map((h, i) => (
                    <li key={i} className="flex items-center gap-2 rounded-lg bg-panel2/70 px-3 py-2 text-sm">
                      <Icon name="flag" className="h-5 w-5 shrink-0 text-ink2" />
                      <div className="ltr min-w-0 text-left">
                        <div className="truncate font-semibold text-ink">{h.name}</div>
                        <div className="truncate text-[11px] text-ink3">{h.localName}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {onThisDay && onThisDay.holidays.length > 0 && (
              <div>
                <h4 className="mb-2 text-xs font-bold text-ink2">روزهای بزرگداشت و آیین‌ها (ویکی‌پدیا)</h4>
                <ul className="space-y-1.5">
                  {onThisDay.holidays.map((h, i) => (
                    <li key={i} className="ltr rounded-lg bg-panel2/70 px-3 py-2 text-left text-sm text-ink">
                      {h.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === "calendars" && (
          <div className="space-y-4">
            {(["living", "religious", "regional", "historical-iran", "ancient", "technical"] as const).map((g) => {
              const list = info.calendars.filter((c) => c.group === g);
              if (!list.length) return null;
              return (
                <div key={g}>
                  <h4 className="mb-2 text-xs font-bold text-emerald-300">{GROUP_FA[g]}</h4>
                  <ul className="space-y-1.5">
                    {list.map((c) => (
                      <li key={c.id} className="rounded-lg bg-panel2/70 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm text-ink">{c.name}</span>
                          <span className="ltr text-left text-sm font-semibold text-white">{c.formatted}</span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-ink3">
                          <span className="ltr">{c.nameEn}</span>
                          {c.note && <span>{c.note}</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}

        {tab === "news" && (
          <ul className="space-y-2">
            {newsList.length === 0 && (
              <Empty
                title={
                  gamer && news.length > 0
                    ? "در حالت گیمر فقط اخبار «بازی» این روز نمایش داده می‌شود و خبر گیمی ثبت نشده است."
                    : isToday
                      ? "هنوز خبری برای امروز دریافت نشده. از تب اخبار «به‌روزرسانی زنده» را بزنید."
                      : "خبری از این روز در پایگاه داده نیست (رادار فقط از زمان راه‌اندازی خبر ذخیره می‌کند)."
                }
              />
            )}
            {newsList.map((a) => {
              const cat = CATEGORY_MAP[a.category as CategoryId];
              return (
                <li key={a.id}>
                  <a href={a.url} target="_blank" rel="noopener noreferrer" className="block rounded-lg bg-panel2/70 p-3 hover:bg-panel2">
                    <div className="mb-1 flex min-w-0 items-center justify-between gap-2 text-[11px] text-ink3">
                      <span className="min-w-0 truncate" style={{ color: cat?.accent }}>
                        {cat && <Icon name={CATEGORY_ICON[cat.id] ?? "info"} className="me-1 inline h-3.5 w-3.5" />}
                        {cat?.label} · {a.source}
                      </span>
                      <TimeAgo date={a.publishedAt} className="shrink-0" />
                    </div>
                    <div dir={a.language === "fa" ? "rtl" : "ltr"} className="line-clamp-2 break-words text-sm font-semibold text-ink [overflow-wrap:anywhere]">
                      {a.title}
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
