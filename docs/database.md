# دیتابیس

پایگاه داده: **SQLite** با **Prisma 6.11**. مسیر فایل با `DATABASE_URL` در `.env` تعیین می‌شود (پیش‌فرض `file:./prisma/dev.db`). همهٔ مدل‌ها در `prisma/schema.prisma` تعریف شده‌اند.

> **نکتهٔ مخزن:** فایل‌های دیتابیس (۵۳ مگابایت `db/custom.db` و ۳۰ مگابایت `prisma/dev.db`) دادهٔ runtime محلی‌اند و در GitHub قرار نمی‌گیرند. برای اجرای تازه، `bun run db:push` کافی است.

## مدل‌ها (۸ مدل)

| مدل | جدول | مسئولیت |
|---|---|---|
| `NewsArticle` | `news_articles` | هر خبر (RSS/تلگرام/GDELT)؛ فیلتر و نشانک روی آن |
| `NewsSource` | `news_sources` | وضعیت آخرین fetch هر فید (موفق/خطا، تعداد) |
| `TelegramChannel` | `telegram_channels` | کانال‌های عمومی تلگرام (seed + ادمین) |
| `CalendarEvent` | `calendar_events` | مناسبت‌های همهٔ تقویم‌ها؛ مدل اصلی بخش ۱۰ |
| `OnThisDayCache` | `on_this_day_cache` | کش «در چنین روزی» |
| `TranslationCache` | `translation_cache` | کش دائمی ترجمهٔ ماشینی (هر متن یک‌بار) |
| `Bookmark` | `bookmarks` | نشانک کاربر (cascade با خبر) |
| `Meta` | `meta` | key-value برای نسخهٔ seed و metadata |

## مدل اصلی مناسبت (`CalendarEvent`)

```prisma
id          Int      @id @default(autoincrement())
calendar    String   // gregorian | jalali | hijri | hebrew | chinese
year        Int?     // null = هر سال تکرار می‌شود
month       Int
day         Int
title       String
titleEn     String?
description String?
type        String   // holiday | observance | gaming | ...
region      String   @default("جهانی")
emoji       String?
origin      String   @default("seed") // seed | wikipedia | timeir | calendarific
sourceRef   String?  // «منبع: ...»
isoDate     String?  // فقط ردیف‌های کرال‌شده
categories  String?  // JSON آرایه‌ای از OccCategoryId
sourceUrl   String?  // لینک منبع
reliability String?  // official | credible | community
isHoliday   Boolean?
rule        String?  // fixed:gregorian · fixed:hijri · computed:2026 · nth-weekday:m:w:n
```

- **یکتایی:** `@@unique([origin, isoDate, title])` → کرالر روزانه upsert می‌کند، نه insert تکراری.
- **ایندکس‌ها:** `(calendar, month, day)` برای پرس‌وجوی روز، و `isoDate` برای تاریخ مطلق.
- **قاعدهٔ نمایش:** اگر `sourceRef`/`sourceUrl` خالی باشد، UI آیتم را نشان نمی‌دهد (قاعدهٔ «بدون منبع ننویس»).

## مدل خبر (`NewsArticle`)

```prisma
id          Int      @id @default(autoincrement())
title       String
description String?
url         String   @unique
imageUrl    String?
source      String
sourceId    String
category    String
language    String   @default("en")
country     String?
publishedAt DateTime
fetchedAt   DateTime @default(now())
```

- `url` یکتاست → upsert بر اساس URL.
- ایندکس‌ها روی `category` و `publishedAt` (تیکر و فیلتر سریع).
- `sourceId` با `tg-` شروع شود = کانال تلگرام (فیلتر `srcType`).

## جدول‌های کش

| جدول | کلید | اعتبار |
|---|---|---|
| `on_this_day_cache` | `(month, day, lang)` یکتا | دائمی تا تغییر |
| `translation_cache` | `hash` یکتا | دائمی (هر متن فقط یک‌بار ترجمه) |

هر دو برای صرفه‌جویی در تماس با سرویس بیرونی (ویکی‌مدیا/LLM) و جلوگیری از سکهٔ تکراری.

## دستورات Prisma

```bash
bun run db:push       # همگام‌سازی schema با دیتابیس (پذیرش از دست رفتن داده)
bun run db:generate   # تولید client
bun run db:migrate    # migration در حالت dev
bun run db:reset     # بازنشانی کامل
```

## نکات عملی

- **از `db:push --accept-data-loss` در production استفاده نکنید**؛ برای production از migration استفاده کنید.
- قبل از هر تغییر schema، از `db/custom.db` نسخهٔ پشتیبان بگیرید (فایل بزرگ است؛ `cp` کافی است).
- SQLite با چند نویسندهٔ هم‌زمان محدودیت دارد؛ زمان‌بندها و API روی یک پروسه اجرا می‌شوند و Zustand/Prisma client را در `globalThis` نگه می‌دارند تا در HMR چند نسخه ساخته نشود.
- پرس‌وجوهای Prisma در حالت development لاگ می‌شوند (`src/lib/db.ts:11`) — در production فقط `error`. این لاگ عامل رشد `dev.log` است (`known-issues.md`).
