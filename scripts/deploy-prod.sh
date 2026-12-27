#!/bin/sh
# گام ۱ نقشهٔ راه — استقرار production روی :3000 (رفع PLAT-B09-001/002)
# ۱) پرکردن next-service-dist از بیلد standalone
# ۲) خاموش‌کردن هر سرور قبلی (dev یا prod)
# ۳) اجرای server.js با متغیرهای .env (DATABASE_URL، ADMIN_PASSWORD)
# ۴) بررسی سلامت HTTP
set -e
PROJECT=/home/z/my-project
LOG=$PROJECT/server.log
DIST=$PROJECT/next-service-dist

# بیلد standalone باید موجود باشد
[ -f "$PROJECT/.next/standalone/server.js" ] || { echo "FAIL: ابتدا bun run build"; exit 1; }

# خاموش‌کردن سرورهای قبلی (قبل از کپی و اجرا)
pkill -f 'bun run dev' 2>/dev/null || true
pkill -f 'next dev' 2>/dev/null || true
pkill -f 'next-server' 2>/dev/null || true
pkill -f 'next-service-dist/server.js' 2>/dev/null || true
sleep 2

# پرکردن next-service-dist (مطابق docs/deployment.md)
mkdir -p "$DIST"
cp -r "$PROJECT/.next/standalone/." "$DIST/"
cp -r "$PROJECT/.next/static" "$DIST/.next/"
cp -r "$PROJECT/public" "$DIST/"

# اجرای production با خروجی کلیدهای .env (بدون source؛ مقاوم به کاراکتر خاص)
cd "$DIST"
for key in DATABASE_URL ADMIN_PASSWORD DB_DEBUG; do
  val=$(grep "^$key=" "$PROJECT/.env" | head -1 | cut -d= -f2-)
  [ -n "$val" ] && export "$key=$val"
done
export PORT=3000 HOSTNAME=0.0.0.0 NODE_ENV=production
setsid nohup node server.js >> "$LOG" 2>&1 < /dev/null &
echo "prod pid $!"
sleep 5

# بررسی سلامت
echo "=== health ==="
curl -s --max-time 20 http://localhost:3000/api/health || true
echo
curl -s -o /dev/null -w "home: HTTP %{http_code} in %{time_total}s\n" --max-time 30 http://localhost:3000/
echo "=== admin key loaded? (401 = بله، 503 = خیر) ==="
curl -s -o /dev/null -w "admin: HTTP %{http_code}\n" --max-time 20 http://localhost:3000/api/admin/channels
