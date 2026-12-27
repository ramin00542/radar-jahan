# ایرادهای شناخته‌شده و دیباگ

این فایل خروجی رجیستری رسمی `audit/findings-registry.md` است، به‌علاوهٔ راستی‌آزمایی تازه در **۲۳ دسامبر ۲۰۲۶**. قاعدهٔ پروتکل: **NOT FOUND ≠ SAFE** — چیزی که پیدا نکردیم «سالم» نیست.

## پروتکل Findings

- **ID:** `[CATEGORY]-[BATCH]-[SEQ]` — دسته‌ها: `UI`, `LOGIC`, `SEC`, `PERF`, `DATA`, `PLAT`, `HIDDEN`.
- **Severity:** `CRITICAL` / `MEDIUM` / `MINOR`.
- **State Machine:** `CREATED → REPRO_VALIDATED → FIXED → VERIFIED → AUDITED` (برگشت به `REGRESSED` ممکن است).
- هر تغییر Status باید با شواهد تازه (ps/ls/curl/log) مستند شود.
- تفکیک Symptom/Root Cause مجاز است: علامت ID اصلی را نگه می‌دارد، علت ریشه‌ای ID جدید می‌گیرد.

## جدول وضعیت (راستی‌آزمایی ۲۴ دسامبر ۲۰۲۶ — پس از استقرار production)

| ID | Severity | Status | موضوع | شواهد تازه |
|---|---|---|---|---|
| `PLAT-B09-001` | CRITICAL | **FIXED (۲۴ دسامبر)** | سرور در حالت dev روی :3000 سرو می‌شد | `curl :3000` → HTTP 200 در ۰.۹s با standalone production؛ پروسهٔ `node server.js` از `next-service-dist/` |
| `PLAT-B09-002` | CRITICAL | **FIXED (۲۴ دسامبر)** | ریشه: `next-service-dist/server.js` وجود نداشت | `next-service-dist/server.js` ساخته شد (بیلد standalone + static + public)؛ `scripts/deploy-prod.sh` + post-commit hook هم‌راستا |
| `HIDDEN-B09-001` | MEDIUM | **FIXED (۲۳ دسامبر)** | `dev.log` بدون rotation | `tee dev.log` از `scripts.dev` حذف شده؛ فایل `dev.log` وجود ندارد (`ls` → no log files) |
| `HIDDEN-B09-002` | MEDIUM | **FIXED (۲۳ دسامبر)** | لاگ query پریسما در dev | `src/lib/db.ts` → لاگ query فقط با `DB_DEBUG=1`؛ پیش‌فرض فقط `error`/`warn` |
| `LOGIC-B09-001` | MEDIUM | **FIXED (۲۳ دسامبر)** | خطای `Invalid Promise.all` در upsert | `src/lib/upsert.ts` → `Promise.allSettled` + لاگ آیتم ناموفق؛ شکست یک ردیف کل chunk را نمی‌اندازد |
| `HIDDEN-B09-003` | MEDIUM | **FIXED (۲۳ دسامبر)** | `node:crypto` در Edge Runtime | `createHash` در `day.ts`/`translate.ts` با FNV-1a خالص (`src/lib/hash.ts`) جایگزین شد؛ `grep node:crypto src` → فقط کامنت |
| `SEC-P7-001` | TBD | **PART-FIXED (۲۷ دسامبر)** | Rate limit رفرش دستی | `src/app/api/news/refresh/route.ts`: فقط POST؛ ۱/دقیقه/IP + سقف کلی ۱/۳۰ث؛ Caddy حالا `X-Forwarded-For` را با remote_host بازنویسی می‌کند (ضد جعل پشت پروکسی). باقی‌مانده: ذخیرهٔ پایدار (SQLite/Redis) و `rate_limit` واقعی در لبه — PART 7 |

## جزئیات و برنامهٔ فیکس

### ۱) PLAT-B09-001 + PLAT-B09-002 — سرو شدن dev به‌جای production — ✅ فیکس شد (۲۴ دسامبر)

**اقدام انجام‌شده:**
1. `bun run build` → کپی `.next/standalone/.` + `.next/static` + `public` به `next-service-dist/` (مطابق `docs/deployment.md`).
2. `scripts/deploy-prod.sh` نوشته شد: خاموش‌کردن سرور قبلی → پرکردن dist → اجرای `node server.js` با خروجی `DATABASE_URL`/`ADMIN_PASSWORD` از `.env` → بررسی سلامت.
3. post-commit hook با قرارداد جدید هم‌راستا شد (اول `next-service-dist`، بعد `.next/standalone`).
4. **نکتهٔ استقرار:** اجرای سرور از داخل `next-service-dist/` یعنی `DATABASE_URL` باید **مسیر مطلق** باشد (`file:/home/z/my-project/db/custom.db` در `.env`) — مسیر نسبی به `dist/db/...` اشاره می‌کرد و `Socket timeout` می‌داد.

