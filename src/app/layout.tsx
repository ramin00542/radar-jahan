import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { SettingsProvider } from "@/lib/settings";
import { CalendarProvider } from "@/lib/calendar-context";
import "./globals.css";
import { todayIsoUtc } from "@/lib/calendars";

export const metadata: Metadata = {
  title: "رادار جهان — اخبار زنده و تقویم همه تمدن‌ها",
  description:
    "رادار خبری زنده از سراسر جهان (بازی، فیلم، جنگ، اقتصاد، هوش مصنوعی و…) به همراه تقویم چندسیستمی، مناسبت‌ها و رویدادهای تاریخی هر روز.",
  manifest: "/site.webmanifest",
  alternates: { types: { "application/rss+xml": "/feed.xml" } },
  openGraph: { title: "رادار جهان", description: "رادار خبری زنده و تقویم همه تمدن‌ها", type: "website", locale: "fa_IR" },
  icons: {
    // ترتیب مهم است: ICO برای سازگاری universal (به‌خصوص Android Chrome که SVG را نمی‌فهمد)
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/logo.svg", type: "image/svg+xml" },
    ],
    shortcut: [{ url: "/favicon.ico" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#070b14",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // مقدار اولیهٔ «امروز» برای SSR — پس از mount، ساعت دستگاه کاربر ملاک است (بخش ۲)
  const todayIso = todayIsoUtc();
  return (
    <html lang="fa" dir="rtl">
      <body className="antialiased">
        {/* preload فونت اصلی — حذف FOUT در اولین رندر (React 19 این تگ را به head منتقل می‌کند) */}
        <link rel="preload" href="/fonts/Vazirmatn-var.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: "if('serviceWorker' in navigator){addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}))}" }} />
        <SettingsProvider>
          <CalendarProvider serverToday={todayIso}>{children}</CalendarProvider>
        </SettingsProvider>
        {/* فوتر v4 — سه‌ستونه مرتب: هویت · ناوبری سریع · منابع و مجوزها */}
        <footer className="mt-auto border-t border-line/60 bg-[#050810]/70 pb-24 md:pb-0">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
            <div className="grid gap-8 md:grid-cols-[1.2fr_1fr_1.2fr]">
              {/* هویت */}
              <div>
                <div className="flex items-center gap-2.5">
                  <img src="/logo.svg" alt="نشان رادار جهان" className="h-8 w-8" />
                  <span className="text-[16px] font-extrabold text-white">
                    رادار{" "}
                    <span className="bg-gradient-to-l from-emerald-300 via-teal-200 to-sky-300 bg-clip-text text-transparent">
                      جهان
                    </span>
                  </span>
                </div>
                <p className="mt-3 max-w-sm text-xs leading-6 text-ink2">
                  رادار خبری زنده از رسانه‌های دنیا به‌همراه تقویم چندتمدنی، مناسبت‌ها و رویدادهای تاریخی — در یک کنسول آرام و فارسی.
                </p>
                <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                  <span className="live-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  به‌روزرسانی خودکار هر ۱۰ دقیقه
                </div>
              </div>

              {/* ناوبری سریع */}
              <nav aria-label="ناوبری فوتر">
                <div className="text-xs font-bold text-ink3">بخش‌های سایت</div>
                <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  {[
                    { id: "dashboard", label: "داشبورد رادار" },
                    { id: "news", label: "مرورگر اخبار" },
                    { id: "calendar", label: "تقویم جهانی" },
                    { id: "converter", label: "تبدیل تاریخ" },
                    { id: "bookmarks", label: "نشان‌شده‌ها" },
                    { id: "sources", label: "منابع و مجوزها" },
                  ].map((l) => (
                    <li key={l.id}>
                      <a className="footer-link" href={`/?tab=${l.id}`}>
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              {/* منابع و مجوزها */}
              <div className="text-xs leading-6 text-ink2">
                <div className="font-bold text-ink3">منابع داده</div>
                <p className="mt-3">
                  اخبار: <b>RSS رسمی رسانه‌ها</b> + کانال‌های عمومی تلگرام با برچسب «تأییدنشده» ·
                  رویدادهای تاریخی: ویکی‌پدیا (<span dir="ltr">CC BY-SA</span>) · تعطیلات کشورها: Nager.Date ·
                  تعطیلات رسمی ایران: time.ir · تقویم‌ها با <span dir="ltr">Intl (ICU)</span> و astronomy-engine
                </p>
                <Link className="footer-link mt-2 inline-block font-semibold" href="/?tab=sources">
                  فهرست کامل منابع و مجوزها ←
                </Link>
              </div>
            </div>

            <div className="divider-glow mt-8 opacity-50" aria-hidden="true" />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink3">
              <span>© {new Date().getFullYear()} رادار جهان — پروژهٔ متن‌باز نمایشی</span>
              <span className="tnum">ساخته‌شده با Next.js · Tailwind v4 · سیستم طراحی «شفق رادار v4»</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
