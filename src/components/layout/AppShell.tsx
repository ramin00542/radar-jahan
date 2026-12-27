"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import DashboardView from "@/components/dashboard/DashboardView";
import Logo from "@/components/layout/Logo";
import type { DashboardData } from "@/lib/dashboard";
import NewsBrowser from "@/components/news/NewsBrowser";
import CalendarView from "@/components/calendar/CalendarView";
import Converter from "@/components/calendar/Converter";
import SourcesPanel from "@/components/news/SourcesPanel";
import BookmarksPanel from "@/components/news/BookmarksPanel";
import SettingsDialog from "@/components/settings/SettingsDialog";
import Icon, { type IconName } from "@/components/common/Icon";
import { useSettings } from "@/lib/settings";
import type { NavTarget } from "@/lib/types";

export type TabId = NavTarget["tab"];

/** برچسب دسکتاپ و برچسب کوتاه موبایل از یک منبع واحد (رفع دوگانگی برچسب ناوبری) */
const TABS: { id: TabId; label: string; short: string; icon: IconName }[] = [
  { id: "dashboard", label: "رادار", short: "رادار", icon: "radar" },
  { id: "news", label: "اخبار", short: "اخبار", icon: "news" },
  { id: "calendar", label: "تقویم", short: "تقویم", icon: "calendar" },
  { id: "converter", label: "تبدیل تاریخ", short: "تبدیل", icon: "swap" },
  { id: "bookmarks", label: "نشان‌شده‌ها", short: "نشان‌ها", icon: "bookmark" },
  { id: "sources", label: "منابع", short: "منابع", icon: "broadcast" },
];

