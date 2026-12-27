"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { faNum } from "@/lib/format";
import SmartImage from "@/components/common/SmartImage";
import NewsBrowser from "@/components/news/NewsBrowser";
import { useSettings } from "@/lib/settings";
import { GREGORIAN_MONTHS_FA } from "@/lib/calendars";
import Icon, { type IconName } from "@/components/common/Icon";
import { Empty, ErrorBox, Skeleton, SectionTitle } from "@/components/common/Bits";

/* ---------- انواع داده (هماهنگ با APIها) ---------- */
interface ReleaseItem {
  id: string;
  title: string;
  image: string | null;
  dateText: string;
  iso: string | null;
  platforms: string[];
  trailerUrl: string | null;
  url: string;
  source: string;
}
interface GameEventDTO {
  id: string;
  titleFa: string;
  titleEn: string;
  dateText: string | null;
  iso: string | null;
  officialUrl: string;
  wikipediaUrl?: string | null;
  sourceRef: string;
  sourceUrl: string;
  noteFa?: string;
  past?: boolean;
}
interface FreeGameDTO {
  id: string;
  title: string;
  image: string | null;
  worth: string | null;
  status: "active" | "upcoming";
  endDate: string | null;
  url: string;
  source: string;
  sourceUrl: string;
  description?: string;
}
interface DealDTO {
  id: string;
  title: string;
  thumb: string | null;
  salePrice: string;
  normalPrice: string;
  savings: string;
  storeName: string;
  metacritic: string | null;
  url: string;
  source: string;
}
interface TrailerDTO {
  id: string;
  title: string;
  gameTitle: string;
  videoUrl: string;
  poster: string | null;
  url: string;
  source: string;
}

type GamerTab = "releases" | "events" | "free" | "trailers" | "news";

const TABS: { id: GamerTab; label: string; icon: IconName }[] = [
  { id: "releases", label: "ریلیز", icon: "sparkle" },
  { id: "events", label: "رویدادها", icon: "star" },
  { id: "free", label: "رایگان و تخفیف", icon: "gift" },
  { id: "trailers", label: "تریلر", icon: "video" },
  { id: "news", label: "اخبار گیم", icon: "news" },
];

/** فیلتر پلتفرم — مشخصات بخش ۱۱؛ نقطهٔ رنگی جایگزین ایموجی (Xbox سبز، PlayStation آبی، Switch قرمز، PC خاکستری) */
const PLATFORM_FILTERS: { id: string; label: string; dot?: string }[] = [
  { id: "all", label: "همه" },
  { id: "pc", label: "PC", dot: "bg-slate-400" },
  { id: "ps", label: "PlayStation", dot: "bg-blue-500" },
  { id: "xbox", label: "Xbox", dot: "bg-green-500" },
  { id: "switch", label: "Switch", dot: "bg-red-500" },
  { id: "vr", label: "VR", dot: "bg-fuchsia-400" },
  { id: "mobile", label: "موبایل", dot: "bg-sky-400" },
];

function isoToFa(iso: string | null): string | null {
  if (!iso) return null;
  const [, m, d] = iso.split("-");
  return `${faNum(Number(d))} ${GREGORIAN_MONTHS_FA[Number(m) - 1] ?? ""} ${faNum(Number(iso.slice(0, 4)))}`;
}

