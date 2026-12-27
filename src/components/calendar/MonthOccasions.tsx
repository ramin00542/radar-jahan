"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { faNum } from "@/lib/format";
import { CategoryIcon } from "@/components/common/CategoryIcon";
import Icon from "@/components/common/Icon";
import { Empty, ErrorBox, SectionTitle } from "@/components/common/Bits";
import { normOccasionTitle, OCC_CATEGORIES, OCC_CATEGORY_MAP, RELIABILITY_FA, RELIABILITY_DESC, SHAHANSHAHI_NOTE, type MonthDayRow, type MonthOccasionItem, type OccCategoryId, type Reliability } from "@/lib/occasion-categories";

export interface MonthOccasionsResponse {
  ok: boolean;
  error?: string;
  monthLabel: string;
  calendarLabel?: string;
  wikidata: { count: number; extractedAt: string; sourceUrl: string };
  days: MonthDayRow[];
  regions: string[];
  cachedAt: string;
}

const REL_STYLE: Record<Reliability, string> = {
  official: "bg-emerald-500/15 text-emerald-300",
  credible: "bg-sky-500/15 text-sky-300",
  community: "bg-amber-500/15 text-amber-300",
};

interface Props {
  /** اولین روز ماه در گرید تقویم اصلی (ISO) */
  anchorIso: string;
  /** تقویم اصلی سایت — برای تعیین ماهِ نمایش */
  calendar: "persian" | "shahanshahi" | "gregorian";
  todayIso: string;
  /** روز انتخاب‌شده در گرید — تغییرش لیست را به همان روز اسکرول می‌کند */
  selectedIso: string | null;
  /** حالت گیمر: فقط مناسبت‌های گیم (بخش ۱۱) */
  gamer?: boolean;
}

