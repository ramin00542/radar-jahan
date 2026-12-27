#!/bin/sh
# سرور تولیدی «رادار جهان» — چون next.config.ts حالت output:standalone دارد،
# روش رسمی اجرا node .next/standalone/server.js است (نه next start).
# این اسکریپت ناظر است: اگر سرور به هر دلیلی بمیرد، ۲ ثانیه بعد دوباره بالا می‌آورد.
cd /home/z/my-project
export PORT=3000
export HOSTNAME=0.0.0.0
export NODE_ENV=production
while true; do
  echo "[serve.sh] starting standalone server on :3000 ..." >> dev.log
  node .next/standalone/server.js >> dev.log 2>&1
  code=$?
  echo "[serve.sh] server exited code=$code — restarting in 2s" >> dev.log
  sleep 2
done
