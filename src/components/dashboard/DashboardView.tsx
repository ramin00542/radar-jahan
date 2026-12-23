"use client";

import { useEffect, useRef } from "react";
import { CATEGORIES } from "@/lib/feeds";
import { formatDualDate, JALALI_MONTH_TITLE_INFO, JALALI_MONTH_TITLES } from "@/lib/calendars";
import { OCC_TYPE_FA } from "@/lib/occasion-categories";
import { faNum } from "@/lib/format";
import { pickCalendars, useSettings } from "@/lib/settings";
import { useCalendar } from "@/lib/calendar-context";
import LiveClock from "@/components/common/LiveClock";
import NewsCard from "@/components/news/NewsCard";
import NewsTicker from "@/components/news/NewsTicker";
import RatesTicker from "@/components/common/RatesTicker";
import RefreshButton from "@/components/common/RefreshButton";
import SmartImage from "@/components/common/SmartImage";
import TimeAgo from "@/components/common/TimeAgo";
import Icon, { CATEGORY_ICON, OCC_TYPE_ICON, calendarIcon, type IconName } from "@/components/common/Icon";
import { Empty, SectionTitle } from "@/components/common/Bits";
import type { DashboardData } from "@/lib/dashboard";
import type { NavTarget } from "@/lib/types";

const HIJRI_MONTHS_FA = ["محرم", "صفر", "ربیع‌الاول", "ربیع‌الثانی", "جمادی‌الاول", "جمادی‌الثانی", "رجب", "شعبان", "رمضان", "شوال", "ذی‌القعده", "ذی‌الحجه"];

/** رنگ نقطه/آیکون هر نوع مناسبت — هم‌خوان با لجند تقویم */
const OCC_TYPE_COLOR: Record<string, string> = {
  holiday: "#f87171",
  international: "#38bdf8",
  religious: "#34d399",
  festival: "#e879f9",
  weird: "#fbbf24",
  national: "#fb923c",
  awareness: "#a78bfa",
  gaming: "#f472b6",
  history: "#94a3b8",
};

function Stat({ label, value, icon }: { label: string; value: string | number; icon: IconName }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-line/80 bg-panel2/50 px-3 py-2.5">
      <span className="icon-tile h-8 w-8 text-brand">
        <Icon name={icon} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <div className="tnum text-lg font-black leading-6 text-white">{value}</div>
        <div className="text-[11px] leading-4 text-ink2">{label}</div>
      </div>
    </div>
  );
}

/** تزئین هویتی: حلقه‌های رادار با نقاط سیگنال */
function RadarRings({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <circle cx="100" cy="100" r="84" fill="none" stroke="rgba(52,211,153,0.10)" strokeWidth="1" />
      <circle cx="100" cy="100" r="60" fill="none" stroke="rgba(52,211,153,0.10)" strokeWidth="1" />
      <circle cx="100" cy="100" r="36" fill="none" stroke="rgba(52,211,153,0.12)" strokeWidth="1" />
      <line x1="100" y1="10" x2="100" y2="190" stroke="rgba(52,211,153,0.06)" strokeWidth="1" />
      <line x1="10" y1="100" x2="190" y2="100" stroke="rgba(52,211,153,0.06)" strokeWidth="1" />
      <circle cx="128" cy="58" r="3.5" fill="#34d399" opacity="0.55" />
      <circle cx="70" cy="132" r="2.5" fill="#38bdf8" opacity="0.45" />
      <circle cx="118" cy="150" r="2" fill="#34d399" opacity="0.35" />
    </svg>
  );
}

/** آیکون کوچک نوع مناسبت — جایگزین ایموجی per-occasion */
function OccIcon({ type, className = "h-4 w-4" }: { type: string; className?: string }) {
  const color = OCC_TYPE_COLOR[type] ?? "#94a3b8";
  return (
    <span
      className="icon-tile h-8 w-8"
      style={{ backgroundColor: `${color}14`, borderColor: `${color}30`, color }}
    >
      <Icon name={(OCC_TYPE_ICON[type] ?? "info") as IconName} className={className} />
    </span>
  );
}

