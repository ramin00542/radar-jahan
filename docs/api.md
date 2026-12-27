# مرجع API

۲۰ مسیر در `src/app/api` وجود دارد. همه‌گیرنده‌های مشترک:

- `dynamic = "force-dynamic"`: هیچ کش HTTP-level روی پاسخ نیست؛ کش‌ها در کد و کنترل‌شده‌اند.
- **«امروز» از کلاینت**: پارامتر `today=YYYY-MM-DD` ارسال می‌شود؛ سرور فقط fallback دارد.
- **خطا**: پیام فارسی + status مناسب؛ endpointهای سنگین در شکست، کش کهنه با `stale: true` برمی‌گردانند.
- **ورودی نامعتبر**: ۴۰۰ با توضیح، بدون stack trace.

## تقویم و مناسبت

| مسیر | متد | پارامترها | توضیح |
|---|---|---|---|
| `/api/calendar/month` | GET | `today`, `date`, `calendar` = `persian` \| `gregorian` \| `shahanshahi` | شبکهٔ ماه + مناسبت‌های بازه |
| `/api/calendar/day` | GET | `date` | اطلاعات کامل یک روز (همهٔ تقویم‌ها، زودیاک، ماه قمری، مناسبت‌ها)؛ `maxDuration=60` |
| `/api/calendar/convert` | GET | `date` **یا** `from` + `y,m,d` | تبدیل بین تقویم‌ها؛ خروجی `getDayInfo` |
| `/api/occasions/month` | GET | `date`, `calendar`, `today`, `category`, `hist=1` | فهرست روزبه‌روز ماه در ۴ تقویم؛ `hist=1` رویدادهای تاریخی را می‌افزاید؛ خطا → ۵۰۲ فارسی + حفظ کش |
| `/api/occasions/crawl` | GET/POST | `date`, `key` (یا هدر `x-admin-key`) | کراول دستی ۸ منبع برای یک روز؛ `maxDuration=300` |

## داشبورد و دادهٔ عمومی

| مسیر | متد | پارامترها | توضیح |
|---|---|---|---|
| `/api/dashboard` | GET | `lang`, `date` | دادهٔ داشبورد (ساعت، تیترها، ماه قمری)؛ `maxDuration=60` |
| `/api/sources` | GET | — | فهرست منابع و وضعیت آخرین fetch |
| `/api/health` | GET | — | بررسی سلامت سرو |
| `/api/rates` | GET | — | نرخ ارز/طلا/کریپتو؛ کش ۵ دقیقه؛ در خطا `stale: true` |

## اخبار

| مسیر | متد | پارامترها | توضیح |
|---|---|---|---|
| `/api/news` | GET | `category`, `q` (≤۱۲۰), `lang`, `country`, `source`, `srcType=web\|telegram`, `page` (≤۱۰۰۰۰), `limit` (≤۱۰۰) | فهرست اخبار با فیلتر کیفیت و حذف تکراری بین‌منبعی |
| `/api/news/refresh` | GET/POST | `category`, `lang` | رفرش دستی؛ **۱ درخواست/دقیقه/IP** → ۴۲۹ با `Retry-After: 60`؛ `maxDuration=120` |
| `/api/news/stats` | GET | — | آمار تعداد خبر و وضعیت |
| `/api/bookmarks` | GET/POST | بدنه: `{ articleId }` | GET فهرست؛ POST **toggle** نشانک (اگر بود حذف، اگر نبود می‌سازد) |

## حالت گیمر

| مسیر | متد | پارامترها | کش | منبع |
|---|---|---|---|---|
| `/api/game/releases` | GET | — | ۶ ساعت | Steam `coming_soon` + `appdetails`، RAWG اختیاری |
| `/api/game/events` | GET | `today` | حافظه | فایل رسمی + `calendar_events` نوع `gaming` |
| `/api/game/free` | GET | — | ۱ ساعت | GamerPower + Epic |
| `/api/game/deals` | GET | — | ۳ ساعت | CheapShark |
| `/api/game/trailers` | GET | — | ۶ ساعت | Steam (HLS) |
| `/api/game/days` | GET | `today` | حافظه | ۱۲۰ روز پیش‌رو + سالگردهای تکرارشونده |

## مدیریت

| مسیر | متد | پارامترها | توضیح |
|---|---|---|---|
| `/api/admin/channels` | GET/POST/PATCH/DELETE | کلید مدیر در بدنه/هدر | CRUD کانال‌های تلگرام + روشن/خاموش؛ `maxDuration=60` |

## قرارداد خطا و fallback

```json
// نمونهٔ خطای ۵۰۲ /api/occasions/month
{
  "ok": false,
  "error": "دریافت مناسبت‌های ماه ممکن نشد — کش قبلی حفظ شده است. کمی بعد دوباره تلاش کنید."
}
```

```json
// نمونهٔ ۴۲۹ /api/news/refresh
{
  "ok": false,
  "error": "rate-limited",
  "message": "هر آی‌پی حداکثر یک‌بار در دقیقه می‌تواند به‌روزرسانی دستی بزند. چند لحظه بعد دوباره تلاش کنید."
}
```

## نکات امنیتی

- `/api/occasions/crawl` و `/api/admin/channels` با **`ADMIN_PASSWORD`** محافظت می‌شوند؛ بدون آن با ۵۰۳ پاسخ می‌دهند. کلید در `.env` و هرگز در کلاینت/مخزن.
- Rate limit رفرش دستی در حافظه و per-IP است؛ با restart ریست می‌شود (محدودیت شناخته‌شده — `known-issues.md`).
- `x-forwarded-for` اولین مقدار است؛ در پشت Caddy قابل اتکاست، در دسترسی مستقیم به :3000 قابل جعل (هشدار در `SEC-P7-001`).