/* ---------- پخش تریلر HLS استیم (hls.js فقط سمت کلاینت و به‌صورت تنبل) ---------- */
function HlsVideo({ src, poster, title }: { src: string; poster: string | null; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    let hls: { destroy: () => void } | null = null;
    let cancelled = false;
    if (v.canPlayType("application/vnd.apple.mpegurl")) {
      v.src = src; // Safari — HLS بومی
    } else {
      import("hls.js")
        .then(({ default: Hls }) => {
          if (cancelled || !Hls.isSupported() || !ref.current) return;
          const instance = new Hls({ enableWorker: true });
          hls = instance;
          instance.loadSource(src);
          instance.attachMedia(ref.current);
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
      hls?.destroy();
    };
  }, [src]);
  return (
    <video ref={ref} controls playsInline poster={poster ?? undefined} className="aspect-video w-full rounded-lg bg-black" aria-label={`تریلر ${title}`} />
  );
}

/* ---------- کش داده — حالت خطا با ErrorBox مشترک رندر می‌شود ---------- */
function useGameData<T>(url: string, enabled: boolean): { data: T | null; error: string | null; stale: boolean; loading: boolean; retry: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setLoading(true);
    fetch(url, { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { ok: boolean; error?: string; stale?: boolean } & T) => {
        if (!alive) return;
        if (j.ok) {
          setData(j);
          setError(null);
        } else setError(j.error ?? "دریافت داده ممکن نشد");
        setStale(Boolean(j.stale));
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setError("ارتباط با سرور برقرار نشد — اگر قبلاً باز شده بود، نسخهٔ ذخیره‌شده نشان داده می‌شود.");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [url, enabled, tick]);
  return { data, error, stale, loading, retry: useCallback(() => setTick((t) => t + 1), []) };
}

export default function GamerView({ todayIso }: { todayIso: string }) {
  const [tab, setTab] = useState<GamerTab>("releases");
  const { settings } = useSettings();

  return (
    <section className="panel p-4" aria-label="تقویم گیمر">
      <SectionTitle
        icon="gamepad"
        title="تقویم گیمر"
        action={
          <span className="rounded-full border border-fuchsia-500/40 bg-fuchsia-500/10 px-2.5 py-1 text-[11px] font-bold text-fuchsia-200">
            حالت گیمر روشن است — اخبار و مناسبت‌های سایت هم فقط گیم
          </span>
        }
      />

      {/* نوار تب‌ها — موبایل‌محور */}
      <div className="hscroll mb-4 rounded-xl bg-panel2/70">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            aria-pressed={tab === t.id}
            className={`tab shrink-0 ${tab === t.id ? "tab-on bg-fuchsia-500! text-slate-950! border-fuchsia-400!" : ""}`}
          >
            <Icon name={t.icon} className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === "releases" && <ReleasesTab />}
      {tab === "events" && <EventsTab todayIso={todayIso} />}
      {tab === "free" && <FreeDealsTab />}
      {tab === "trailers" && <TrailersTab />}
      {tab === "news" && <NewsBrowser key="gamer-news" initial={{ category: "gaming" }} />}
    </section>
  );
}

/* ================= تب ریلیز ================= */
function ReleasesTab() {
  const { data, error, stale, loading, retry } = useGameData<{ items: ReleaseItem[]; notice?: string; sources: { source: string; sourceUrl: string }[] }>("/api/game/releases", true);
  const [platform, setPlatform] = useState("all");

  const items = (data?.items ?? []).filter((r) => {
    if (platform === "all") return true;
    if (platform === "pc") return r.platforms.some((p) => ["windows", "mac", "linux", "pc"].includes(p));
    return r.platforms.includes(platform);
  });

  if (loading && !data) return <Skeleton className="h-40" />;
  if (error && !data) return <ErrorBox title={error} onRetry={retry} />;

  return (
    <div className="space-y-3">
      {stale && <StaleNote />}
      {data?.notice && (
        <p className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          <Icon name="info" className="h-3.5 w-3.5 shrink-0" />
          {data.notice}
        </p>
      )}
      {/* فیلتر پلتفرم */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="فیلتر پلتفرم">
        {PLATFORM_FILTERS.map((p) => (
          <button
            key={p.id}
            onClick={() => setPlatform(p.id)}
            aria-pressed={platform === p.id}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${platform === p.id ? "border-fuchsia-400 bg-fuchsia-500/20 font-bold text-fuchsia-100" : "border-line bg-panel2/70 text-ink2 hover:border-ink3"}`}
          >
            {p.dot ? <span className={`h-2 w-2 shrink-0 rounded-full ${p.dot}`} /> : <Icon name="gamepad" className="h-3.5 w-3.5" />}
            {p.label}
          </button>
        ))}
      </div>
      {error && data && (
        <p className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
          <Icon name="info" className="h-3.5 w-3.5 shrink-0" />
          به‌روزرسانی ناموفق — فهرست زیر از آخرین دادهٔ سالم است.
        </p>
      )}
      {/* نوار افقی کارت‌های ریلیز — موبایل‌محور (اسنپ) */}
      {items.length === 0 ? (
        <Empty icon="gamepad" title={data ? "برای این پلتفرم ریلیزی در فهرست استیم نیست — کلید RAWG برای کنسول/موبایل فعال نشده." : "موردی یافت نشد."} />
      ) : (
        <div className="-mx-1 hscroll snap-x">
          {items.map((r) => (
            <article key={r.id} className="panel-hover w-44 shrink-0 snap-start overflow-hidden rounded-xl border border-line bg-panel2/70 sm:w-52">
              <SmartImage src={r.image ?? undefined} alt={r.title} className="aspect-[92/43] w-full" gradient="from-fuchsia-900/60 to-slate-900" icon="gamepad" />
              <div className="space-y-1.5 p-2.5">
                <h3 className="line-clamp-2 min-h-[2.2rem] text-sm font-bold text-ink" dir="ltr" style={{ textAlign: "right" }}>{r.title}</h3>
                <div className="flex items-center gap-1 text-[11px] text-ink2">
                  <Icon name="calendar" className="h-3.5 w-3.5 shrink-0" />
                  <span>{isoToFa(r.iso) ?? (r.dateText || "بدون تاریخ اعلامی")}</span>
                </div>
                <div className="flex flex-wrap gap-1 text-[11px] text-ink2">
                  {r.platforms.map((p) => (
                    <span key={p} className="rounded bg-white/[0.06] px-1.5 py-0.5">{p}</span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1 pt-1 text-[11px]">
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded bg-white/[0.06] px-2 py-1 text-sky-300 hover:underline">
                    <Icon name="external" className="h-3.5 w-3.5" />
                    صفحهٔ رسمی استیم
                  </a>
                  {r.trailerUrl && (
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded bg-fuchsia-500/20 px-2 py-1 text-fuchsia-200 hover:underline" title="تریلر رسمی — پخش در تب تریلر">
                      <Icon name="play" className="h-3.5 w-3.5" />
                      تریلر
                    </a>
                  )}
                  <span className="rounded bg-emerald-500/15 px-2 py-1 text-emerald-300" title={`منبع: ${r.source}`}>
                    منبع: {r.source}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {data?.sources && (
        <p className="text-[11px] text-ink3">
          منبع: {data.sources.map((s) => (
            <a key={s.source} href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400/80 hover:underline">
              {s.source}
            </a>
          )).reduce<React.ReactNode[]>((acc, el, i) => (i ? [...acc, " · ", el] : [el]), [])}
        </p>
      )}
    </div>
  );
}

/* ================= تب رویدادها ================= */
function EventsTab({ todayIso }: { todayIso: string }) {
  const { data, error, stale, loading, retry } = useGameData<{ events: GameEventDTO[]; meta: { extractedAt: string; source: string } }>("/api/game/events", true);
  if (loading && !data) return <Skeleton className="h-40" />;
  if (error && !data) return <ErrorBox title={error} onRetry={retry} />;
  const events = data?.events ?? [];
  return (
    <div className="space-y-2">
      {stale && <StaleNote />}
      <p className="flex items-start gap-1.5 text-[11px] text-ink3">
        <Icon name="calendar" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          تاریخ‌ها مستقیماً از «سایت رسمی هر رویداد» بازیابی می‌شود (هفتگی) — رویدادی که تاریخش را اعلام نکرده، بدون تاریخ و با لینک رسمی نشان داده می‌شود. هیچ تاریخی ساخته نمی‌شود.
        </span>
      </p>
      <ul className="space-y-1.5">
        {events.map((e) => {
          const past = e.past ?? (e.iso ? e.iso < todayIso : false);
          return (
            <li key={e.id} className={`rounded-lg border p-3 ${past ? "border-line bg-panel2/70 opacity-70" : "border-fuchsia-500/20 bg-panel2/70"}`}>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-sm font-bold text-ink">{e.titleFa}</span>
                <span className="text-[11px] text-ink3 ltr" dir="ltr">{e.titleEn}</span>
                {past && <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[11px] text-ink2">آخرین دورهٔ برگزارشده</span>}
                <span className="ms-auto inline-flex items-center gap-1 text-[11px] font-bold text-fuchsia-200">
                  <Icon name="calendar" className="h-3.5 w-3.5" />
                  {e.iso ? isoToFa(e.iso) : "تاریخ اعلام‌نشده"}
                </span>
              </div>
              {e.noteFa && <p className="mt-1 text-[11px] text-ink2">{e.noteFa}</p>}
              <div className="mt-1.5 flex flex-wrap gap-1 text-[11px]">
                <a href={e.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded bg-fuchsia-500/20 px-2 py-0.5 text-fuchsia-200 hover:underline">
                  <Icon name="external" className="h-3.5 w-3.5" />
                  سایت رسمی
                </a>
                {e.wikipediaUrl && (
                  <a href={e.wikipediaUrl} target="_blank" rel="noopener noreferrer" className="rounded bg-white/[0.06] px-2 py-0.5 text-sky-300 hover:underline">
                    ویکی‌پدیا
                  </a>
                )}
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300" title={`تاریخ از: ${e.sourceRef}`}>
                  منبع تاریخ: {e.sourceRef}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ================= تب رایگان و تخفیف ================= */
function FreeDealsTab() {
  const free = useGameData<{ items: FreeGameDTO[]; sources: { source: string; sourceUrl: string }[] }>("/api/game/free", true);
  const deals = useGameData<{ items: DealDTO[]; sources: { source: string; sourceUrl: string }[] }>("/api/game/deals", true);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* بازی‌های رایگان */}
      <div>
        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-black text-emerald-300">
          <Icon name="gift" className="h-4 w-4" />
          رایگان برای همیشه / این هفته
        </h3>
        {free.loading && !free.data ? (
          <Skeleton className="h-40" />
        ) : free.error && !free.data ? (
          <ErrorBox title={free.error} onRetry={free.retry} />
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {(free.data?.items ?? []).map((g) => (
              <li key={g.id}>
                <a href={g.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-emerald-500/20 bg-panel2/70 hover:border-emerald-400/60">
                  <SmartImage src={g.image ?? undefined} alt={g.title} className="aspect-[92/43] w-full" gradient="from-emerald-900/60 to-slate-900" icon="gift" />
                  <div className="p-2.5">
                    <div className="truncate text-sm font-bold text-ink" dir="ltr" style={{ textAlign: "right" }}>{g.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px]">
                      <span className={`rounded px-1.5 py-0.5 font-bold ${g.status === "active" ? "bg-emerald-500/20 text-emerald-200" : "bg-sky-500/20 text-sky-200"}`}>
                        {g.status === "active" ? "هم‌اکنون رایگان" : "به‌زودی رایگان"}
                      </span>
                      {g.endDate && <span className="text-ink2">تا {g.endDate.slice(0, 10)}</span>}
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">منبع: {g.source}</span>
                    </div>
                  </div>
                </a>
              </li>
            ))}
            {(free.data?.items ?? []).length === 0 && <Empty icon="gift" title="موردی فعال نیست." />}
          </ul>
        )}
        {free.data?.sources && (
          <p className="mt-1.5 text-[11px] text-ink3">
            منبع: {free.data.sources.map((s) => (
              <a key={s.source} href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400/80 hover:underline">{s.source}</a>
            )).reduce<React.ReactNode[]>((acc, el, i) => (i ? [...acc, " · ", el] : [el]), [])}
          </p>
        )}
      </div>
      {/* تخفیف‌ها */}
      <div>
        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-black text-amber-300">
          <Icon name="tag" className="h-4 w-4" />
          تخفیف‌های داغ
        </h3>
        {deals.loading && !deals.data ? (
          <Skeleton className="h-40" />
        ) : deals.error && !deals.data ? (
          <ErrorBox title={deals.error} onRetry={deals.retry} />
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {(deals.data?.items ?? []).slice(0, 12).map((d) => (
              <li key={d.id}>
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="flex gap-2 rounded-xl border border-amber-500/20 bg-panel2/70 p-2 hover:border-amber-400/60">
                  <SmartImage src={d.thumb ?? undefined} alt={d.title} className="h-14 w-[7.5rem] shrink-0 rounded-lg" gradient="from-amber-900/50 to-slate-900" icon="tag" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-ink" dir="ltr" style={{ textAlign: "right" }}>{d.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px]">
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-black text-amber-200">-{faNum(d.savings)}٪</span>
                      <span className="text-ink ltr" dir="ltr">${faNum(d.salePrice)}</span>
                      <span className="text-ink3 line-through ltr" dir="ltr">${faNum(d.normalPrice)}</span>
                      {d.metacritic && <span className="rounded bg-emerald-500/15 px-1 text-emerald-300">MC {faNum(d.metacritic)}</span>}
                    </div>
                    <div className="text-[11px] text-ink3">{d.storeName} · منبع: {d.source}</div>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
        {deals.data?.sources && (
          <p className="mt-1.5 text-[11px] text-ink3">
            منبع: {deals.data.sources.map((s) => (
              <a key={s.source} href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400/80 hover:underline">{s.source}</a>
            )).reduce<React.ReactNode[]>((acc, el, i) => (i ? [...acc, " · ", el] : [el]), [])}
          </p>
        )}
      </div>
    </div>
  );
}

/* ================= تب تریلر ================= */
function TrailersTab() {
  const { data, error, stale, loading, retry } = useGameData<{ items: TrailerDTO[] }>("/api/game/trailers", true);
  const [playing, setPlaying] = useState<TrailerDTO | null>(null);
  if (loading && !data) return <Skeleton className="h-40" />;
  if (error && !data) return <ErrorBox title={error} onRetry={retry} />;
  return (
    <div className="space-y-3">
      {stale && <StaleNote />}
      <p className="text-[11px] text-ink3">تریلرهای رسمی از Steam Store — ویدیو با hotlink مستقیم از CDN استیم پخش می‌شود (بازنشر/ذخیره نمی‌شود).</p>
      {playing ? (
        <div className="rounded-xl border border-fuchsia-500/30 bg-panel2/70 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-ink">
              <Icon name="play" className="h-4 w-4" />
              {playing.gameTitle} — {playing.title}
            </span>
            <button onClick={() => setPlaying(null)} className="inline-flex items-center gap-1 rounded bg-white/[0.06] px-2 py-1 text-[11px] text-ink hover:bg-white/10">
              بستن
              <Icon name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
          <HlsVideo src={playing.videoUrl} poster={playing.poster} title={playing.gameTitle} />
          <a href={playing.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 rounded bg-white/[0.06] px-2 py-1 text-[11px] text-sky-300 hover:underline">
            <Icon name="external" className="h-3.5 w-3.5" />
            صفحهٔ رسمی استیم · منبع: {playing.source}
          </a>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.items ?? []).map((t) => (
            <li key={t.id}>
              <button onClick={() => setPlaying(t)} className="group w-full overflow-hidden rounded-xl border border-line bg-panel2/70 text-right transition hover:border-fuchsia-400/60">
                <div className="relative">
                  <SmartImage src={t.poster ?? undefined} alt={t.gameTitle} className="aspect-video w-full" gradient="from-fuchsia-900/50 to-slate-900" icon="video" />
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white transition group-hover:scale-110 group-hover:bg-fuchsia-500/80">
                      <Icon name="play" className="h-5 w-5" />
                    </span>
                  </span>
                </div>
                <div className="p-2">
                  <div className="truncate text-xs font-bold text-ink" dir="ltr" style={{ textAlign: "right" }}>{t.gameTitle}</div>
                  <div className="truncate text-[11px] text-ink3">{t.title} · منبع: {t.source}</div>
                </div>
              </button>
            </li>
          ))}
          {(data?.items ?? []).length === 0 && <Empty icon="play" title="تریلری در دسترس نیست." />}
        </ul>
      )}
    </div>
  );
}

/* ---------- اجزای کوچک ---------- */
function StaleNote() {
  return (
    <p className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200" role="status">
      <Icon name="info" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>به‌روزرسانی زنده موقتاً ناموفق بود — این نسخه از کش قبلی نمایش داده می‌شود (قانون: هرگز صفحهٔ خالی نه).</span>
    </p>
  );
}