**راستی‌آزمایی (۲۴ دسامبر):** `curl /` → HTTP 200 (۰.۹s، عنوان «رادار جهان»)، `/api/health` → `{"ok":true}`، `/api/admin/channels` بدون کلید → **401** (نه 503) یعنی `ADMIN_PASSWORD` از `.env` بارگذاری شده. فقط اولین درخواست بلافاصله پس از boot می‌تواند با خزش خودکار هم‌زمان 500 بدهد (بند جدید پایین صفحه)؛ درخواست‌های بعدی گرم و سریع‌اند.

### ۲) HIDDEN-B09-001 — رشد dev.log

- ریشه: `"dev": "next dev -p 3000 2>&1 | tee dev.log"` در `package.json` + لاگ query (HIDDEN-B09-002).
- ریسک: پر شدن دیسک (در فاز burst تا ۴۰ مگابایت/ساعت اندازه‌گیری شد) و کندی ابزارها.
- فیکس پیشنهادی: حذف `tee dev.log` از `scripts.dev`، یا rotation روزانه، یا `PRISMA_LOG_QUERY=0` در dev.
- پاک‌سازی موقت: `: > dev.log` (فقط وقتی سرور مشغول نیست).

### ۳) HIDDEN-B09-002 — لاگ query پریسما

- `src/lib/db.ts:11` → در dev `['query','error']`. با توجه به dev mode (PLAT-B09-001) کل queryها به `dev.log` می‌ریزند.
- فیکس: لاگ query را به فلگ `DEBUG_PRISMA` وصل کن، یا در dev فقط `error`.

### ۴) LOGIC-B09-001 — شکست Promise.all در upsert — ✅ فیکس شد

- فیکس (۲۳ دسامبر): `Promise.allSettled` در `src/lib/upsert.ts` + لاگ `[upsert] مقاله ذخیره نشد` برای آیتم‌های rejected؛ رفتار chunking و coalesce دست‌نخورده ماند.
- برای `VERIFIED`: در نوبت اجرای فیدها یک لاگ موفق + شمارش مقایسه‌ای ردیف‌ها در برابر آیتم‌های fetch‌شده ثبت شود.

### ۵) HIDDEN-B09-003 — node:crypto در Edge

- `src/lib/day.ts:1` → `import { createHash } from "node:crypto"`؛ trace: `instrumentation → occasion-crawler → day.ts`.
- پرسش باز: آیا زمان‌بند مناسبت‌ها در Edge bundle می‌شکند؟ سایت فعلاً کار می‌کند.
- فیکس: import داینامیک/مشروط در runtime نود، یا جایگزینی hash با Web Crypto (`crypto.subtle.digest`).

### ۶) SEC-P7-001 — rate limit

- ۱ درخواست/دقیقه/IP در حافظه؛ با restart ریست می‌شود و `x-forwarded-for` در دسترسی مستقیم قابل جعل است.
- در پشت Caddy قابل اتکاست. برای production: rate limit در Caddy یا لایهٔ edge.

## بازطراحی ظاهری v21 — باگ‌های UI رفع‌شده (راستی‌آزمایی ۲۳ دسامبر)

راستی‌آزمایی با اسکرین‌شات واقعی (دسکتاپ ۱۴۴۰px + موبایل ۳۹۰px، تب‌های رادار/اخبار/تقویم/تنظیمات) و `tsc`/eslint/۷۹ تست سبز:

