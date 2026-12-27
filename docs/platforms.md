# نسخه‌های نصبی: وب، اندروید، ویندوز (و مک/لینوکس)

> پرسش: «آیا می‌شود نسخهٔ اندروید و ویندوز ساخت؟ نصبی؟»
> پاسخ کوتاه: **بله — بدون بازنویسی کد.** یک کد وب → سه بستهٔ نصبی. نقشهٔ راه در این فایل است.

## معماری پیشنهادی: یک کد، سه بسته

| پلتفرم | روش | خروجی | حجم تقریبی | زحمت |
|---|---|---|---|---|
| **وب (PWA)** | `site.webmanifest` + آیکون‌ها + HTTPS | نصب مستقیم از مرورگر (Chrome/Edge «Install app»، iOS «Add to Home Screen») | ۰ | ✅ **انجام شده** |
| **اندروید** | TWA با **PWABuilder** یا **Bubblewrap** | `app-release-signed.aab` / `.apk` | ~۲MB | نیم روز + HTTPS |
| **ویندوز** | **Tauri 2** (WebView2 بومی سیستم) | نصاب `.exe` (NSIS) و `.msi` | ~۱۰MB | یک روز |
| ویندوز (جایگزین) | PWA از Edge/Chrome | نصب مستقیم از مرورگر | ۰ | صفر |
| ویندوز (جایگزین) | Electron | `.exe` با رانتر خودش | ~۱۵۰MB | یک روز (سبک‌تر بودن Tauri توصیه می‌شود) |
| مک / لینوکس | همان Tauri | `.dmg` / `.AppImage` / `.deb` | ~۱۰MB | همان پیکربندی Tauri |

چرا این مسیر؟ چون «رادار جهان» یک SPA کامل با API داخل همان Next.js است؛ منطق تقویم، اخبار و مناسبت‌ها همگی سمت سرور/وب هستند. بازنویسی بومی (Kotlin/Swift/C#) یعنی نگهداری ۳ کدبیس جدا — لازم نیست.

## آنچه همین حالا آماده است (PWA)

- `public/site.webmanifest` — نام، رنگ تم، آیکون‌های ۱۹۲/۵۱۲.
- `public/icon-192.png`، `icon-512.png`، `apple-touch-icon.png`، `favicon.ico`، `logo.svg`.
- `src/app/layout.tsx` — `manifest`، `themeColor: #070b14`، آیکون‌ها (ICO برای سازگاری Android Chrome).
- طراحی ریسپانسیو با ناوبری پایین موبایل + safe-area آیفون.

برای «نصب‌شدن» واقعی PWA فقط یک چیز کم است: **هاست HTTPS** (نصب PWA روی `localhost`/IP خام در Chrome پیشنهاد نمی‌شود). با Caddy موجود در `docs/deployment.md` یک دامنه + گواهی ACME کافی است.

## اندروید (APK/AAB) — مراحل

1. سایت را روی HTTPS مستقر کنید (پیش‌نیاز TWA).
2. ساده‌ترین راه: [PWABuilder.com](https://www.pwabuilder.com) — آدرس سایت را بدهید → «Android package» → خروجی AAB امضاشده با گزینهٔ TWA. برای انتشار در کافه‌مارکت نسخهٔ `.aab` لازم است؛ برای نصب مستقیم روی گوشی `.apk` همان بسته کافی است.
3. روش دستی: `npx @bubblewrap/cli init --manifest https://example.ir/site.webmanifest` → `bubblewrap build`.
4. امضا: یک keystore بسازید (`keytool -genkeypair`) و امن نگه دارید؛ به‌روزرسانی‌های بعدی باید با همان امضا باشند.
5. پیوند سایت↔اپ: فایل `.well-known/assetlinks.json` با SHA-256 امضا در هاست (PWABuilder خروجی‌اش را می‌سازد) — تا اپ بدون نوار آدرس و با تأیید دیجیتال باز شود.
6. انتشار در کافه‌مارکت: حساب توسعه‌دهندهٔ گوگل (یک‌بار ۲۵ دلار) + `docs/` اسکرین‌شات‌ها.

نکته: نیاز به Android Studio/SDK در این سندباکس وجود ندارد؛ ساخت بسته در **GitHub Actions** با اکشن PWABuilder یا bubblewrap انجام می‌شود (کار کاملاً ابری).

## ویندوز (نصاب exe) — مراحل

1. **Tauri 2** را اضافه کنید: `bun add -D @tauri-apps/cli` → `bunx tauri init` (شناسه: `ir.radarjahan.app`، آدرس: آدرس سایت مستقر یا `http://localhost:3000` برای نسخهٔ لوکال).
2. آیکون‌ها: `bunx tauri icon public/logo.svg` (همهٔ سایزهای لازم ساخته می‌شود).
3. ساخت نصاب: `bunx tauri build` → خروجی `src-tauri/target/release/bundle/nsis/*.exe` و `msi/*.msi`.
4. پیش‌نیاز ساخت ویندوز: ماشین ویندوزی یا **GitHub Actions** با `windows-latest` runner (اکشن رسمی `tauri-apps/tauri-action` خروجی Release می‌سازد) — روی لینوکس فقط بسته‌های لینوکسی ساخته می‌شود.
5. WebView2 روی ویندوز ۱۱ و ویندوز ۱۰ به‌روز، از قبل هست؛ روی سیستم‌های قدیمی، نصاب NSIS خودش رانتر را نصب می‌کند.
6. امضای کد (اختیاری، برای حذف هشدار SmartScreen): گواهی Code Signing — برای استفادهٔ شخصی لازم نیست.

## چک‌لیست قبل از بسته‌بندی

- [ ] استقرار HTTPS (پیش‌نیاز TWA و نصب PWA) — مستند در `deployment.md`.
- [ ] `site.webmanifest` روی دامنهٔ نهایی تست شود (Chrome DevTools → Application → Manifest).
- [ ] آیکون maskable ۵۱۲ برای اندروید (PWABuilder خودش چک می‌کند).
- [ ] `assetlinks.json` روی `.well-known/` مستقر شود.
- [ ] نسخه/شماره بیلد در `tauri.conf.json` و `site.webmanifest` هم‌گام نگه داشته شود.

## وضعیت در این سندباکس

- ساخت APK (نیاز به Android SDK/keystore) و ساخت EXE (نیاز به ویندوز) **در سندباکس لینوکسی این پروژه ممکن نیست** — اما مسیر GitHub Actions در بالا کامل مستند شده و می‌تواند در یک نوبت بعدی به‌صورت خودکار به مخزن اضافه شود.
- بخش PWA (وب‌اپ نصب‌شدنی) همین حالا فعال است.
