# ایرادهای شناخته‌شده و دیباگ

این فایل خروجی رجیستری رسمی `audit/findings-registry.md` است، به‌علاوهٔ راستی‌آزمایی تازه در **۲۳ دسامبر ۲۰۲۶**. قاعدهٔ پروتکل: **NOT FOUND ≠ SAFE** — چیزی که پیدا نکردیم «سالم» نیست.

## پروتکل Findings

- **ID:** `[CATEGORY]-[BATCH]-[SEQ]` — دسته‌ها: `UI`, `LOGIC`, `SEC`, `PERF`, `DATA`, `PLAT`, `HIDDEN`.
- **Severity:** `CRITICAL` / `MEDIUM` / `MINOR`.
- **State Machine:** `CREATED → REPRO_VALIDATED → FIXED → VERIFIED → AUDITED` (برگشت به `REGRESSED` ممکن است).
- هر تغییر Status باید با شواهد تازه (ps/ls/curl/log) مستند شود.
- تفکیک Symptom/Root Cause مجاز است: علامت ID اصلی را نگه می‌دارد، علت ریشه‌ای ID جدید می‌گیرد.

## جدول وضعیت (راستی‌آزمایی ۲۳ دسامبر ۲۰۲۶)

| ID | Severity | Status | موضوع | شواهد تازه |
|---|---|---|---|---|
| `PLAT-B09-001` | CRITICAL | **STILL ACTIVE** | سرور در حالت dev روی :3000 سرو می‌شود | `ps`: `bun run dev → next dev → next-server v16.1.3` |
| `PLAT-B09-002` | CRITICAL | **OPEN** | ریشه: `next-service-dist/server.js` وجود ندارد → fallback به dev | `ls next-service-dist` → No such file |
| `HIDDEN-B09-001` | MEDIUM | **OPEN** | `dev.log` بدون rotation | `dev.log` تا ۱۸ مگابایت رشد می‌کند (ریست با restart) |
| `HIDDEN-B09-002` | MEDIUM | **OPEN** | لاگ query پریسما در dev | `src/lib/db.ts:11` |
| `LOGIC-B09-001` | MEDIUM | **FIXED (۲۳ دسامبر)** | خطای `Invalid Promise.all` در upsert | `src/lib/upsert.ts` → `Promise.allSettled` + لاگ آیتم ناموفق؛ شکست یک ردیف کل chunk را نمی‌اندازد |
| `HIDDEN-B09-003` | MEDIUM | **OPEN** | `node:crypto` در Edge Runtime | `src/lib/day.ts:1` |
| `SEC-P7-001` | TBD | **OPEN → PART 7** | Rate limit رفرش دستی | `src/app/api/news/refresh/route.ts`: ۱/دقیقه/IP، `x-forwarded-for` قابل جعل در دسترسی مستقیم |

## جزئیات و برنامهٔ فیکس

### ۱) PLAT-B09-001 + PLAT-B09-002 — سرو شدن dev به‌جای production

**علامت:** سایت روی `:3000` با `next dev` سرو می‌شود؛ بیلد production پاک می‌شود و assetها هش dev دارند.
**ریشه:** `.zscripts/start.sh` فقط در صورت وجود `next-service-dist/server.js` سرور production را بالا می‌آورد؛ این آرتیفکت هرگز ساخته نشده (`NOT FOUND`).

**برنامهٔ فیکس (تصمیم قبلی: گزینهٔ ب):**
1. `next build` را اجرا و `.next/standalone` را به `next-service-dist/` کپی کن (static + public).
2. post-commit hook را با قرارداد جدید هم‌راستا کن.
3. Regression: restart درخت → تأیید prod روی `:3000` و هش asset تولیدی.

> تا فیکس، **هیچ بیلدی را در همین پروژه پاک نکنید** و `next dev` را روی `:3000` نگه دارید.

### ۲) HIDDEN-B09-001 — رشد dev.log

- ریشه: `"dev": "next dev -p 3000 2>&1 | tee dev.log"` در `package.json` + لاگ query (HIDDEN-B09-002).
- فیکس پیشنهادی: حذف `tee dev.log` از `scripts.dev`، یا rotation روزانه، یا `PRISMA_LOG_QUERY=0` در dev.

### ۳) HIDDEN-B09-002 — لاگ query پریسما

- `src/lib/db.ts:11` → در dev `['query','error']`.
- فیکس: لاگ query را به فلگ `DEBUG_PRISMA` وصل کن، یا در dev فقط `error`.

### ۴) LOGIC-B09-001 — شکست Promise.all در upsert — ✅ فیکس شد

- فیکس (۲۳ دسامبر): `Promise.allSettled` در `src/lib/upsert.ts` + لاگ `[upsert] مقاله ذخیره نشد` برای آیتم‌های rejected؛ رفتار chunking و coalesce دست‌نخورده ماند.
- برای `VERIFIED`: در نوبت اجرای فیدها یک لاگ موفق + شمارش مقایسه‌ای ردیف‌ها در برابر آیتم‌های fetch‌شده ثبت شود.

### ۵) HIDDEN-B09-003 — node:crypto در Edge

