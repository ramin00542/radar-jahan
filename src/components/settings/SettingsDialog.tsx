"use client";

import { useEffect, useState } from "react";
import AdminDialog from "@/components/settings/AdminDialog";
import Icon, { type IconName } from "@/components/common/Icon";
import { PRIMARY_CALENDAR_OPTIONS, SELECTABLE_CALENDARS } from "@/lib/calendars";
import { useSettings, type DisplayMode } from "@/lib/settings";
import { useCalendar } from "@/lib/calendar-context";

const MODES: { id: DisplayMode; title: string; desc: string; icon: IconName }[] = [
  {
    id: "single",
    title: "تکی",
    desc: "فقط تقویم اصلی نمایش داده شود",
    icon: "calendar",
  },
  {
    id: "dual",
    title: "دوتایی",
    desc: "تقویم اصلی بزرگ + تقویم دوم کوچک زیر آن",
    icon: "grid",
  },
  {
    id: "all",
    title: "اصلی بزرگ + بقیه کوچک",
    desc: "تقویم اصلی بزرگ و همه تقویم‌های دیگر به‌صورت ردیف‌های کوچک",
    icon: "list",
  },
];

export default function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { settings, update, reset } = useSettings();
  // اصل ۱: تقویم اصلی سایت = CalendarContext (سه حالت: شمسی | شاهنشاهی | میلادی)
  const { calendar, setCalendar } = useCalendar();
  const [adminOpen, setAdminOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تنظیمات رادار جهان"
        onClick={(e) => e.stopPropagation()}
        className="panel modal-surface max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-b-none p-5 sm:rounded-b-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-black text-white">
            <Icon name="sliders" className="h-5 w-5" />
            تنظیمات
          </h2>
          <button onClick={onClose} aria-label="بستن تنظیمات" className="modal-close">
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        {/* ---- تقویم اصلی (CalendarContext) ---- */}
        <section className="mb-5">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-300">
            <Icon name="calendar" className="h-4 w-4" />
            تقویم اصلی سایت
          </h3>
          <p className="mb-2 text-xs text-ink2">
            تقویمی که در کل سایت (داشبورد، تقویم، ساعت، مبدل) بزرگ نشان می‌شود؛ دو تقویم دیگر به‌صورت متن کوچک همراهش می‌آیند. تغییرش فوراً همه‌جا اعمال می‌شود.
          </p>
          <select
            value={calendar}
            onChange={(e) => setCalendar(e.target.value as typeof calendar)}
            aria-label="انتخاب تقویم اصلی سایت"
            className="input w-full"
          >
            {PRIMARY_CALENDAR_OPTIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </section>

        {/* ---- حالت نمایش ---- */}
        <section className="mb-5">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-300">
            <Icon name="eye" className="h-4 w-4" />
            حالت نمایش تاریخ
          </h3>
          <div className="grid gap-2" role="radiogroup" aria-label="حالت نمایش تاریخ">
            {MODES.map((m) => (
              <button
                key={m.id}
                role="radio"
                aria-checked={settings.displayMode === m.id}
                onClick={() => update({ displayMode: m.id })}
                className={`flex items-start gap-3 rounded-xl border p-3 text-right transition ${
                  settings.displayMode === m.id
                    ? "border-emerald-500/70 bg-emerald-500/10"
                    : "border-line bg-panel2/70 hover:border-ink3/50"
                }`}
              >
                <Icon name={m.icon} className="mt-0.5 h-5 w-5 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-white">{m.title}</span>
                  <span className="block text-xs text-ink2">{m.desc}</span>
                </span>
                {settings.displayMode === m.id && <Icon name="check" className="ms-auto h-4 w-4 shrink-0 text-emerald-400" />}
              </button>
            ))}
          </div>
        </section>

        {/* ---- تقویم دوم (حالت دوتایی) ---- */}
        {settings.displayMode === "dual" && (
          <section className="mb-5 rounded-xl border border-line bg-panel2/40 p-3">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-sky-300">
              <Icon name="grid" className="h-4 w-4" />
              تقویم دوم (کوچک، زیر تقویم اصلی)
            </h3>
            <select
              value={settings.secondaryCalendar}
              onChange={(e) => update({ secondaryCalendar: e.target.value })}
              aria-label="انتخاب تقویم دوم"
              className="input w-full"
            >
              {SELECTABLE_CALENDARS.filter((c) => c.id !== calendar).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </section>
        )}

        {/* ---- دامنهٔ زبان اخبار ---- */}
        <section className="mb-5">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-300">
            <Icon name="globe" className="h-4 w-4" />
            زبان اخبار (سراسری)
          </h3>
          <p className="mb-2 text-xs text-ink2">در «فقط فارسی» همهٔ تب‌های خبری فقط مقالات منابع فارسی را نشان می‌دهند و به‌روزرسانی زنده هم فقط منابع فارسی را دریافت می‌کند.</p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="دامنهٔ زبان اخبار">
            {([
              { id: "fa" as const, title: "فقط فارسی", desc: "منابع فارسی‌زبان", icon: "iranflag" as const },
              { id: "all" as const, title: "همه", desc: "فارسی + جهانی", icon: "globe" as const },
            ]).map((m) => (
              <button
                key={m.id}
                role="radio"
                aria-checked={settings.languageScope === m.id}
                onClick={() => update({ languageScope: m.id })}
                className={`rounded-xl border p-3 text-right transition ${
                  settings.languageScope === m.id
                    ? "border-emerald-500/70 bg-emerald-500/10"
                    : "border-line bg-panel2/70 hover:border-ink3/50"
                }`}
              >
                <span className="flex items-center gap-1.5 text-sm font-bold text-white">
                  <Icon name={m.icon} className="h-4 w-4 shrink-0" />
                  {m.title}
                </span>
                <span className="block text-xs text-ink2">{m.desc}</span>
              </button>
            ))}
          </div>
        </section>

        {/* ---- حالت گیمر ---- */}
        <section className="mb-5">
          <button
            role="switch"
            aria-checked={settings.gamerMode}
            onClick={() => update({ gamerMode: !settings.gamerMode })}
            className={`flex w-full items-center gap-3 rounded-xl border p-3 text-right transition ${
              settings.gamerMode ? "border-fuchsia-500/70 bg-fuchsia-500/10" : "border-line bg-panel2/70 hover:border-ink3/50"
            }`}
          >
            <Icon name="gamepad" className="h-6 w-6 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-white">حالت گیمر</span>
              <span className="block text-xs text-ink2">
                در تقویم فقط رویدادهای گیم (ریلیز، نمایشگاه، رویداد) و اخبار بازی نمایش داده شود؛ مناسبت‌های دیگر پنهان می‌شوند.
              </span>
            </span>
            <span
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${settings.gamerMode ? "bg-fuchsia-500" : "bg-ink3/50"}`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${settings.gamerMode ? "start-[22px]" : "start-0.5"}`}
              />
            </span>
          </button>
        </section>

        {/* ---- بخش مدیر ---- */}
        <section className="mb-5 rounded-xl border border-line bg-panel2/40 p-3">
          <h3 className="mb-1 flex items-center gap-2 text-sm font-bold text-amber-300">
            <Icon name="shield" className="h-4 w-4" />
            بخش مدیر
          </h3>
          <p className="mb-2 text-xs text-ink2">
            مدیریت کانال‌های عمومی تلگرام سایت: افزودن با هر ۴ فرمت آدرس (@username، لینک t.me، لینک s/)، بررسی خودکار، فعال/غیرفعال‌سازی و حذف. فقط با کلید مدیر.
          </p>
          <button
            onClick={() => setAdminOpen(true)}
            aria-haspopup="dialog"
            className="w-full rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm font-bold text-amber-300 transition hover:bg-amber-500/20"
          >
            ورود به پنل مدیریت کانال‌ها
          </button>
        </section>

        <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
          <button
            onClick={() => {
              reset();
              onClose();
            }}
            className="rounded-lg px-3 py-1.5 text-xs text-ink2 hover:bg-panel2 hover:text-ink"
          >
            بازگشت به پیش‌فرض
          </button>
          <span className="text-[11px] text-ink3">تنظیمات در همین مرورگر ذخیره می‌شود</span>
          <button
            onClick={onClose}
            className="btn btn-primary"
          >
            تمام
          </button>
        </div>
      </div>
      {adminOpen && <AdminDialog onClose={() => setAdminOpen(false)} />}
    </div>
  );
}
