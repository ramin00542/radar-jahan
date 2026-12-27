# استقرار

## راه پیشنهادی: Docker روی سرور شخصی (VPS)

این برنامه سرور Node و دیتابیس SQLite فایلی دارد و زمان‌بند داخلی‌اش باید همیشه روشن باشد؛
پس روی هاست استاتیک (Cloudflare Pages، GitHub Pages) یا سرورلس (Vercel) درست کار نمی‌کند.
جای درستش یک VPS ارزان (۱ تا ۲ گیگ رم کافی است) یا PaaS با دیسک ماندگار است.

```bash
git clone https://github.com/ramin00542/radar-jahan.git
cd radar-jahan
cp .env.example .env   # ADMIN_PASSWORD را در .env بگذارید
docker compose up -d --build
```

- سایت روی `http://<IP-سرور>:3000` بالا می‌آید.
- دیتابیس در volume به نام `radar-data` می‌ماند و با آپدیت کانتینر پاک نمی‌شود.
- آپدیت نسخهٔ تازه: `git pull && docker compose up -d --build`
- برای دامنه و HTTPS جلوی آن Caddy بگذارید:

```caddy
radar.example.com {
    reverse_proxy localhost:3000
}
```

Caddy خودش گواهی TLS می‌گیرد و تمدید می‌کند؛ DNS دامنه را به IP سرور وصل کنید.


## پیش‌نیازها

- Node.js ≥ 20.9 یا Bun
- SQLite (فایل، بدون سرویس جدا)
- فونت و assetها در `public/` (بدون CDN)

## متغیرهای محیطی

| متغیر | اجباری | پیش‌فرض/توضیح |
|---|---|---|
| `DATABASE_URL` | **بله** | `file:./prisma/dev.db` (نسبی نسبت به `prisma/`) یا مسیر مطلق |
| `ADMIN_PASSWORD` | **برای پنل مدیر اجباری** | کلید پنل مدیر و کراول دستی؛ بدون آن دو endpoint با ۵۰۳ پاسخ می‌دهند. مقدار پیش‌فرض در کد وجود ندارد |
| `ENABLE_TRANSLATION` | خیر | `1` برای فعال‌کردن ترجمهٔ ماشینی (نیاز به اعتبار SDK) |
| `CALENDARIFIC_API_KEY` | خیر | تعطیلات کشورها از Calendarific |
| `RAWG_API_KEY` | خیر | ریلیز کنسول/موبایل در حالت گیمر |

نمونهٔ `.env.example`:

```env
DATABASE_URL=file:./prisma/dev.db
# ADMIN_PASSWORD=یک-کلید-بلند-و-تصادفی
# ENABLE_TRANSLATION=1
# CALENDARIFIC_API_KEY=
# RAWG_API_KEY=
```

## توسعه

```bash
bun install
bun run db:push
bun run dev          # next dev -p 3000
```

> در این محیط، سرور روی `:3000` در حالت **dev** اجرا می‌شود (پس‌زمینه: `PLAT-B09-001/002`).

## ساخت نسخهٔ تولیدی

```bash
bun run build
# package.json: next build && cp -r .next/static .next/standalone/.next/ && cp -r public .next/standalone/
bun run start
# NODE_ENV=production DATABASE_URL=file:$PWD/prisma/dev.db bun .next/standalone/server.js
```

- `next.config.ts`: `output: "standalone"` + `outputFileTracingRoot: process.cwd()` (پین ریشه تا بیلد مستقل از محل اجرا باشد) + `reactStrictMode: true`.
- خروجی: `.next/standalone/server.js` + `.next/standalone/.next/static` + `public/`.

### قرارداد پلتفرم (مهم)

اسکریپت `.zscripts/start.sh` فقط در صورت وجود **`next-service-dist/server.js`** سرور production را بالا می‌آورد؛ در غیر این صورت به `bun run dev` می‌افتد. این آرتیفکت فعلاً **ساخته نشده** (وضعیت `PLAT-B09-002`):

```bash
# فیکس پیشنهادی (پس از build موفق):
mkdir -p next-service-dist
cp -r .next/standalone/. next-service-dist/
cp -r .next/static next-service-dist/.next/
cp -r public next-service-dist/
# سپس شرط post-commit hook را به همین مسیر هم‌راستا کن
```