export default function AppShell({ initialDashboard }: { initialDashboard: DashboardData }) {
  const [tab, setTab] = useState<TabId>("dashboard");
  const [dashboard, setDashboard] = useState<DashboardData>(initialDashboard);
  const [newsFilter, setNewsFilter] = useState<{ category?: string; q?: string }>({});
  const [calDate, setCalDate] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { settings, ready, update } = useSettings();
  const scope = settings.languageScope;

  const navigate = useCallback((t: NavTarget) => {
    if (t.newsFilter) setNewsFilter(t.newsFilter);
    if (t.calDate) setCalDate(t.calDate);
    setTab(t.tab);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  // پشتیبانی از لینک‌های ?tab=… (مثل «/?tab=sources» در فوتر) — یک‌بار در mount خوانده می‌شود
  useEffect(() => {
    if (typeof window === "undefined") return;
    const t = new URLSearchParams(window.location.search).get("tab") as TabId | null;
    if (t && TABS.some((x) => x.id === t)) setTab(t);
  }, []);

  const reloadDashboard = useCallback(async () => {
    try {
      // فیلتر زبان سراسری روی کل داشبورد اعمال می‌شود
      const res = await fetch(`/api/dashboard${scope === "fa" ? "?lang=fa" : ""}`, { cache: "no-store" });
      if (!res.ok) return; // پاسخ خطای API هرگز به‌جای دادهٔ داشبورد ست نمی‌شود (ممیزی ۲۷ دسامبر)
      const json = (await res.json()) as DashboardData | null;
      if (!json || typeof json !== "object" || typeof json.sourcesCount !== "number") return; // شکل نامعتبر → دادهٔ قبلی می‌ماند
      setDashboard(json);
    } catch {
      // keep old data
    }
  }, [scope]);

  // پس از mount (خواندن localStorage) و هربار تغییر دامنهٔ زبان، داشبورد با فیلتر جدید دوباره لود می‌شود
  const lastScope = useRef(scope);
  useEffect(() => {
    if (!ready) return;
    if (lastScope.current === scope) return;
    lastScope.current = scope;
    reloadDashboard();
  }, [ready, scope, reloadDashboard]);

  return (
    <>
      {/* سربرگ — خط شفق بالای صفحه + سطح شیشه‌ای با خط مویی */}
      <header className="sticky top-0 z-40">
        <div className="aurora-line" aria-hidden="true" />
        <div className="border-b border-line/70 bg-[#04060b]/82 shadow-[0_10px_34px_-16px_rgba(2,6,17,0.75)] backdrop-blur-xl">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
            {/* نشان و نام — رفتن به داشبورد */}
            <button
              onClick={() => navigate({ tab: "dashboard" })}
              className="group flex items-center gap-2.5"
              aria-label="رادار جهان — رفتن به داشبورد"
            >
              <Logo className="h-8.5 w-8.5 shrink-0 transition-transform duration-500 [transition-timing-function:var(--ease-swift)] group-hover:rotate-45" />
              <span className="text-[17px] font-extrabold tracking-tight text-white">
                رادار{" "}
                <span className="bg-gradient-to-l from-emerald-300 via-teal-200 to-sky-300 bg-clip-text text-transparent">
                  جهان
                </span>
              </span>
            </button>

            {/* ناوبری اصلی دسکتاپ — کپسول یکپارچه؛ دو گروه: اصلی و ابزارها (v4) */}
            <nav
              className="hidden items-center gap-0.5 rounded-full border border-line/70 bg-white/[0.03] p-1 md:flex"
              aria-label="ناوبری اصلی"
            >
              {TABS.slice(0, 3).map((l) => (
                <button
                  key={l.id}
                  onClick={() => navigate({ tab: l.id })}
                  aria-current={tab === l.id ? "page" : undefined}
                  className={`tab rounded-full ${tab === l.id ? "tab-on" : ""}`}
                >
                  <Icon name={l.icon} className="h-4 w-4" />
                  {l.label}
                </button>
              ))}
              <span className="mx-1 h-5 w-px self-center bg-line/90" aria-hidden="true" />
              {TABS.slice(3).map((l) => (
                <button
                  key={l.id}
                  onClick={() => navigate({ tab: l.id })}
                  aria-current={tab === l.id ? "page" : undefined}
                  className={`tab rounded-full ${tab === l.id ? "tab-on" : ""}`}
                >
                  <Icon name={l.icon} className="h-4 w-4" />
                  {l.label}
                </button>
              ))}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              {/* فیلتر زبان سراسری — مستقل از تب فعلی، روی همهٔ اخبار سایت اعمال می‌شود */}
              <div
                className="flex items-center rounded-full border border-line/70 bg-white/[0.03] p-0.5 text-[11px]"
                role="group"
                aria-label="دامنهٔ زبان اخبار (سراسری)"
              >
                <button
                  onClick={() => update({ languageScope: "fa" })}
                  aria-pressed={scope === "fa"}
                  title="فقط منابع و اخبار فارسی"
                  className={`flex items-center gap-1 rounded-full px-2 py-1 transition ${
                    scope === "fa" ? "bg-emerald-400/15 text-emerald-300 shadow-[inset_0_0_0_1px_rgba(52,211,153,0.25)]" : "text-ink2 hover:text-white"
                  }`}
                >
                  <Icon name="iranflag" className="h-3.5 w-3.5" strokeWidth={1.2} />
                  <span className="hidden sm:inline">فقط فارسی</span>
                </button>
                <button
                  onClick={() => update({ languageScope: "all" })}
                  aria-pressed={scope === "all"}
                  title="همهٔ زبان‌ها (فارسی + جهانی)"
                  className={`flex items-center gap-1 rounded-full px-2 py-1 transition ${
                    scope === "all" ? "bg-panel3 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]" : "text-ink2 hover:text-white"
                  }`}
                >
                  <Icon name="globe" className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">همه</span>
                </button>
              </div>
              <LiveBadge />
              <button
                onClick={() => setSettingsOpen(true)}
                aria-label="تنظیمات (تقویم اصلی، حالت نمایش، حالت گیمر)"
                aria-haspopup="dialog"
                title="تنظیمات"
                className="grid h-9 w-9 place-items-center rounded-full border border-line/70 bg-white/[0.03] text-ink2 transition hover:border-emerald-400/50 hover:bg-white/[0.07] hover:text-emerald-300"
              >
                <Icon name="sliders" className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* w-full حیاتی است: چون body فلکس است، mx-auto بدون w-full باعث سرریز افقی در موبایل می‌شد */}
      <div className="fade-up mx-auto w-full max-w-7xl px-4 pb-28 pt-5 sm:px-6 md:pb-16" key={tab}>
        {tab === "dashboard" && <DashboardView data={dashboard} onNavigate={navigate} onRefreshed={reloadDashboard} />}
        {tab === "news" && <NewsBrowser key={`${newsFilter.category ?? "all"}|${newsFilter.q ?? ""}`} initial={newsFilter} />}
        {tab === "calendar" && <CalendarView key={calDate ?? "today"} initialDate={calDate} />}
        {tab === "converter" && <Converter />}
        {tab === "bookmarks" && <BookmarksPanel onOpenNews={() => navigate({ tab: "news" })} />}
        {tab === "sources" && <SourcesPanel />}
      </div>

      {/* داک شناور موبایل — در دسترس‌تر از منوی همبرگری؛ با فاصله از لبه و padding نوچ آیفون */}
      <nav className="fixed inset-x-3 bottom-3 z-40 md:hidden" aria-label="ناوبری پایین موبایل">
        <div
          className="glass-dock flex items-stretch justify-between gap-0.5 rounded-2xl p-1.5"
          style={{ paddingBottom: "max(0.375rem, env(safe-area-inset-bottom))" }}
        >
          {TABS.map((l) => {
            const on = tab === l.id;
            return (
              <button
                key={l.id}
                onClick={() => navigate({ tab: l.id })}
                aria-current={on ? "page" : undefined}
                className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 pb-1 pt-1.5 text-[10px] leading-4 transition ${
                  on ? "bg-emerald-400/12 font-bold text-emerald-300" : "text-ink2 active:text-white"
                }`}
              >
                <span
                  className={`grid h-7 w-9 place-items-center rounded-lg transition ${on ? "bg-emerald-400/15 text-emerald-300" : ""}`}
                >
                  <Icon name={l.icon} className="h-[18px] w-[18px]" />
                </span>
                <span className="truncate">{l.short}</span>
                {/* نشانگر فعال — خط کوچک زیر برچسب (v4) */}
                <span className={`h-0.5 w-5 rounded-full transition ${on ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" : "bg-transparent"}`} />
              </button>
            );
          })}
        </div>
      </nav>

      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
    </>
  );
}

function LiveBadge() {
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
      <span className="live-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
      زنده
    </span>
  );
}