export default function DashboardView({
  data,
  onNavigate,
  onRefreshed,
}: {
  data: DashboardData;
  onNavigate: (t: NavTarget) => void;
  onRefreshed: () => void;
}) {
  const { settings } = useSettings();
  // اصل ۱: تقویم اصلی از CalendarContext سراسری می‌آید
  const { calendar: primaryCalendar, todayIso } = useCalendar();
  const info = data.todayInfo;
  const picked = pickCalendars(info.calendars, primaryCalendar, settings);
  const pri = picked.primary;
  // اصل ۳: بزرگ = تاریخ تقویم اصلی · کوچک = دو تقویم دیگر
  const dual = formatDualDate(primaryCalendar, info.iso);
  const countMap = Object.fromEntries(data.byCategory.map((c) => [c.category, c.count]));
  // بخش ۶: نوار «فوری» فقط از منابع خبری (بدون تلگرام «تأییدنشده») و بدون تکراری/کم‌ارزش
  const latest = [...data.top]
    .filter((a) => !a.sourceId?.startsWith("tg-"))
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, 24);
  // اگر «امروزِ» کلاینت با دادهٔ SSR فرق داشت (مثلاً تاریخ سرور قدیمی است)، داشبورد با تاریخ دستگاه کاربر دوباره لود می‌شود
  const refetchRef = useRef(onRefreshed);
  useEffect(() => {
    refetchRef.current = onRefreshed;
  }, [onRefreshed]);
  const lastTodayRef = useRef<string | null>(null);
  useEffect(() => {
    if (!todayIso) return;
    if (lastTodayRef.current === null) {
      lastTodayRef.current = todayIso;
      if (info.iso !== todayIso) refetchRef.current(); // اولین mount — همگام‌سازی با ساعت کاربر
      return;
    }
    if (lastTodayRef.current !== todayIso) {
      // نیمه‌شب تهران — دادهٔ «امروز» تازه شود
      lastTodayRef.current = todayIso;
      refetchRef.current();
    }
  }, [todayIso, info.iso]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const gamer = settings.gamerMode;

  // اگر دیتابیس تازه از صفر شروع شده، هر ۵ ثانیه دیتای داشبورد را تازه‌گیری کن
  const empty = data.total === 0;
  useEffect(() => {
    if (!empty) return;
    pollRef.current = setInterval(() => onRefreshed(), 5000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [empty, onRefreshed]);

  const todayOccasions = gamer ? data.todayOccasions.filter((o) => o.type === "gaming") : data.todayOccasions;

  return (
    <main className="space-y-6 sm:space-y-8">
      {/* ============ هیرو — کنسول رادار ============ */}
      <section className="panel fade-up relative overflow-hidden">
        {/* تزئین: حلقه‌های رادار و شفق */}
        <RadarRings className="pointer-events-none absolute -start-24 -top-24 h-[22rem] w-[22rem] opacity-70" />
        <div className="pointer-events-none absolute -end-28 -top-28 h-80 w-80 rounded-full bg-teal-400/10 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -end-10 -top-10 h-44 w-44 opacity-[0.16]" aria-hidden="true">
          <div className="radar-sweep h-full w-full" />
        </div>

        <div className="relative grid gap-7 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_335px] lg:gap-9">
          <div className="min-w-0 space-y-4">
            {/* وضعیت زنده */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 font-semibold text-emerald-300">
                <span className="relative h-2 w-2">
                  <span className="radar-sweep absolute inset-0" />
                  <span className="absolute inset-[3px] rounded-full bg-emerald-400" />
                </span>
                زنده
              </span>
              <span>{faNum(data.sourcesCount)} منبع فعال</span>
              <span className="text-ink3">·</span>
              {data.fresh.triggered ? (
                <span>در حال به‌روزرسانی…</span>
              ) : data.fresh.last ? (
                <span>
                  آخرین به‌روزرسانی <TimeAgo date={data.fresh.last} />
                </span>
              ) : (
                <span>اولین دریافت…</span>
              )}
            </div>

            <h1 className="text-[26px] font-black leading-[1.3] tracking-tight text-white sm:text-[34px]">
              رادار خبری جهان
              <span className="block bg-gradient-to-l from-emerald-300 via-teal-200 to-sky-400 bg-clip-text text-transparent">
                همه دسته‌ها، همه تقویم‌ها، یک‌جا
              </span>
            </h1>
            <p className="max-w-xl text-[13.5px] leading-7 text-ink2">
              جمع‌آوری زنده اخبار از {faNum(data.sourcesCount || 90)}+ رسانه معتبر دنیا در دسته‌های بازی، فیلم و سریال،
              جنگ، اقتصاد، هوش مصنوعی و… به همراه تقویم چندتمدنی و رویدادهای تاریخی هر روز.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button onClick={() => onNavigate({ tab: "news" })} className="btn btn-primary">
                <Icon name="news" className="h-4 w-4" />
                مشاهده همه اخبار
              </button>
              <button onClick={() => onNavigate({ tab: "calendar", calDate: info.iso })} className="btn btn-ghost">
                <Icon name="calendar" className="h-4 w-4" />
                تقویم جهانی
              </button>
              <RefreshButton onDone={onRefreshed} />
            </div>

            {/* شاخص‌ها */}
            <div className="grid max-w-lg grid-cols-3 gap-2 pt-2">
              <Stat icon="news" label="کل خبرها" value={faNum(data.total.toLocaleString("en-US"))} />
              <Stat icon="clock" label="۲۴ ساعت اخیر" value={faNum(data.last24)} />
              <Stat icon="grid" label="دسته‌بندی" value={faNum(data.categoriesCount)} />
            </div>
          </div>

          {/* کنسول: ساعت + قیمت لحظه‌ای */}
          <aside className="flex min-w-0 flex-col items-stretch gap-3">
            <div className="rounded-2xl border border-line/80 bg-panel2/60 p-4">
              <LiveClock />
            </div>
            {/* قیمت لحظه‌ای دلار/یورو/سکه/طلا و بیت‌کوین/اتریوم — کش ۵ دقیقه‌ای */}
            <RatesTicker />
          </aside>
        </div>
      </section>

      {/* نوار خبر فوری — سرعت آرام و ثابت (~۳۰px/s) مستقل از تعداد خبرها */}
      <NewsTicker
        items={latest.map((a) => ({ id: a.id, title: a.title, url: a.url, language: a.language }))}
      />

      {/* ============ امروز + مناسبت‌ها + در چنین روزی ============ */}
      <section className="grid gap-4 lg:grid-cols-3">
        {/* امروز — کارت تقویم اصلی */}
        <div className="panel fade-up d1 min-w-0 p-5 lg:col-span-1">
          <SectionTitle
            icon="calendar"
            title="امروز"
            action={
              <button onClick={() => onNavigate({ tab: "calendar", calDate: info.iso })} className="text-xs font-semibold text-emerald-400 hover:underline">
                جزئیات روز ←
              </button>
            }
          />
          <div className="mb-4 text-center">
            <div className="text-xs text-ink2">{info.weekdayFa}</div>
            {pri.day > 0 ? (
              <>
                {/* بزرگ: تاریخ کامل تقویم اصلی (مثلاً ۱۴ شهریور ۱۴۰۳ یا ۱۴ شهریور ۲۵۸۳) */}
                <div className="mt-1.5 flex items-center justify-center gap-2.5 text-[30px] font-black leading-tight text-white sm:text-[34px]">
                  <Icon name={calendarIcon(pri.id)} className="h-7 w-7 shrink-0 text-gold sm:h-8 sm:w-8" />
                  {dual.primaryText}
                </div>
                {/* عنوان کهن «گان» — فقط برای شمسی؛ در شاهنشاهی متن بزرگ خودش نام «گان» دارد (بدون تکرار) */}
                {primaryCalendar === "persian" && (
                  <div
                    className="mt-2 inline-block rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-300"
                    title={JALALI_MONTH_TITLE_INFO[(info.jalali.month - 1 + 12) % 12]}
                  >
                    {JALALI_MONTH_TITLES[(info.jalali.month - 1 + 12) % 12]}
                  </div>
                )}
                {/* کوچک: دو تقویم دیگر همان روز (اصل ۳) */}
                <div className="mt-2 text-[11px] leading-4 text-ink2">
                  {dual.subs.map((s, i) => (
                    <span key={s.id}>
                      {i > 0 && "  ·  "}
                      {s.label}: <span className="font-bold text-ink">{s.text}</span>
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className="mt-1.5 text-2xl font-black text-white">{pri.formatted}</div>
            )}
            {gamer && (
              <div className="mt-2 inline-flex items-center gap-1 text-[11px] text-fuchsia-300">
                <Icon name="gamepad" className="h-3.5 w-3.5" />
                حالت گیمر فعال است
              </div>
            )}
          </div>
          <ul className="space-y-1 text-[13px]">
            {picked.secondary && (
              <li key={picked.secondary.id} className="flex items-center justify-between gap-2 rounded-lg bg-panel2/60 px-3 py-1.5">
                <span className="flex min-w-0 items-center gap-1.5 truncate text-ink2">
                  <Icon name={calendarIcon(picked.secondary.id)} className="h-3.5 w-3.5 shrink-0 text-ink3" />
                  {picked.secondary.name}
                </span>
                <span className="ltr tnum min-w-0 truncate text-left font-medium text-ink">{picked.secondary.formatted}</span>
              </li>
            )}
            {picked.others.slice(0, 10).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg bg-panel2/60 px-3 py-1.5">
                <span className="flex min-w-0 items-center gap-1.5 truncate text-ink2">
                  <Icon name={calendarIcon(c.id)} className="h-3.5 w-3.5 shrink-0 text-ink3" />
                  {c.name}
                </span>
                <span className="ltr tnum min-w-0 truncate text-left font-medium text-ink">{c.formatted}</span>
              </li>
            ))}
            {picked.others.length > 10 && (
              <li className="pt-1 text-center text-[11px] text-ink3">+{faNum(picked.others.length - 10)} تقویم دیگر در تب تقویم</li>
            )}
          </ul>
          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-ink2">
            <span className="rounded-lg border border-line bg-panel2/60 px-2 py-1">
              {info.zodiac.western.emoji} برج {info.zodiac.western.fa}
            </span>
            <span className="rounded-lg border border-line bg-panel2/60 px-2 py-1">
              {info.zodiac.chinese.animalEmoji} سال {info.zodiac.chinese.animalFa} — تقویم چینی
            </span>
            <span className="tnum rounded-lg border border-line bg-panel2/60 px-2 py-1">
              روز {faNum(info.dayOfYear)} سال · هفته {faNum(info.weekNumber)}
            </span>
          </div>
          {data.iranOfficial && (
            <div className="divider-h mt-3 pt-3 text-[11px] leading-5 text-ink2">
              <span className="me-1 inline-flex items-center gap-1 align-middle">
                <Icon name="iranflag" className="inline-block h-3.5 w-3.5" strokeWidth={1.2} />
                قمری ایران (رسمی):
              </span>
              {data.iranOfficial.hijri ? (
                <span className="tnum font-bold text-ink">
                  {faNum(data.iranOfficial.hijri.d)} {HIJRI_MONTHS_FA[data.iranOfficial.hijri.m - 1] ?? ""} {faNum(data.iranOfficial.hijri.y)} · منبع: time.ir
                </span>
              ) : (
                <span className="tnum font-bold text-ink" title="خارج از بازهٔ فایل تعطیلات — از ام‌القورا با برچسب تقریبی استفاده می‌شود">
                  {faNum(info.hijri.day)} {HIJRI_MONTHS_FA[info.hijri.month - 1] ?? ""} {faNum(info.hijri.year)} · تقریبی
                </span>
              )}
              {data.iranOfficial.holidays.length > 0 && (
                <span className="ms-1 rounded bg-red-500/15 px-1.5 py-0.5 font-bold text-red-300">
                  تعطیل رسمی: {data.iranOfficial.holidays.join(" ، ")}
                </span>
              )}
            </div>
          )}
        </div>

        {/* مناسبت‌های امروز */}
        <div className="panel fade-up d2 min-w-0 p-5">
          <SectionTitle icon={gamer ? "gamepad" : "sparkle"} title={gamer ? "رویدادهای گیم امروز" : "مناسبت‌های امروز"} />
          {todayOccasions.length === 0 ? (
            <Empty
              icon={gamer ? "gamepad" : "sparkle"}
              title={gamer ? "امروز رویداد گیمی ثبت نشده" : "مناسبت ثبت‌شده‌ای برای امروز نیست"}
              hint={gamer ? "آخرین اخبار بازی را در تب اخبار دنبال کنید." : undefined}
            />
          ) : (
            <ul className="max-h-80 space-y-1.5 overflow-auto pe-1">
              {todayOccasions.map((o) => (
                <li key={o.id} className="flex items-start gap-2.5 rounded-lg bg-panel2/60 px-3 py-2 transition hover:bg-panel2">
                  <OccIcon type={o.type} />
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold leading-5 text-ink">{o.title}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink3">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: OCC_TYPE_COLOR[o.type] ?? "#94a3b8" }} />
                      {o.region} · {OCC_TYPE_FA[o.type] ?? o.type}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* در چنین روزی */}
        <div className="panel fade-up d3 min-w-0 p-5">
          <SectionTitle icon="landmark" title="در چنین روزی" />
          {data.onThisDay.length === 0 ? (
            <Empty icon="hourglass" title="در حال دریافت رویدادهای تاریخی…" />
          ) : (
            <>
              {data.onThisDay[0]?.machineTranslated && (
                <div className="mb-2 text-[11px] text-ink3">
                  منبع: ویکی‌پدیا انگلیسی (CC BY-SA) ·{" "}
                  <span className="rounded bg-amber-400/12 px-1.5 py-0.5 font-bold text-amber-300">ترجمه ماشینی</span>
                </div>
              )}
              <ul className="max-h-80 space-y-1.5 overflow-auto pe-1">
                {data.onThisDay.map((e, i) => (
                  <li key={i} className="rounded-lg bg-panel2/60 px-3 py-2 transition hover:bg-panel2">
                    <span className="tnum ltr me-2 inline-block rounded bg-amber-400/12 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                      {e.year <= 0 ? `${faNum(1 - e.year)} پ.م` : faNum(Math.abs(e.year))}{e.year < 0 ? " پ.م" : ""}
                    </span>
                    <span className="inline text-[13px] leading-6 text-ink2" dir={e.machineTranslated ? "rtl" : "ltr"} style={{ unicodeBidi: "isolate" }}>
                      {e.text}
                    </span>
                    {e.url && (
                      <a
                        href={e.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ms-2 inline-flex items-center gap-0.5 rounded bg-white/[0.06] px-1.5 py-0.5 text-[11px] text-sky-300 hover:underline"
                      >
                        منبع
                        <Icon name="external" className="h-3 w-3" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>

      {/* ============ مناسبت‌های پیش رو ============ */}
      {data.upcoming.filter((u) => !gamer || u.items.some((i) => i.type === "gaming")).length > 0 && (
        <section className="panel fade-up p-4 sm:p-5">
          <SectionTitle
            icon={gamer ? "gamepad" : "clock"}
            title={gamer ? "رویدادهای گیم پیش رو" : "مناسبت‌های پیش رو (۱۴ روز آینده)"}
            action={
              <button onClick={() => onNavigate({ tab: "calendar" })} className="text-xs font-semibold text-emerald-400 hover:underline">
                تقویم کامل ←
              </button>
            }
          />
          <div className="hscroll pb-1">
            {data.upcoming
              .filter((u) => !gamer || u.items.some((i) => i.type === "gaming"))
              .map((u) => {
                const items = gamer ? u.items.filter((i) => i.type === "gaming") : u.items;
                // اصل ۳: بزرگ = تقویم اصلی · کوچک = دو تقویم دیگر (همان روزِ ISO)
                const ud = formatDualDate(primaryCalendar, u.iso);
                return (
                  <button
                    key={u.iso}
                    onClick={() => onNavigate({ tab: "calendar", calDate: u.iso })}
                    title={`${ud.primaryText} — ${ud.subs.map((s) => `${s.label}: ${s.text}`).join(" · ")}`}
                    className="panel panel-hover w-44 shrink-0 scroll-ms-2 p-3 text-right"
                  >
                    <div className="text-[11px] text-ink2">{u.weekdayFa}</div>
                    <div className="tnum mt-0.5 text-lg font-black text-white">
                      {ud.primaryDayMonth} <span className="text-xs font-bold text-ink3">{ud.primaryYearText}</span>
                    </div>
                    <div className="truncate text-[11px] text-ink3" title={ud.subs.map((s) => `${s.label}: ${s.text}`).join(" · ")}>
                      {ud.subs.map((s) => s.text).join(" · ")}
                    </div>
                    <ul className="mb-1 mt-2.5 space-y-1">
                      {items.slice(0, 3).map((it, i) => (
                        <li key={i} className="line-clamp-1 flex items-center gap-1.5 text-xs text-ink2">
                          <Icon name={(OCC_TYPE_ICON[it.type] ?? "info") as IconName} className="h-3 w-3 shrink-0 text-ink3" />
                          <span className="line-clamp-1">{it.title}</span>
                        </li>
                      ))}
                      {items.length > 3 && <li className="text-[11px] text-ink3">+{faNum(items.length - 3)} مورد دیگر</li>}
                    </ul>
                  </button>
                );
              })}
          </div>
        </section>
      )}

      {/* ============ دسته‌بندی‌های رادار ============ */}
      <section className="fade-up">
        <SectionTitle
          icon="grid"
          title="دسته‌بندی‌های رادار"
          action={
            <button onClick={() => onNavigate({ tab: "news" })} className="text-sm font-semibold text-emerald-400 hover:underline">
              همه اخبار ←
            </button>
          }
        />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CATEGORIES.map((cat) => {
            const items = data.top.filter((a) => a.category === cat.id);
            return (
              <div key={cat.id} className="panel flex flex-col overflow-hidden">
                {/* سربرگ آرام: کاشی آیکون رنگ دسته + شمارنده */}
                <button
                  onClick={() => onNavigate({ tab: "news", newsFilter: { category: cat.id } })}
                  className="flex w-full items-center justify-between px-4 py-3 transition hover:bg-white/[0.03]"
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className="icon-tile h-9 w-9"
                      style={{ backgroundColor: `${cat.accent}14`, borderColor: `${cat.accent}2e`, color: cat.accent }}
                    >
                      <Icon name={CATEGORY_ICON[cat.id] ?? "info"} className="h-4.5 w-4.5" strokeWidth={1.6} />
                    </span>
                    <span className="text-sm font-bold text-ink">{cat.label}</span>
                  </span>
                  <span className="tnum rounded-full border border-line bg-panel2/70 px-2 py-0.5 text-[11px] text-ink2">
                    {faNum(countMap[cat.id] ?? 0)} خبر
                  </span>
                </button>
                <div className="flex flex-1 flex-col divide-y divide-line/60 border-t border-line/60">
                  {items.length === 0 ? (
                    <p className="p-4 text-xs text-ink3">
                      {empty ? "رادار در حال دریافت اولین اخبار است…" : "خبری در این دسته هنوز ثبت نشده."}
                    </p>
                  ) : (
                    items.map((a) => (
                      // ردیف‌های با خط رنگی دسته — «بهتر دیده بشه از کدوم بخش هست»
                      <a
                        key={a.id}
                        href={a.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex gap-3 border-s-2 p-3 transition hover:bg-white/[0.03]"
                        style={{ borderInlineStartColor: `${cat.accent}66` }}
                      >
                        {a.imageUrl && (
                          <SmartImage
                            src={a.imageUrl}
                            className="h-12 w-16 shrink-0 rounded-md"
                            gradient={cat.color}
                            icon={CATEGORY_ICON[cat.id] ?? "news"}
                            label={a.source}
                          />
                        )}
                        <div className="min-w-0">
                          <div
                            dir={a.language === "fa" ? "rtl" : "ltr"}
                            className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink2 group-hover:text-ink"
                          >
                            {a.title}
                          </div>
                          <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px]">
                            <span className="shrink-0 font-semibold" style={{ color: cat.accent }}>
                              {a.source}
                            </span>
                            <span className="shrink-0 text-ink3">·</span>
                            <TimeAgo date={a.publishedAt} />
                          </div>
                        </div>
                      </a>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ============ داغ‌ترین‌ها + تازه‌ترین‌ها ============ */}
      <section className="grid gap-4 lg:grid-cols-4">
        <div className="panel fade-up min-w-0 p-5 lg:col-span-1">
          <SectionTitle icon="fire" title="داغ‌ترین کلیدواژه‌ها (۲۴ ساعت)" />
          <div className="flex flex-wrap gap-1.5">
            {data.trending.length === 0 && <p className="text-xs text-ink3">پس از اولین دریافت اخبار نمایش داده می‌شود.</p>}
            {data.trending.map((t, i) => (
              <button
                key={t.word}
                onClick={() => onNavigate({ tab: "news", newsFilter: { q: t.word } })}
                className="chip"
                style={{ fontSize: `${Math.max(11, 16 - i * 0.2)}px` }}
              >
                {t.word} <span className="tnum text-[11px] text-ink3">{faNum(t.count)}</span>
              </button>
            ))}
          </div>
          <h3 className="divider-h mb-2 mt-5 pt-4 text-[13px] font-bold text-ink2">پرکارترین منابع</h3>
          <ul className="space-y-1 text-xs">
            {data.bySource.slice(0, 8).map((s) => (
              <li key={s.source} className="flex justify-between gap-2 text-ink2">
                <span className="truncate">{s.source}</span>
                <span className="tnum shrink-0">{faNum(s.count)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0 lg:col-span-3">
          <SectionTitle icon="news" title="تازه‌ترین‌ها" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {latest.slice(0, 9).map((a) => (
              <NewsCard key={a.id} article={a} />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
