#!/bin/bash
# اجرای هوشمند سرور «رادار جهان» روی پورت 3000
# - اگر سرور از قبل پاسخ می‌دهد، کاری نمی‌کند (idempotent)
# - اگر بیلد production (.next/standalone/server.js) موجود باشد، آن را اجرا می‌کند (استارت <۱ ثانیه)
# - در غیر این صورت به dev server برمی‌گردد
# - خروجی را در .zscripts/app.log با روتیشن ساده می‌نویسد
# این اسکریپت توسط dev.sh (بوت پلتفرم) و keepalive.sh (نگهبان) صدا زده می‌شود.

set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
LOG_FILE="$SCRIPT_DIR/app.log"
PID_FILE="$SCRIPT_DIR/app.pid"
MAX_LOG_BYTES=$((5 * 1024 * 1024))

log() {
	echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" >>"$LOG_FILE" 2>&1
}

# اگر پورت 3000 همین حالا پاسخ می‌دهد، دست نزن
if curl -s --connect-timeout 2 --max-time 4 -o /dev/null http://localhost:3000/ 2>/dev/null; then
	log "server already responding on :3000 — nothing to do"
	exit 0
fi

# روتیشن سادهٔ لاگ (حداکثر ~5MB، دو نسل)
if [ -f "$LOG_FILE" ] && [ "$(stat -c%s "$LOG_FILE" 2>/dev/null || echo 0)" -ge "$MAX_LOG_BYTES" ]; then
	mv -f "$LOG_FILE" "$LOG_FILE.1" 2>/dev/null || true
fi

mkdir -p "$PROJECT_DIR/db"

export DATABASE_URL="file:$PROJECT_DIR/db/custom.db"
export NEXT_TELEMETRY_DISABLED=1

cd "$PROJECT_DIR"

if [ -f "$PROJECT_DIR/.next/standalone/server.js" ]; then
	log "starting PRODUCTION standalone server"
	echo "starting production server"
	# بیلد standalone با bun اجرا می‌شود؛ env صریح تا وابسته به .env نباشد
	nohup env NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 DATABASE_URL="$DATABASE_URL" \
		bun "$PROJECT_DIR/.next/standalone/server.js" >>"$LOG_FILE" 2>&1 &
	NEW_PID=$!
else
	log "standalone build missing — falling back to dev server (slow first load)"
	echo "starting dev server (no production build found)"
	nohup bun run dev >>"$LOG_FILE" 2>&1 &
	NEW_PID=$!
fi

disown "$NEW_PID" 2>/dev/null || true
echo "$NEW_PID" >"$PID_FILE"
log "server started pid=$NEW_PID"
exit 0
