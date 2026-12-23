# سیستم طراحی و استاندارد SVG

> نسخهٔ v21 — بازطراحی کامل لایهٔ ظاهری. توکن‌ها اکنون واقعی هستند (Tailwind v4 CSS-first `@theme`) و همهٔ ایموجی‌های رابط با آیکون‌های SVG یکدست جایگزین شده‌اند.

## توکن‌های طرح (`src/app/globals.css` — بلوک `@theme`)

هر توکن زیر خودش کلاس Tailwind می‌سازد: `bg-panel`، `border-line`، `text-ink2`، `rounded-card` و…

| توکن | مقدار | کاربرد |
|---|---|---|
| `--color-bg` | `#070b14` | پس‌زمینهٔ اصلی (سه radial-gradient اتمسفری روی آن) |
| `--color-panel` | `#0d1526` | سطح کارت‌ها (`.panel`) |
| `--color-panel2` | `#131d33` | ردیف‌ها و سطوح داخلی (`bg-panel2/70`) |
| `--color-line` | `#1d2946` | حاشیه‌ها و جداکننده‌ها |
| `--color-ink` | `#e8eef8` | متن اصلی |
| `--color-ink2` | `#a7b4ca` | متن ثانویه |
| `--color-ink3` | `#7d8ba6` | متن کم‌رنگ (کف مجاز — پایین‌تر ممنوع) |
| `--color-brand` | `#34d399` | برند/فوکوس/فعال (زمردی) |
| `--color-live` | `#38bdf8` | دادهٔ زنده، فیروزه‌ای |
| `--color-gold` | `#fbbf24` | شاهنشاهی/هشدار |
| `--color-gamer` | `#e879f9` | هویت حالت گیمر |
| `--color-danger` | `#f87171` | تعطیل رسمی/خطا |
| `--radius-card` | `1rem` | گوشهٔ کارت‌ها |
| `--radius-soft` | `0.75rem` | گوشهٔ عناصر کوچک |

`color-scheme: dark` روی `:root` — pickerهای ناتیو (از جمله `input[type=date]`) در تم تیره رندر می‌شوند.

### رنگ دسته‌ها (بدون تغییر)

۱۵ رنگ دستهٔ مناسبت در `src/lib/occasion-categories.ts` و ۱۳ رنگ/گرادیان دستهٔ خبر در `src/lib/feeds.ts` (فیلد `accent`) هویت رنگی هر بخش را می‌سازند و در چیپ‌ها، بج‌ها، حاشیهٔ کارت‌ها و خانه‌های تقویم می‌آیند.

## اجزای واحد (در `@layer components` — کلاس‌های utility می‌توانند بازنویسی‌شان کنند)

| کلاس | نقش |
|---|---|
| `.panel` / `.panel-hover` | کارت پایه + حالت هاور (لیفت ۲px + هالهٔ زمردی) |
| `.chip` / `.chip-on` | چیپ فیلتر/برچسب (pill) + حالت فعال |
| `.tab` / `.tab-on` | دکمه‌های تب |
| `.btn` + `.btn-primary` / `.btn-ghost` | دکمهٔ واحد — هر دو حالت hover دارند؛ `:disabled` هم استایل دارد |
| `.input` | ورودی متنی/جست‌وجو (placeholder و focus استایل‌دار) |
| `.skeleton` | اسکلت شیمردار (جایگزین `animate-pulse`) |
| `.empty-box` | حالت خالی با حاشیهٔ نقطه‌چین |
| `.error-box` | جعبهٔ خطا (قرمز ملایم) |
| `.modal-surface` / `.modal-close` | سطح مودال و دکمهٔ بستن یکدست |
| `.hscroll` | نوار اسکرول افقی با محو شدن لبه‌ها |
| `.tnum` | ارقام با عرض یکنواخت (جایگزین `font-mono` برای ارقام فارسی) |
| `.fade-up` | انیمیشن ورود بخش‌ها |

اجزای مرتبط React: `src/components/Bits.tsx` — `Empty`، `ErrorBox`، `Skeleton`، `SectionTitle` (عنوان یکنواخت بخش‌ها با آیکون).

## تایپوگرافی

- **وزیرمتن** (`public/fonts/Vazirmatn-var.woff2`، self-hosted، `font-display: swap`) + **preload** در `layout.tsx` (بدون FOUT).
- مقیاس: عنوان صفحه ۳xl/4xl، عنوان بخش `.section-title` (۰٫۹۴rem/800)، بدنه `text-sm`، بج‌ها `text-[11px]` — **زیر ۱۱px برای متن معنادار ممنوع** (قبلاً `text-[9px]` در ده‌ها نقطه بود).
- ارقام همیشه فارسی (`faNum`) و در شمارنده‌ها با `.tnum`؛ **هرگز `font-mono` روی ارقام فارسی** (فونت مونو ارقام فارسی ندارد و به فونت سیستم fallback می‌شود).
- متن لاتین داخل RTL با `dir="ltr"` و کلاس `ltr` isolated می‌شود.

