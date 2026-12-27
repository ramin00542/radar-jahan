"use client";

import { useCallback, useEffect, useState } from "react";
import { faNum } from "@/lib/format";
import RefreshButton from "@/components/common/RefreshButton";
import TimeAgo from "@/components/common/TimeAgo";
import Icon from "@/components/common/Icon";
import { SectionTitle } from "@/components/common/Bits";

interface SourceFeed {
  id: string;
  name: string;
  url: string;
  language: string;
  /** rss = فید استاندارد · telegram = کانال عمومی تلگرام */
  type?: "rss" | "telegram";
  lastFetchedAt: string | null;
  lastStatus: string | null;
  lastCount: number | null;
}
interface SourceCategory {
  id: string;
  label: string;
  emoji: string;
  color: string;
  feeds: SourceFeed[];
}
interface SourcesResponse {
  total: number;
  okCount: number;
  categories: SourceCategory[];
}

export default function SourcesPanel() {
  const [data, setData] = useState<SourcesResponse | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/sources", { cache: "no-store" });
      setData((await res.json()) as SourcesResponse);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <main className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[22px] font-black tracking-tight text-white sm:text-2xl">
            <Icon name="broadcast" className="h-6 w-6 text-brand" />
            منابع رادار
          </h1>
          <p className="text-xs text-ink3">
            {data ? `${faNum(data.total)} فید رسمی · ${faNum(data.okCount)} منبع در آخرین دریافت موفق بوده‌اند` : "…"} · به‌روزرسانی خودکار هر ۱۰ دقیقه
          </p>
        </div>
        <RefreshButton onDone={load} />
      </div>
      {data && (
        <div className="flex flex-wrap gap-2" role="status" aria-label="خلاصهٔ منابع">
          <span className="chip tnum">
            <Icon name="broadcast" className="h-3.5 w-3.5 text-brand" />
            {faNum(data.total)} منبع فعال
          </span>
          <span className="chip tnum">
            <Icon name="check" className="h-3.5 w-3.5 text-emerald-400" />
            {faNum(data.okCount)} دریافت موفق اخیر
          </span>
          <span className="chip tnum">
            <Icon name="news" className="h-3.5 w-3.5 text-sky-300" />
            {faNum(data.categories.reduce((s, c) => s + c.feeds.filter((f) => f.type !== "telegram").length, 0))} رسانه و فید خبری
          </span>
          <span className="chip tnum">
            <Icon name="broadcast" className="h-3.5 w-3.5 text-sky-300" />
            {faNum(data.categories.reduce((s, c) => s + c.feeds.filter((f) => f.type === "telegram").length, 0))} کانال تلگرام — تأییدنشده
          </span>
        </div>
      )}
      {data?.categories.map((cat) => (
        <section key={cat.id} className="panel overflow-hidden">
          <div className="flex items-center gap-2.5 border-b border-line/60 px-4 py-3">
            <span className="icon-tile h-8 w-8">
              <Icon name="broadcast" className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold text-ink">{cat.label}</span>
            <span className="tnum rounded-full border border-line bg-panel2/70 px-2 py-0.5 text-[11px] text-ink2">
              {faNum(cat.feeds.length)} منبع
            </span>
          </div>
          <ul className="divide-y divide-line/70">
            {cat.feeds.map((f) => {
              const ok = f.lastStatus === "ok";
              const known = f.lastStatus !== null;
              return (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${!known ? "bg-ink3/60" : ok ? "bg-emerald-400" : "bg-red-400"}`} />
                    <span className="font-semibold text-ink">{f.name}</span>
                    <span className="rounded bg-panel2 px-1.5 py-0.5 text-[11px] text-ink2">
                      {f.language === "fa" ? "فارسی" : "English"}
                    </span>
                    {f.type === "telegram" && (
                      <span className="inline-flex items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-bold text-sky-300" title="جمع‌آوری از پیش‌نمایش عمومی کانال تلگرام">
                        <Icon name="broadcast" className="h-3 w-3" />
                        تلگرام
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-ink3">
                    {f.lastFetchedAt && <TimeAgo date={f.lastFetchedAt} />}
                    {known && ok && <span>{faNum(f.lastCount ?? 0)} آیتم</span>}
                    {known && !ok && (
                      <span className="ltr max-w-[240px] truncate text-red-400" title={f.lastStatus ?? ""}>
                        {f.lastStatus}
                      </span>
                    )}
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-400 hover:underline">
                      {f.type === "telegram" ? "کانال" : "RSS"}
                      <Icon name="external" className="h-3 w-3" />
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {/* بخش ۸ مشخصات: منابع و مجوزها */}
      <section className="panel p-5">
        <SectionTitle icon="book" title="منابع و مجوزها" />
        <ul className="space-y-1.5 text-xs leading-6 text-ink2">
          <li>
            • <b className="text-ink">اخبار (RSS رسمی رسانه‌ها)</b> — BBC، DW، Al Jazeera، ایرنا، ایسنا، مهر، ایلنا و… (فهرست کامل همین بالا) ·
            محتوا با ذکر نام منبع بازنشر می‌شود؛ مالکیت محتوا با رسانهٔ اصلی است.
          </li>
          <li>
            • <b className="text-ink">GDELT Project</b> —{" "}
            <a className="text-sky-300 hover:underline" href="https://www.gdeltproject.org/" target="_blank" rel="noopener noreferrer">gdeltproject.org</a>{" "}
            · پایگاه دادهٔ رویدادهای خبری جهان (فید مجازی با ذکر دامنهٔ منبع).
          </li>
          <li>
            • <b className="text-ink">کانال‌های عمومی تلگرام</b> — از پیش‌نمایش عمومی t.me/s/ با برچسب «تأییدنشده».
          </li>
          <li>
            • <b className="text-ink">ویکی‌پدیا «در چنین روزی»</b> —{" "}
            <a className="text-sky-300 hover:underline" href="https://api.wikimedia.org/" target="_blank" rel="noopener noreferrer">Wikimedia Feed API</a>{" "}
            · متن‌ها زیر <a className="text-sky-300 hover:underline" href="https://creativecommons.org/licenses/by-sa/" target="_blank" rel="noopener noreferrer">CC BY-SA</a>؛
            وقتی نسخهٔ فارسی نبود، از نسخهٔ انگلیسی با برچسب «ترجمه ماشینی» استفاده می‌شود.
          </li>
          <li>
            • <b className="text-ink">تعطیلات رسمی کشورها</b> —{" "}
            <a className="text-sky-300 hover:underline" href="https://date.nager.at" target="_blank" rel="noopener noreferrer">Nager.Date</a> (رایگان).
          </li>
          <li>
            • <b className="text-ink">تعطیلات رسمی ایران ۱۴۰۵</b> —{" "}
            <a className="text-sky-300 hover:underline" href="https://www.time.ir/" target="_blank" rel="noopener noreferrer">time.ir</a>{" "}
            (منبع کنترل — فایل holidays-ir-1405.json با استخراج مستقیم ۳۶۵ روز).
          </li>
          <li>
            • <b className="text-ink">مناسبت‌های مذهبی</b> —{" "}
            <a className="text-sky-300 hover:underline" href="https://aladhan.com" target="_blank" rel="noopener noreferrer">Aladhan</a> (اسلامی) ·{" "}
            <a className="text-sky-300 hover:underline" href="https://www.hebcal.com" target="_blank" rel="noopener noreferrer">Hebcal</a> (یهودی) ·
            هندو: جدول ثابت مناسبت‌ها (Drik Panchang API رایگان ندارد).
          </li>
          <li>
            • <b className="text-ink">مناسبت‌های جهانی</b> — فهرست رسمی سازمان ملل (un.org/en/observances)، یونسکو و WHO؛
            ترجمهٔ فارسی جدول ثابت پروژه (برچسب منبع روی هر مناسبت).
          </li>
          <li>
            • <b className="text-ink">تقویم‌ها و فاز ماه</b> — Intl/ICU (بدون API) ·{" "}
            <a className="text-sky-300 hover:underline" href="https://github.com/cosinekitty/astronomy" target="_blank" rel="noopener noreferrer">astronomy-engine</a> (MIT).
          </li>
          <li>
            • <b className="text-ink">روزهای خاص و ملی (مشارکتی)</b> —{" "}
            <a className="text-sky-300 hover:underline" href="https://www.wikidata.org/wiki/Property:P837" target="_blank" rel="noopener noreferrer">ویکی‌داده P837</a>{" "}
            (CC0) + فهرست‌های ویکی‌پدیا (CC BY-SA) — این آیتم‌ها برچسب «مشارکتی» دارند و از کپی سایت‌های تجاری (daysoftheyear و مانند آن) پرهیز می‌شود.
          </li>
          <li>
            • <b className="text-ink">تقویم گیمر (بخش ۱۱)</b> —{" "}
            <a className="text-sky-300 hover:underline" href="https://store.steampowered.com/api" target="_blank" rel="noopener noreferrer">Steam Store API</a> (ریلیز و تریلر رسمی — ویدیو با hotlink از CDN استیم) ·{" "}
            <a className="text-sky-300 hover:underline" href="https://www.cheapshark.com/api" target="_blank" rel="noopener noreferrer">CheapShark</a> (تخفیف) ·{" "}
            <a className="text-sky-300 hover:underline" href="https://www.gamerpower.com/api-read" target="_blank" rel="noopener noreferrer">GamerPower</a> (رایگان) ·{" "}
            <a className="text-sky-300 hover:underline" href="https://store.epicgames.com/en-US/free-games" target="_blank" rel="noopener noreferrer">Epic Games</a> (رایگان‌های هفته) ·
            RSS گیم فارسی/انگلیسی (گیمفا، ویجیاتو، IGN، GameSpot، PC Gamer، Eurogamer، Polygon). برای ریلیزهای کنسول/موبایل کلید رایگان{" "}
            <a className="text-sky-300 hover:underline" href="https://rawg.io/apidocs" target="_blank" rel="noopener noreferrer">RAWG</a> یا{" "}
            <a className="text-sky-300 hover:underline" href="https://api-docs.igdb.com/" target="_blank" rel="noopener noreferrer">IGDB (Twitch)</a> اختیاری است.
          </li>
          <li>
            • <b className="text-ink">تاریخ رویدادهای گیم</b> — بازیابی خودکار هفتگی از «سایت رسمی هر رویداد» (gamescom.global، thegameawards.com، استیم، summergamefest.com)؛
            رویداد بدون تاریخِ اعلام‌شده، بدون تاریخ و فقط با لینک رسمی نشان داده می‌شود — هیچ تاریخی از خودمان نمی‌سازیم.
          </li>
        </ul>
      </section>
    </main>
  );
}
