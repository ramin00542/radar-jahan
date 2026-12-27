# رادار جهان 🌍

**رادار جهان** یک اپ تک‌صفحه‌ای فارسی (RTL) است که **تقویم چندتمدنی، مناسبت‌های منبع‌دار، اخبار زنده و حالت گیمر** را در یک صفحه جمع می‌کند.

> دادهٔ کاملاً واقعی: هیچ مناسبت، رویداد یا خبری از خود ساخته نشده؛ منبع هر آیتم در رابط کاربری دیده می‌شود و اختلاف منابع پنهان نمی‌شود.

## قابلیت‌ها

- **تقویم چندتمدنی:** شمسی (پیش‌فرض)، میلادی، قمری (ام‌القورا/جدولی)، عبری، چینی، شاهنشاهی (جلالی + ۱۱۸۰) — تبدیل محلی با `Intl.DateTimeFormat`، بدون API.
- **مناسبت‌ها (بخش ۱۰):** ۱۵ دسته، ۴۷۹ مناسبت Wikidata P837، تعطیلات رسمی ایران از time.ir (۳۶۵ روز، ۲۶ تعطیل)، فهرست روزبه‌روز ماه با ۴ تاریخ، جستجو/فیلتر چندانتخابی/کشور، اسکرول‌سینک، برچسب اعتبار منبع و «اختلاف منابع».
- **«در چنین روزی»:** Wikipedia On This Day، اول فارسی و در نبودن داده انگلیسی + ترجمهٔ ماشینی با برچسب.
- **اخبار:** ۱۱۲ فید RSS + کانال‌های تلگرام + GDELT، فیلتر کیفیت، حذف تکراری بین‌منبعی، نشانک.
- **حالت گیمر (بخش ۱۱):** ریلیز، رویدادها، رایگان/تخفیف، تریلر HLS، اخبار گیم — با فیلتر پلتفرم.
- **RTL کامل، ارقام فارسی، موبایل‌محور، دسترسی‌پذیری.**

## شروع سریع

```bash
bun install
cp .env.example .env          # DATABASE_URL و ADMIN_PASSWORD را تنظیم کنید
bunx prisma generate          # ساخت کلاینت Prisma برای کلون تازه
bun run db:push               # هم‌گام‌سازی اسکیما با دیتابیس (بدون پرچم حذف داده)
bun run dev                   # http://localhost:3000
```

تست:

```bash
bun scripts/unit-tests.ts      # 79 تست
npx tsc --noEmit
npx eslint .
```

## مستندات

| فایل | موضوع |
|---|---|
| [docs/README.md](docs/README.md) | نمای کلی و شروع سریع |
| [docs/architecture.md](docs/architecture.md) | معماری، تقویم، زمان‌بندها، کش |
| [docs/features.md](docs/features.md) | قابلیت‌های پیاده‌شده |
| [docs/data-sources.md](docs/data-sources.md) | منابع داده و مجوزها |
| [docs/api.md](docs/api.md) | مرجع ۲۰ مسیر API |
| [docs/database.md](docs/database.md) | مدل‌های Prisma |
| [docs/deployment.md](docs/deployment.md) | بیلد، استقرار، Caddy، GitHub |
| [docs/design-system.md](docs/design-system.md) | پالت، RTL، استاندارد SVG |
| [docs/testing.md](docs/testing.md) | تست و راستی‌آزمایی |
| [docs/known-issues.md](docs/known-issues.md) | ایرادهای شناخته‌شده |
| [docs/roadmap.md](docs/roadmap.md) | انجام‌شده‌ها و کارهای باقی‌مانده |
| [docs/suggestions.md](docs/suggestions.md) | پیشنهادهای اولویت‌دار |
| [docs/changelog.md](docs/changelog.md) | خط زمانی تغییرات |

## پشتهٔ فنی

Next.js 16 (App Router، `standalone`) · React 19 · TypeScript 5 · Tailwind CSS 4 · Prisma 6 + SQLite · Bun · astronomy-engine (فاز ماه) · hls.js · Vazirmatn (self-hosted).

## منابع و مجوز

- Wikidata **CC0**، ویکی‌پدیا **CC BY-SA**، time.ir و منابع رسمی با ارجاع.
- تصاویر گیم فقط hotlink رسمی؛ ذخیره/بازنشر ممنوع.
- بدون API Key پولی؛ کلیدهای اختیاری در `.env.example`.

## وضعیت

- استقرار production با بیلد `standalone` انجام می‌شود (`PLAT-B09-001/002` فیکس‌شده در ۲۴ دسامبر) — جزئیات در [docs/deployment.md](docs/deployment.md).
- کلید پیش‌فرض ادمین حذف شد؛ `ADMIN_PASSWORD` در `.env` الزامی است (بدون آن پنل با ۵۰۳ پاسخ می‌دهد).