**نگهبان خودترمیم:** `.git/hooks/post-commit` اگر پورت `:3000` آزاد باشد و `.next/standalone/server.js` موجود باشد، سرور production را در پس‌زمینه بالا می‌آورد (لاگ در `server.log`).

## پروکسی (Caddy)

`Caddyfile` مخزن روی `:81` به `localhost:3000` پراکسی می‌کند، سقف حجم درخواست دارد و
`X-Forwarded-For`/`X-Real-IP` را از IP واقعی بازنویسی می‌کند. برای production عمومی
دامنه را در Caddy بگذارید تا TLS خودکار فعال شود (`radar.example.com { reverse_proxy localhost:3000 }`).

## داده و پشتیبان‌گیری

| فایل | نقش | در مخزن؟ |
|---|---|---|
| `prisma/dev.db` | دیتابیس توسعه/بستهٔ سورس (۳۰ مگابایت) | خیر |
| `db/custom.db` | دیتابیس runtime این محیط (۵۳ مگابایت) | خیر |
| `src/data/*.json` | دادهٔ منبع‌دار مناسبت/تعطیلات/گیم | بله |

```bash
cp db/custom.db "backup-$(date +%F).db"   # پشتیبان ساده
```

## GitHub

### چه چیزی منتشر می‌شود

- `src/`, `prisma/` (schema + migrations، بدون `.db`), `public/` (SVG/webmanifest، بدون PNG/ICO/woff2), `docs/`, `audit/` (متون), `scripts/` (بدون اسکرین‌شات، DB و نسخهٔ `pkg/`), `tests/`, `examples/`, `mini-services/`, `.zscripts/`, فایل‌های پیکربندی، `.env.example`, `README.md`.

### چه چیزی منتشر نمی‌شود

| مسیر | دلیل |
|---|---|
| `node_modules/`, `.next/` | تولیدی؛ با `bun install` ساخته می‌شوند |
| `db/`, `prisma/*.db` | دادهٔ runtime و حجم بالا |
| `download/` | بستهٔ zip و assetهای تولیدی |
| `scripts/*.png`, `scripts/pkg/`, `scripts/pkg-test/` | اسکرین‌شات و کپی تکراری |
| `tool-results/`, `worklog.md`, `dev.log`, `server.log` | لاگ/شواهد محلی |
| `.env` | **رازها هرگز در مخزن** |
| `upload/` | ورودی کاربر |

### افزودن مخزن (اگر از صفر)

```bash
git remote add origin git@github.com:<user>/<repo>.git
git push -u origin main
```

> توجه: فایل‌های حجیم/داده‌ای که در working tree موجودند نباید commit شوند. پیش از push عمومی، `.gitignore` را بررسی و کلید ادمین را چرخانید.

## تست «اتاق تمیز»

`scripts/test-source-package.sh` بستهٔ `download/radar-jahan-source.zip` را unzip می‌کند، وابستگی‌ها را هاردلینک می‌زند، build می‌گیرد و روی `:3100` سرو می‌کند. برای اطمینان از سالم‌بودن بسته قبل از انتشار اجرا شود.

## چک‌لیست انتشار

- [ ] `bun run build` بدون خطا
- [ ] `next-service-dist/server.js` موجود و `start.sh` آن را می‌شناسد
- [ ] `ADMIN_PASSWORD` در `.env` و fallback چرخانده شده
- [ ] `dev.log`/`server.log` در `.gitignore`
- [ ] تست واحد ۷۹/۷۹ سبز
- [ ] smoke test روی `:3000` (خانه، تقویم، مناسبت‌ها، گیم)

## تست بیلد Docker در CI (متن آماده)

بیلد Docker فعلاً در CI آزموده نمی‌شود. این job را به `.github/workflows/ci.yml` اضافه کنید تا هر PR ایمیج را بسازد، با volume خالی بالا بیاورد و سلامت را بررسی کند:

```yaml
  docker:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build image
        run: docker build -t radar-jahan:test .
      - name: Smoke test
        run: |
          docker run -d --name radar -p 127.0.0.1:3000:3000 -e ADMIN_PASSWORD=ci-test-password-123 radar-jahan:test
          for i in $(seq 1 30); do curl -fsS http://127.0.0.1:3000/api/health && break || sleep 2; done
          curl -fsS http://127.0.0.1:3000/ > /dev/null
          docker logs radar
```