## RTL و چیدمان

- کل صفحه `dir="rtl"` و `lang="fa"`؛ خواص منطقی (`ms-/me-/ps-/pe-/border-s-`) به‌جای فیزیکی.
- هدر چسبان با شیشهٔ مات (`backdrop-blur-xl`)؛ ارتفاع مرجع در `--header-h`.
- ناوبری دسکتاپ: گروه pill در مرکز هدر؛ موبایل: ناوبری پایین با آیکون‌ها + safe-area؛ تقویم در bottom sheet (`vaul`)؛ پنل روز تمام‌عرض.

## استاندارد SVG (قاعدهٔ پروژه — اکنون کامل اجرا شده)

هر آیکون UI باید **SVG برداری** باشد، نه ایموجی:

1. `viewBox="0 0 24 24"` و `stroke="currentColor"` با `strokeWidth={1.7}` (دسته‌ها ۱٫۶–۱٫۸) و سرهای گرد.
2. `aria-hidden="true"` و `focusable="false"` — برچسب فارسی کنار آیکون است؛ اگر آیکون تنها است، `aria-label` بدهید.
3. رنگ از `currentColor` تا با رنگ دسته/حالت هماهنگ شود.
4. شکل‌ها با primitiveهای ساده (دایره، مستطیل، خط، path) — رندر یکسان در همهٔ سیستم‌عامل‌ها (ایموجی پرچم روی ویندوز به حرف تبدیل می‌شد).
5. تصویر واقعی (پوستر/عکس خبر) با `SmartImage` — placeholder آن هم آیکون SVG می‌گیرد (`icon` prop).
6. انیمیشن با کلاس CSS و غیرفعال در `prefers-reduced-motion`.

### اجزای موجود

| دارایی | مسیر | توضیح |
|---|---|---|
| مجموعهٔ آیکون UI | `src/components/Icon.tsx` | ~۵۰ آیکون (`<Icon name="calendar" />`) + نگاشت‌های `CATEGORY_ICON`، `OCC_TYPE_ICON`، `calendarIcon(id)` |
| آیکون دسته‌های مناسبت | `src/components/CategoryIcon.tsx` | ۱۵ آیکون تخصصی (حالت قبلی، همچنان معتبر) |
| لوگو | `public/logo.svg` + `src/components/Logo.tsx` | کره + حلقهٔ رادار + پرتو چرخان (`logo-sweep`) |
| فاوآیکون/PWA | `public/favicon.ico`, `icon-192/512.png`, `apple-touch-icon.png`, `site.webmanifest` | خروجی رستر از همان لوگو |

### افزودن آیکون جدید

```tsx
// در src/components/Icon.tsx به ICONS اضافه کنید
myIcon: (
  <>
    <circle cx="12" cy="12" r="8" />
    <path d="M8 12h8" />
  </>
),
// استفاده:
<Icon name="myIcon" className="h-4 w-4" />
```

اگر نام در `IconName` نباشد، تایپ‌چک جلوی build را می‌گیرد.

## دسترسی‌پذیری

- حلقهٔ فوکوس: `:focus-visible` با `--color-brand`.
- `prefers-reduced-motion`: توقف همهٔ انیمیشن‌ها (radar، live-dot، fade-up، shimmer، hover-lift).
- کنترل تقویت شد: متن‌های `slate-600` حذف شد (کف `ink3`)، سایز زیر ۱۱px حذف شد، `aria-label` به سلول‌های تقویم و ورودی تاریخ اضافه شد، تیکر `role="region"` گرفت.
- مودال‌ها: Escape + بستر کلیک‌پذیر + دکمهٔ بستن با aria-label.

## قواعد ظاهری که نباید شکست

- کارت = `.panel`؛ هاور = `.panel-hover`. رنگ خطی کهنه (slate-800) و شعاع‌های پراکنده ممنوع.
- چیپ = `.chip`/`.chip-on`؛ تب = `.tab`/`.tab-on`؛ دکمه = `.btn`؛ ورودی = `.input`. الگوهای دست‌ساز موازی ممنوع (قبلاً ۵ استایل دکمه و ۴ سیستم چیپ موازی وجود داشت).
- حالت‌های خالی/خطا/لودینگ فقط از `Bits` (`Empty`/`ErrorBox`/`Skeleton`) می‌آیند.
- «همه» چیپ خنثی است (`chip-on`)، نه سفید — قبلاً روی تم تیره بیگانه بود.
- جدول ادمین در موبایل باید اسکرول افقی بگیرد (`overflow-x-auto`)، نه بریده شود.
- ایموجی به‌عنوان آیکون ممنوع؛ استثناها: گلیف‌های محتوایی (برج‌های زودیاک ♈، حیوان سال چینی) و متن داخل `<option>`.