| ID | Severity | Status | موضوع | فیکس |
|---|---|---|---|---|
| `UI-B21-001` | MEDIUM | **FIXED** | جدول کانال‌های ادمین روی موبایل بریده می‌شد (`overflow-hidden`) | `overflow-x-auto` در `AdminDialog.tsx` |
| `UI-B21-002` | MEDIUM | **FIXED** | دوبار padding پایین موبایل (محتوا `pb-24` + فوتر `pb-24`) | محتوا → `pb-10 md:pb-16`؛ فوتر پاک‌سازی ناوبری را پوشش می‌دهد |
| `UI-B21-003` | MINOR | **FIXED** | `font-mono` روی ارقام فارسی ساعت → فونت fallback | `tnum` (tabular-nums) در `LiveClock` |
| `UI-B21-004` | MINOR | **FIXED** | چیپ سفید «همه» روی تم تیره | کلاس واحد `chip`/`chip-on` در همهٔ فیلترها |
| `UI-B21-005` | MINOR | **FIXED** | عنوان تکراری مناسبت‌ها وقتی ترجمهٔ ماشینی = متن اصلی | شرط `titleEn !== title` در `MonthOccasions` |
| `UI-B21-006` | MINOR | **FIXED** | input تاریخ با picker روشن روی تم تیره | `color-scheme: dark` در `:root` |
| `UI-B21-007` | MINOR | **FIXED** | دکمهٔ «امروز»/صفحه‌بندی/لوگو بدون hover؛ دکمه‌های ۵‌گانهٔ ناهماهنگ | سیستم واحد `.btn` (hover + disabled) |
| `UI-B21-008` | MINOR | **FIXED** | متن‌های `slate-500/600` و `text-[9px]/[10px]` زیر آستانهٔ خوانایی | توکن‌های `ink3` + کف `text-[11px]` در کل رابط |
| `UI-B21-009` | MINOR | **FIXED** | انیمیشن‌های مرده (`.ticker-track`، `.radar-sweep` بلااستفاده) | حذف CSS مرده؛ `.radar-sweep` به Hero و بج «زنده» وصل شد |
| `UI-B21-010` | MINOR | **FIXED** | سلول‌های تقویم بدون aria-label؛ تیکر با `role=marquee` نامعتبر | aria-label سلول/ورودی تاریخ؛ `role="region"` |
| `UI-B21-011` | MINOR | **FIXED** | ناوبری دسکتاپ/موبایل دو منبع برچسب متفاوت | جدول `TABS` با `label`/`short` واحد |
| `UI-B21-012` | MINOR | **FIXED** | ~۱۵۰ ایموجی به‌جای آیکون + ۳ کپی موازی `TYPE_FA` | `Icon.tsx` + `Bits.tsx` + `OCC_TYPE_FA` مشترک |

باقی‌مانده از فاز قبل: فقط `SEC-P7-001` (rate limit در لایهٔ Caddy/edge) — بقیهٔ P0ها تا ۲۴ دسامبر بسته شدند (جدول بالا).

## موارد جدید (پیشنهاد ثبت، هنوز در registry نیستند)

> نکتهٔ اجرا: تغییر `ADMIN_PASSWORD`/هر متغیر `.env` فقط با restart سرور اعمال می‌شود. با `scripts/deploy-prod.sh` هم استقرار و هم اعمال env یک‌جا انجام می‌شود؛ یادآوری قدیمیِ «کلید مدیر تنظیم نشده» از ۲۴ دسامبر منتفی است.

| مورد | ریسک | اقدام پیشنهادی |
|---|---|---|
| **اولین درخواست پس از boot ممکن است 500 بدهد** (`PERF-B09-004`، MINOR) — مشاهدهٔ ۲۴ دسامبر: `curl /` بلافاصله پس از بالا آمدن → HTTP 500 در ۱۵s (`Socket timeout` روی `newsArticle.upsert`)؛ درخواست دوم → 200 در ۰.۹s | خزش خودکار boot و اولین SSR هم‌زمان روی قفل‌نویس SQLite رقابت می‌کنند | برای انتشار واقعی: warm-up request در اسکریپت استقرار بعد از sleep، یا جابه‌جایی خزش boot به تأخیر کوتاه؛ در ترافیک عادی اثری ندارد |
| **`translationCache.create` → `upsert` شد (۲۴ دسامبر)** | در burst بازسازی کش، فراخوانی موازی برای یک متن P2002 می‌داد (۱۳۲ خط لاگ در boot؛ catch‌شده و بی‌ضرر) | انجام شد — نویز لاگ صفر شد |
| **پایگاه دادهٔ SQLite در مخزن محلی** | حجم + دادهٔ runtime | در GitHub قرار نمی‌گیرد؛ برای production از migration + backup استفاده کنید |
| **باینری‌های رستر در `public/`** | آیکون‌های PNG از لوگو تولید شده‌اند | در صورت نیاز با `scripts/make-logo-png.mjs` بازتولید کنید |
| **حذف `node_modules/@next/*-musl` پس از هر بازیابی sandbox** | بازیابی محیط باینری‌های musl (۱۰۵MB) را برمی‌گرداند؛ سیستم گلیب‌سی است و استفاده نمی‌شوند | در صورت بازگشت حجم: `rm -rf node_modules/@next/swc-linux-x64-musl node_modules/@next/safe-image-optimization-linux-x64-musl` (با `bun install` دوباره می‌آیند — بی‌خطر) |

## باگ جدید دیدید؟

1. یک ID با قاعدهٔ `[CATEGORY]-[BATCH]-[SEQ]` انتخاب کنید.
2. Severity را با معیار بنویسید (نه با احساس).
3. **شواهد خام** جمع کنید: `ps`, `ls`, `curl`, خط لاگ، شمارش.
4. State Machine را در `audit/findings-registry.md` به‌روزرسانی کنید: `CREATED → REPRO_VALIDATED`.
5. بعد از فیکس: `FIXED`، سپس با راستی‌آزمایی مستقل `VERIFIED`.