export default function MonthOccasions({ anchorIso, calendar, todayIso, selectedIso, gamer = false }: Props) {
  const [data, setData] = useState<MonthOccasionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [cats, setCats] = useState<Set<OccCategoryId>>(new Set());
  const [region, setRegion] = useState("all");
  const scrolledOnce = useRef(false);

  // دستهٔ «تاریخی» سمت سرور پیش‌فرض پنهان است — انتخاب چیپش → hist=1
  const wantsHistorical = cats.has("historical");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ date: anchorIso, calendar, today: todayIso || anchorIso });
    if (gamer) params.set("category", "gaming");
    if (wantsHistorical) params.set("hist", "1");
    fetch(`/api/occasions/month?${params}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j: MonthOccasionsResponse) => {
        if (!alive) return;
        if (j.ok) setData(j);
        else setError(j.error ?? "دریافت داده ممکن نشد");
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setError("ارتباط با سرور برقرار نشد — دادهٔ کش‌شده تا جایی که هست نمایش داده می‌شود");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [anchorIso, calendar, todayIso, gamer, wantsHistorical]);

  // اسکرول‌سینک: لمس خانه در تقویم → لیست به همان روز می‌رود (بخش ۱۰)
  useEffect(() => {
    if (!selectedIso) return;
    if (!scrolledOnce.current) {
      scrolledOnce.current = true; // اولین انتخاب (امروز هنگام لود) اسکرول نمی‌کند
      return;
    }
    const el = document.getElementById(`occ-day-${selectedIso}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedIso]);

  /** فیلتر محلی: جستجو + دسته‌ها (چندانتخابی) + کشور/شهر */
  const visibleDays = useMemo(() => {
    if (!data) return [];
    const needle = normOccasionTitle(q);
    return data.days.map((d) => {
      let items: MonthOccasionItem[] = d.occasions;
      if (gamer) items = items.filter((o) => o.categories.includes("gaming"));
      if (cats.size > 0) items = items.filter((o) => o.categories.some((c) => cats.has(c)));
      if (region !== "all") items = items.filter((o) => o.region === region);
      if (needle) {
        items = items.filter((o) => {
          const hay = `${normOccasionTitle(o.title)} ${o.titleEn ? normOccasionTitle(o.titleEn) : ""} ${normOccasionTitle(o.region)}`;
          return hay.includes(needle);
        });
      }
      return { ...d, occasions: items };
    });
  }, [data, q, cats, region, gamer]);

  const total = visibleDays.reduce((s, d) => s + d.occasions.length, 0);
  const toggleCat = (id: OccCategoryId) =>
    setCats((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section className="panel mt-2 p-4" aria-label="همه مناسبت‌های این ماه">
      <SectionTitle
        icon="list"
        title={`همهٔ مناسبت‌های این ماه${data ? ` — ${data.monthLabel}` : ""}`}
        action={
          <div className="text-[11px] text-ink2">
            {loading ? "در حال بارگذاری…" : `${faNum(total)} مناسبت در ${faNum(visibleDays.filter((d) => d.occasions.length).length)} روز`}
          </div>
        }
      />

      {/* لجند اعتبار منابع — اولویت رسمی > معتبر > مشارکتی */}
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink3">
        <span>اعتبار منبع:</span>
        {(Object.keys(RELIABILITY_FA) as Reliability[]).map((r) => (
          <span key={r} className="flex items-center gap-1" title={RELIABILITY_DESC[r]}>
            <span className={`rounded px-1.5 py-0.5 font-bold ${REL_STYLE[r]}`}>{RELIABILITY_FA[r]}</span>
          </span>
        ))}
        <span>· هر مناسبت لینک منبع دارد؛ آیتم بدون منبع نمایش داده نمی‌شود</span>
        {data && (
          <a href={data.wikidata.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-amber-300/80 hover:underline" title="روزهای خاص/ملی از ویکی‌داده (P837)">
            + {faNum(data.wikidata.count)} روز از ویکی‌داده (مشارکتی)
          </a>
        )}
      </div>

      {/* کنترل‌ها: جستجو + فیلتر دسته + کشور/شهر */}
      {!gamer && (
        <div className="mb-3 space-y-2">
          <div className="flex flex-wrap gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="جستجو در مناسبت‌های این ماه…"
              aria-label="جستجوی مناسبت"
              className="input min-w-52 flex-1"
            />
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              aria-label="فیلتر کشور/شهر"
              className="input"
            >
              <option value="all">همهٔ کشورها و شهرها</option>
              {(data?.regions ?? []).map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="فیلتر دسته‌ها (چندانتخابی)">
            {OCC_CATEGORIES.map((c) => {
              const on = cats.has(c.id);
              return (
                <button
                  key={c.id}
                  onClick={() => toggleCat(c.id)}
                  aria-pressed={on}
                  title={`دستهٔ ${c.label} — چندانتخابی${c.id === "historical" ? " (پیش‌فرض پنهان — رویدادهای تاریخی از مناسبت‌ها جدا می‌مانند)" : ""}`}
                  className={`chip ${on ? "chip-on" : ""}`}
                  style={on ? { backgroundColor: c.color, borderColor: c.color, color: "#020617" } : { borderColor: `${c.color}55`, backgroundColor: `${c.color}12`, color: "var(--color-ink)" }}
                >
                  <CategoryIcon id={c.id} className="h-3.5 w-3.5 shrink-0" />
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {gamer && (
        <p className="mb-3 rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/10 px-3 py-2 text-xs text-fuchsia-200">
          <Icon name="gamepad" className="me-1 inline h-3.5 w-3.5" />
          حالت گیمر: این فهرست فقط رویدادهای گیم را نشان می‌دهد — مناسبت‌های دیگر پنهان‌اند.
        </p>
      )}

      {error && (
        <div className="mb-3">
          <ErrorBox title={error} />
        </div>
      )}

      {/* ردیف‌های روزبه‌روز */}
      <div className="space-y-2">
        {visibleDays.map((d) => {
          if (!d.occasions.length) return null;
          const isSel = d.iso === selectedIso;
          return (
            <article
              key={d.iso}
              id={`occ-day-${d.iso}`}
              className={`scroll-mt-24 rounded-xl border p-3 transition ${isSel ? "border-emerald-400 bg-emerald-500/10" : d.isToday ? "border-sky-400/60 bg-sky-500/5" : "border-line bg-panel2/70"}`}
            >
              {/* سربرگ روز — تاریخ در ۴ تقویم + یک پرچم ایران در صورت وجود مناسبت رسمی */}
              <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line/70 pb-2">
                <span className={`text-base font-black ${d.isHoliday ? "text-red-400" : "text-white"}`}>{faNum(Number(d.iso.slice(8, 10)))}</span>
                <span className="text-xs text-ink2">{d.weekdayFa}</span>
                {d.isToday && <span className="rounded-full bg-sky-500/25 px-2 py-0.5 text-[11px] font-bold text-sky-200">امروز</span>}
                <span className="text-[11px] text-ink" title="شمسی">
                  <Icon name="sun" className="me-1 inline h-3.5 w-3.5" />
                  {d.dates.jalali}
                </span>
                <span className="text-[11px] text-ink2" title="میلادی">
                  <Icon name="globe" className="me-1 inline h-3.5 w-3.5" />
                  {d.dates.gregorian}
                </span>
                <span className="text-[11px] text-ink2" title={d.hijriOfficial ? "قمری — رسمی ایران (time.ir، رؤیتی)" : "قمری — تقریبی (ام‌القورا)"}>
                  <Icon name="moon" className="me-1 inline h-3.5 w-3.5" />
                  {d.dates.hijri}
                  {d.hijriOfficial && <span className="ms-1 text-[11px] text-emerald-400">رسمی</span>}
                </span>
                <span className="text-[11px] text-amber-300/70" title={`شاهنشاهی — ${SHAHANSHAHI_NOTE}`}>
                  <Icon name="crown" className="me-1 inline h-3.5 w-3.5" />
                  {d.dates.shahanshahi}
                </span>
                {d.iranOfficial && (
                  <span className="ms-auto inline-flex items-center gap-1 text-[11px] text-emerald-300" title="مناسبت رسمی ایران — منبع: time.ir">
                    <Icon name="iranflag" className="h-3.5 w-3.5" />
                    ایران (رسمی)
                  </span>
                )}
                {d.isHoliday && !d.iranOfficial && (
                  <span className="ms-auto rounded bg-red-500/15 px-2 py-0.5 text-[11px] text-red-300" title="تعطیل رسمی در این روز">
                    تعطیل رسمی
                  </span>
                )}
              </div>

              {/* مناسبت‌های روز */}
              <ul className="space-y-1.5">
                {d.occasions.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-start gap-x-2 gap-y-1 rounded-lg bg-panel2/70 px-3 py-2">
                    {o.categories[0] && (
                      <span className="shrink-0" style={{ color: OCC_CATEGORY_MAP[o.categories[0]].color }}>
                        <CategoryIcon id={o.categories[0]} className="h-4 w-4" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="text-sm font-semibold text-ink">{o.title}</span>
                      {/* عنوان اصلی فقط وقتی با عنوان نمایشی متفاوت است (ترجمهٔ ناموفق = متن تکراری) */}
                      {o.titleEn && o.titleEn.trim() !== o.title.trim() && (
                        <span className="ms-2 text-[11px] text-ink3 ltr" dir="ltr">{o.titleEn}</span>
                      )}
                    </span>
                    <span className="flex flex-wrap items-center gap-1 text-[11px]">
                      {o.categories.filter((c) => c !== "gregorian").slice(0, 3).map((c) => {
                        const cat = OCC_CATEGORY_MAP[c];
                        return (
                          <span key={c} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-bold" style={{ backgroundColor: `${cat.color}22`, color: cat.color }} title={`دسته: ${cat.label}`}>
                            <CategoryIcon id={cat.id} className="h-3 w-3 shrink-0" />
                            {cat.label}
                          </span>
                        );
                      })}
                      <span className="rounded bg-panel2/70 px-1.5 py-0.5 text-ink2" title="تقویم مبنای تاریخ این مناسبت">
                        {o.calendar === "gregorian" ? "میلادی" : o.calendar === "jalali" ? "شمسی" : o.calendar === "hijri" ? "قمری" : o.calendar === "hebrew" ? "عبری" : o.calendar === "chinese" ? "چینی" : o.calendar}
                      </span>
                      {o.conflict && (
                        <span className="inline-flex items-center gap-1 rounded bg-orange-500/20 px-1.5 py-0.5 font-bold text-orange-300" title="دو منبع برای همین مناسبت تاریخ متفاوتی داده‌اند — هر دو نشان داده می‌شود">
                          <Icon name="info" className="h-3 w-3" />
                          اختلاف منابع
                        </span>
                      )}
                      {o.sourceUrl ? (
                        <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer" className={`rounded px-1.5 py-0.5 font-bold hover:underline ${REL_STYLE[o.reliability]}`} title={`منبع: ${o.sourceRef} — اعتبار: ${RELIABILITY_FA[o.reliability]}`}>
                          منبع: {o.sourceRef}
                        </a>
                      ) : (
                        <span className={`rounded px-1.5 py-0.5 font-bold ${REL_STYLE[o.reliability]}`} title={RELIABILITY_DESC[o.reliability]}>
                          منبع: {o.sourceRef}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
        {!loading && !error && total === 0 && (
          <Empty
            title={gamer ? "در این ماه رویداد گیمی ثبت نشده است — تب «تقویم گیمر» ریلیزها و نمایشگاه‌ها را از منابع زنده می‌آورد." : "با این فیلترها مناسبتی پیدا نشد — فیلترها را کم کنید."}
          />
        )}
      </div>

      {/* پانویس منابع */}
      <div className="mt-3 border-t border-line pt-2 text-[11px] leading-5 text-ink3">
        منابع این فهرست: تقویم رسمی ایران (time.ir) · سازمان ملل / یونسکو / WHO · Aladhan و Hebcal (مذهبی زنده) · Nager.Date (تعطیلات کشورها) · ویکی‌داده P837 و ویکی‌پدیا (مشارکتی — CC BY-SA).
        تاریخ قمری: رسمی ایران برای روزهای داخل پوشش time.ir، خارج از آن تقریبی ام‌القورا. تاریخ‌های قمری/متغیر روزانه، بقیه هفتگی تازه می‌شوند.
      </div>
    </section>
  );
}
