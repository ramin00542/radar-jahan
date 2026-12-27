#!/bin/sh
# ری‌استارت سرور production «رادار جهان» روی :3000
# (اگر سندباکس بین پیام‌ها بازیافت شود، پروسه‌ها می‌میرند — اجرای این اسکریپت سایت را برمی‌گرداند)
cd /home/z/my-project || exit 1

# اگر بیلد production موجود نیست، بساز
if [ ! -f .next/standalone/server.js ]; then
  echo "📦 no production build — building…"
  bun run build || { echo "❌ build failed"; exit 1; }
fi

# سرور قبلی (اگر هست) ببند
pkill -f "standalone/server.js" 2>/dev/null && sleep 2

nohup env NODE_ENV=production DATABASE_URL="file:$PWD/db/custom.db" PORT=3000 HOSTNAME=0.0.0.0 \
  bun .next/standalone/server.js > cache/server.log 2>&1 &
disown
sleep 6
code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 http://localhost:3000/)
echo "localhost:3000 -> HTTP $code"
[ "$code" = "200" ] && echo "✅ سایت بالا است" || { echo "❌ بالا نیامد — لاگ:"; tail -20 cache/server.log; }
