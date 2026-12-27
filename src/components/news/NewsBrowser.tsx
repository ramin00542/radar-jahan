"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, COUNTRY_FA, FEEDS } from "@/lib/feeds";
import type { NewsItemDTO } from "@/lib/types";
import NewsCard from "@/components/news/NewsCard";
import RefreshButton from "@/components/common/RefreshButton";
import TimeAgo from "@/components/common/TimeAgo";
import { faNum } from "@/lib/format";
import { loadBookmarks, toggleBookmark as toggleLocalBookmark } from "@/lib/bookmarks";
import { useSettings } from "@/lib/settings";
import Icon, { CATEGORY_ICON } from "@/components/common/Icon";
import { Empty, Skeleton } from "@/components/common/Bits";

interface ApiResponse {
  items: NewsItemDTO[];
  total: number;
  page: number;
  limit: number;
  lastRefresh: string | null;
  refreshing: boolean;
}

export default function NewsBrowser({ initial }: { initial?: { category?: string; q?: string; country?: string } }) {
  const { settings } = useSettings();
  const gamer = settings.gamerMode;
  // دامنهٔ زبان سراسری: وقتی «فقط فارسی» فعال است، فیلتر محلی زبان بی‌اثر می‌شود
  const langScopeFa = settings.languageScope === "fa";
  // بخش ۱۱: در حالت گیمر، اخبار سایت هم فقط گیم شروع می‌شود (کاربر می‌تواند دسته را عوض کند)
  const [category, setCategory] = useState(initial?.category ?? (gamer ? "gaming" : "all"));
  const [lang, setLang] = useState("all");
  const effectiveLang = langScopeFa ? "fa" : lang;
  const [country, setCountry] = useState(initial?.country ?? "all");
  /** نوع منبع: همه | تلگرام | سایت‌های خبری — فیلتر تلگرام به درخواست کاربر */
  const [srcType, setSrcType] = useState<"all" | "telegram" | "web">("all");
  const [q, setQ] = useState(initial?.q ?? "");
  const [search, setSearch] = useState(initial?.q ?? "");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookmarked, setBookmarked] = useState<Set<number>>(new Set());
  const [view, setView] = useState<"grid" | "list">("grid");

  // «نمایش خبرهای بیشتر» صفحهٔ بعد را به فهرست فعلی اضافه می‌کند، نه جایگزین
  const appendRef = useRef(false);
  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ category, lang: effectiveLang, country, q, page: String(page), limit: "36" });
    if (srcType !== "all") params.set("srcType", srcType);
    try {
      const res = await fetch(`/api/news?${params}`, { cache: "no-store" });
      const json = (await res.json()) as ApiResponse;
      setData((prev) => {
        if (appendRef.current && prev && page > 1) {
          const seen = new Set(prev.items.map((a) => a.id));
          return { ...json, items: [...prev.items, ...json.items.filter((a) => !seen.has(a.id))] };
        }
        return json;
      });
    } catch {
      // keep previous data on network error
    } finally {
      appendRef.current = false;
      setLoading(false);
    }
  }, [category, effectiveLang, country, q, page, srcType]);

  useEffect(() => {
    load();
  }, [load]);

  // نشانک‌ها در مرورگر خود کاربر ذخیره می‌شوند، نه روی سرور
  useEffect(() => {
    setBookmarked(new Set(loadBookmarks().map((a) => a.id)));
  }, []);

  // auto refresh every 2 minutes — فقط وقتی کاربر هنوز صفحهٔ اول است تا فهرستِ بازشده به‌هم نریزد
  useEffect(() => {
    if (page !== 1) return;
    const t = setInterval(load, 120_000);
    return () => clearInterval(t);
  }, [load, page]);

  // کشورهای موجود در دسته‌بندی فعال (بر اساس منابع همان دسته)
  const availableCountries = useMemo(() => {
    const pools = category === "all" ? FEEDS : FEEDS.filter((f) => f.category === category);
    return [...new Set(pools.map((f) => f.country))];
  }, [category]);

  // اگر با تغییر دسته، کشور انتخابی دیگر موجود نبود، ریست کن
  useEffect(() => {
    if (country !== "all" && !availableCountries.includes(country)) setCountry("all");
  }, [availableCountries, country]);

  function toggleBookmark(id: number) {
    const article = data?.items.find((a) => a.id === id);
    if (!article) return;
    setBookmarked(new Set(toggleLocalBookmark(article).map((a) => a.id)));
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const activeCat = CATEGORIES.find((c) => c.id === category);

  return (
    <main className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-x-2 text-[22px] font-black tracking-tight text-ink sm:text-2xl">
            <Icon name="news" className="h-6 w-6 text-brand" />
            <span>اخبار زنده</span>
            {activeCat ? (
              <>
                <span className="text-ink3">/</span>
                <span className="flex items-center gap-1.5" style={{ color: activeCat.accent }}>
                  <Icon name={CATEGORY_ICON[activeCat.id] ?? "news"} className="h-5 w-5" />
                  {activeCat.label}
                </span>
              </>
            ) : (
              <span>همه دسته‌ها</span>
            )}
          </h1>
          <p className="text-xs text-ink2" role="status">
            {data ? `${faNum(data.total.toLocaleString("en-US"))} خبر` : "…"}
            {data?.lastRefresh && (
              <>
                {" · آخرین دریافت "}
                <TimeAgo date={data.lastRefresh} />
              </>
            )}
            {data?.refreshing && " · در حال به‌روزرسانی در پس‌زمینه"}
          </p>
        </div>
        <RefreshButton
          category={category === "all" ? undefined : category}
          onDone={() => {
            load();
          }}
        />
      </div>

      {/* Category tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => {
            setCategory("all");
            setPage(1);
          }}
          className={`chip shrink-0 text-sm ${category === "all" ? "chip-on" : ""}`}
        >
          <Icon name="globe" className="h-3.5 w-3.5" />
          همه
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => {
              setCategory(c.id);
              setPage(1);
            }}
            className={`chip shrink-0 text-sm ${category === c.id ? "chip-on" : ""}`}
            style={category === c.id ? { color: c.accent } : undefined}
          >
            <Icon name={CATEGORY_ICON[c.id] ?? "news"} className="h-3.5 w-3.5" />
            {c.label}
          </button>
        ))}
      </div>

      {/* حالت گیمر: دسترسی سریع به همهٔ حالت‌هایی که یک گیمر لازم دارد */}
      {gamer && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/5 p-2.5" role="group" aria-label="فیلترهای سریع گیمر">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-fuchsia-300">
            <Icon name="gamepad" className="h-3.5 w-3.5" />
            دسترسی سریع:
          </span>
          {([
            ["اخبار بازی", "category:gaming", "news"],
            ["لیک و شایعه", "q:leak", "eye"],
            ["کرک و امنیت", "q:crack", "shield"],
            ["ریلیز و تاریخ انتشار", "q:release date", "calendar"],
            ["تریلر", "q:trailer", "video"],
            ["آپدیت و پچ", "q:update patch", "refresh"],
            ["DLC و اکسپنشن", "q:DLC", "gift"],
            ["تورنمنت و اسپرت الکترونیک", "q:esports tournament", "trophy"],
          ] as const).map(([label, act, icon]) => {
            const isCat = act.startsWith("category:");
            const kw = act.slice(2);
            const active = isCat ? category === "gaming" && !q : q.toLowerCase() === kw;
            return (
              <button
                key={label}
                aria-pressed={active}
                onClick={() => {
                  if (isCat) {
                    setCategory("gaming");
                    setSearch("");
                    setQ("");
                  } else {
                    setCategory("gaming");
                    setSearch(kw);
                    setQ(kw);
                  }
                  setPage(1);
                }}
                className={`chip text-xs ${active ? "chip-on bg-fuchsia-500! text-white! border-fuchsia-400/60!" : ""}`}
              >
                <Icon name={icon} className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      )}

      {/* Filters */}
      <div className="panel flex flex-wrap items-center gap-2 p-3">
        <form
          className="flex flex-1 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setQ(search);
            setPage(1);
          }}
        >
          <div className="relative min-w-0 flex-1">
            <Icon name="search" className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در عنوان و متن خبرها…"
              aria-label="جستجو در عنوان و متن خبرها"
              className="input w-full ps-8!"
            />
          </div>
          <button className="btn btn-ghost">جستجو</button>
          {q && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setQ("");
                setPage(1);
              }}
              className="inline-flex items-center gap-1 text-xs text-ink2 hover:text-ink"
            >
              <Icon name="close" className="h-3.5 w-3.5" />
              پاک کردن
            </button>
          )}
        </form>
        {langScopeFa ? (
          <span
            className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-2 text-xs text-emerald-300"
            title="از کنترل «فقط فارسی» در بالای صفحه یا تنظیمات قابل تغییر است"
          >
            <Icon name="iranflag" className="h-4 w-4" />
            فقط فارسی (تنظیم سراسری)
          </span>
        ) : (
          <div className="flex items-center gap-1 rounded-lg bg-panel2/70 p-1 text-xs">
            {[
              ["all", "همه زبان‌ها"],
              ["fa", "فارسی"],
              ["en", "English"],
            ].map(([v, l]) => (
              <button
                key={v}
                onClick={() => {
                  setLang(v);
                  setPage(1);
                }}
                aria-pressed={lang === v}
                className={`rounded-md px-2.5 py-1 transition ${lang === v ? "bg-white/[0.08] text-ink" : "text-ink2"}`}
              >
                {l}
              </button>
            ))}
          </div>
        )}
        {/* فیلتر نوع منبع: تلگرام / سایت‌های خبری */}
        <div
          className="flex items-center gap-1 rounded-lg border border-sky-500/25 bg-panel2/70 p-1 text-xs"
          role="group"
          aria-label="فیلتر نوع منبع خبر"
        >
          {(
            [
              ["all", "همه منابع", "", null],
              ["telegram", "تلگرام", "text-sky-300", "broadcast"],
              ["web", "سایت‌ها", "text-emerald-300", "news"],
            ] as const
          ).map(([v, l, c, icon]) => (
            <button
              key={v}
              onClick={() => {
                setSrcType(v);
                setPage(1);
              }}
              aria-pressed={srcType === v}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${srcType === v ? "bg-sky-500/20 font-bold text-ink ring-1 ring-sky-400/60" : c || "text-ink2"} hover:text-ink`}
            >
              {icon ? <Icon name={icon} className="h-3.5 w-3.5" /> : null}
              {l}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 rounded-lg bg-panel2/70 px-2 py-1.5 text-xs text-ink2">
          <Icon name="globe" className="h-3.5 w-3.5" />
          <span>کشور منبع:</span>
          <select
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setPage(1);
            }}
            className="input"
            aria-label="فیلتر کشور منبع خبر"
          >
            <option value="all">همه کشورها</option>
            {availableCountries.map((c) => (
              <option key={c} value={c}>
                {COUNTRY_FA[c] ?? c}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1 rounded-lg bg-panel2/70 p-1 text-xs" role="group" aria-label="نوع نمایش اخبار">
          <button onClick={() => setView("grid")} aria-pressed={view === "grid"} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${view === "grid" ? "bg-white/[0.08] text-ink" : "text-ink2"}`}>
            <Icon name="grid" className="h-3.5 w-3.5" />
            کارت
          </button>
          <button onClick={() => setView("list")} aria-pressed={view === "list"} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${view === "list" ? "bg-white/[0.08] text-ink" : "text-ink2"}`}>
            <Icon name="list" className="h-3.5 w-3.5" />
            فهرست
          </button>
        </div>
      </div>

      {/* Results */}
      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="panel">
              <Skeleton className="h-64" />
            </div>
          ))}
        </div>
      ) : data && data.items.length === 0 ? (
        <Empty
          icon="news"
          title="خبری یافت نشد."
          hint={data.refreshing ? "منابع در حال دریافت هستند؛ چند لحظه بعد دوباره تلاش کنید." : "روی «به‌روزرسانی زنده» بزنید."}
        />
      ) : (
        <div className={view === "grid" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "grid gap-2"}>
          {data?.items.map((a) => (
            <NewsCard key={a.id} article={a} compact={view === "list"} bookmarked={bookmarked.has(a.id)} onBookmark={toggleBookmark} />
          ))}
        </div>
      )}

      {/* نمایش خبرهای بیشتر — صفحهٔ بعد به فهرست اضافه می‌شود */}
      {data && totalPages > 1 && (
        <div className="flex flex-col items-center gap-2 pt-2">
          {page < totalPages ? (
            <button
              disabled={loading}
              onClick={() => {
                appendRef.current = true;
                setPage((p) => p + 1);
              }}
              className="btn btn-ghost px-5!"
              aria-busy={loading}
            >
              <Icon name="list" className="h-4 w-4" />
              {loading
                ? "در حال دریافت…"
                : `نمایش خبرهای بیشتر (صفحهٔ ${faNum(page + 1)} از ${faNum(totalPages)})`}
            </button>
          ) : (
            <span className="text-xs text-ink3">به پایان فهرست رسیدید · {faNum(data.total.toLocaleString("en-US"))} خبر</span>
          )}
          <span className="tnum text-[11px] text-ink3">
            {faNum(data.items.length)} خبر از {faNum(data.total.toLocaleString("en-US"))} نمایش داده شده
          </span>
        </div>
      )}
    </main>
  );
}
