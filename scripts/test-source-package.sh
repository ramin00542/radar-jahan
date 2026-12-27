#!/usr/bin/env bash
# تست اتاق‌تمیز بسته سورس: unzip → node_modules هاردلینک → build → سرور :3100 → curl
set -uo pipefail
ROOT=/home/z/my-project
TEST=$ROOT/scripts/pkg-test
ZIP=$ROOT/download/radar-jahan-source.zip
FAIL=0

cleanup() {
  [ -n "${SRV:-}" ] && kill $SRV 2>/dev/null
  sleep 1
  rm -rf "$TEST"
}
trap cleanup EXIT

echo "== 1) extract =="
rm -rf "$TEST"; mkdir -p "$TEST"
cd "$TEST" && unzip -q "$ZIP"
cd "$TEST/radar-jahan"

echo "== 2) npm resolution check (metadata only) =="
npm install --dry-run --no-audit --no-fund >/dev/null 2>&1 && echo "npm resolve: OK" || { echo "npm resolve: FAIL"; FAIL=1; }

echo "== 3) hardlink node_modules =="
cp -al "$ROOT/node_modules" ./node_modules

echo "== 4) build =="
if npm run build > "$TEST/build.log" 2>&1; then
  tail -4 "$TEST/build.log"
else
  echo "BUILD FAILED:"; tail -30 "$TEST/build.log"; exit 1
fi

if [ ! -f .next/standalone/server.js ]; then
  echo "server.js MISSING at .next/standalone/"; ls .next/standalone/; exit 1
fi
echo "server.js: present"

echo "== 5) start on :3100 =="
PORT=3100 HOSTNAME=127.0.0.1 NODE_ENV=production DATABASE_URL=file:"$TEST"/radar-jahan/prisma/dev.db \
  node .next/standalone/server.js > "$TEST/server.log" 2>&1 &
SRV=$!
code=000
for i in $(seq 1 45); do
  code=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3100/ || true)
  [ "$code" = "200" ] && break
  sleep 1
done
echo "home: $code"
[ "$code" != "200" ] && { echo "SERVER LOG:"; tail -25 "$TEST/server.log"; exit 1; }

echo "== 6) API checks =="
curl -s -o /dev/null -w "dashboard: %{http_code}\n" http://127.0.0.1:3100/api/dashboard || FAIL=1
conv=$(curl -s "http://127.0.0.1:3100/api/calendar/convert?from=persian&y=1405&m=6&d=15"); echo "convert: $conv" | head -c 260; echo
curl -s -o /dev/null -w "sources: %{http_code}\n" http://127.0.0.1:3100/api/sources || FAIL=1
news=$(curl -s "http://127.0.0.1:3100/api/news?limit=2" | head -c 100); echo "news: $news"
echo "$conv" | rg -q "iso" || { echo "convert: no iso field!"; FAIL=1; }
[ -n "$news" ] || { echo "news: empty!"; FAIL=1; }

echo "== 7) results =="
[ $FAIL = 0 ] && echo "== TEST PASSED ==" || { echo "== TEST FAILED =="; exit 1; }
