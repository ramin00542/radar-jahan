import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SettingsProvider } from "@/lib/settings";
import { CalendarProvider } from "@/lib/calendar-context";
import "./globals.css";
import { todayIsoUtc } from "@/lib/calendars";

export const metadata: Metadata = {
  title: "رادار جهان — اخبار زنده و تقویم همه تمدن‌ها",
  description:
    "رادار خبری زنده از سراسر جهان (بازی، فیلم، جنگ، اقتصاد، هوش مصنوعی و…) به همراه تقویم چندسیستمی، مناسبت‌ها و رویدادهای تاریخی هر روز.",
  manifest: "/site.webmanifest",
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
  themeColor: "#04060b",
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
        <SettingsProvider>
          <CalendarProvider serverToday={todayIso}>{children}</CalendarProvider>
        </SettingsProvider>
        <footer className="mt-auto border-t border-line/70 py-6 pb-24 text-center text-xs leading-6 text-ink2 md:pb-6">
          <div className="mx-auto max-w-3xl px-4">
            رادار جهان · اخبار از <b>رسانه‌ها و کانال‌های عمومی</b> (RSS رسمی رسانه‌ها + کانال‌های عمومی تلگرام با برچسب «تأییدنشده») ·
            رویدادهای تاریخی از ویکی‌پدیا (CC BY-SA) · تعطیلات کشورها از Nager.Date · تعطیلات رسمی ایران از time.ir ·
            تقویم‌ها با Intl (ICU) و astronomy-engine
          </div>
          <div className="mt-1 text-ink3">
            فهرست کامل <a className="text-brand hover:underline" href="/?tab=sources">منابع و مجوزها</a> در تب «منابع»
          </div>
        </footer>
      </body>
    </html>
  );
}