- `src/lib/day.ts:1` → `import { createHash } from "node:crypto"`.
- فیکس: import داینامیک/مشروط در runtime نود، یا جایگزینی hash با Web Crypto (`crypto.subtle.digest`).

### ۶) SEC-P7-001 — rate limit

- ۱ درخواست/دقیقه/IP در حافظه؛ با restart ریست می‌شود و `x-forwarded-for` در دسترسی مستقیم قابل جعل است.
- در پشت Caddy قابل اتکاست. برای production: rate limit در Caddy یا لایهٔ edge.

## بازطراحی ظاهری v21 — باگ‌های UI رفع‌شده (راستی‌آزمایی ۲۳ دسامبر)

راستی‌آزمایی با اسکرین‌شات واقعی (دسکتاپ ۱۴۴۰px + موبایل ۳۹۰px، تب‌های رادار/اخبار/تقویم/تنظیمات) و `tsc`/eslint/۷۹ تست سبز:

| ID | Severity | Status | موضوع | فیکس |
|---|---|---|---|---|
| `UI-B21-001` | MEDIUM | **FIXED** | جدول کانال‌های ادمین روی موبایل بریده می‌شد (`overflow-hidden`) | `overflow-x-auto` در `AdminDialog.tsx` |
| `UI-B21-002` | MEDIUM | **FIXED** | دوبار padding پایین موبایل (محتوا `pb-24` + فوتر `pb-24`) | محتوا → `pb-10 md:pb-16` |
| `UI-B21-003` | MINOR | **FIXED** | `font-mono` روی ارقام فارسی ساعت → فونت fallback | `tnum` (tabular-nums) در `LiveClock` |
| `UI-B21-004` | MINOR | **FIXED** | چیپ سفید «همه» روی تم تیره | کلاس واحد `chip`/`chip-on` |
| `UI-B21-005` | MINOR | **FIXED** | عنوان تکراری مناسبت‌ها وقتی ترجمهٔ ماشینی = متن اصلی | شرط `titleEn !== title` در `MonthOccasions` |
| `UI-B21-006` | MINOR | **FIXED** | input تاریخ با picker روشن روی تم تیره | `color-scheme: dark` در `:root` |
| `UI-B21-007` | MINOR | **FIXED** | دکمه‌های بدون hover؛ ۵ استایل دکمهٔ ناهماهنگ | سیستم واحد `.btn` |
| `UI-B21-008` | MINOR | **FIXED** | متن‌های `slate-500/600` و `text-[9px]/[10px]` زیر آستانهٔ خوانایی | توکن‌های `ink3` + کف `text-[11px]` |
| `UI-B21-009` | MINOR | **FIXED** | انیمیشن‌های مرده (`.ticker-track`، `.radar-sweep` بلااستفاده) | حذف CSS مرده؛ `.radar-sweep` به Hero وصل شد |
| `UI-B21-010` | MINOR | **FIXED** | سلول‌های تقویم بدون aria-label؛ تیکر `role=marquee` نامعتبر | aria-label + `role="region"` |
| `UI-B21-011` | MINOR | **FIXED** | ناوبری دسکتاپ/موبایل دو منبع برچسب متفاوت | جدول `TABS` با `label`/`short` واحد |
| `UI-B21-012` | MINOR | **FIXED** | ~۱۵۰ ایموجی به‌جای آیکون + ۳ کپی موازی `TYPE_FA` | `Icon.tsx` + `Bits.tsx` + `OCC_TYPE_FA` مشترک |

باقی‌مانده از فاز قبل: `PLAT-B09-001/002` (سرو dev)، `HIDDEN-B09-001/002` (لاگ)، `HIDDEN-B09-003` (node:crypto)، `SEC-P7-001` (rate limit) — هنوز OPEN.

## موارد جدید (پیشنهاد ثبت، هنوز در registry نیستند)

> نکتهٔ اجرا: تغییر `ADMIN_PASSWORD`/هر متغیر `.env` فقط با restart سرور اعمال می‌شود.

| مورد | ریسک | اقدام پیشنهادی |
|---|---|---|
| **کلید پیش‌فرض ادمین در کد** (`DEFAULT_ADMIN_KEY`) | هر کسی با سورس می‌تواند وارد پنل مدیر شود | **رفع شد (۲۳ دسامبر):** fallback حذف و `ADMIN_PASSWORD` اجباری شد؛ مقدار در `.env` محلی |
| **پایگاه دادهٔ SQLite در مخزن محلی** | حجم ۸۳ مگابایت + دادهٔ runtime | در GitHub قرار نمی‌گیرد؛ برای production از migration + backup استفاده کنید |
| **باینری‌های رستر در `public/`** | آیکون‌های PNG از لوگو تولید شده‌اند | با `scripts/make-logo-png.mjs` بازتولید کنید |

## باگ جدید دیدید؟

1. یک ID با قاعدهٔ `[CATEGORY]-[BATCH]-[SEQ]` انتخاب کنید.
2. Severity را با معیار بنویسید (نه با احساس).
3. **شواهد خام** جمع کنید: `ps`, `ls`, `curl`, خط لاگ، شمارش.
4. State Machine را در `audit/findings-registry.md` به‌روزرسانی کنید.
5. بعد از فیکس: `FIXED`، سپس با راستی‌آزمایی مستقل `VERIFIED`.
