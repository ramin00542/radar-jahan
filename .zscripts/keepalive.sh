#!/bin/bash
# نگهبان سرور «رادار جهان» — هر 30 ثانیه سلامت پورت 3000 را چک می‌کند
# و اگر سرور مرده باشد، با start-server.sh دوباره بالا می‌آوردش.
# خودش هم تک‌نسخه‌ای است: با pidfile جلوی اجرای موازی گرفته می‌شود.

set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
KEEPALIVE_PID_FILE="$SCRIPT_DIR/keepalive.pid"
CHECK_INTERVAL=30
LOG_FILE="$SCRIPT_DIR/app.log"

# جلوی اجرای موازی
if [ -f "$KEEPALIVE_PID_FILE" ]; then
	OLD_PID="$(cat "$KEEPALIVE_PID_FILE" 2>/dev/null || true)"
	if [ -n "$OLD_PID" ] && kill -0 "$OLD_PID" 2>/dev/null; then
		exit 0
	fi
fi
echo $$ >"$KEEPALIVE_PID_FILE"

while true; do
	if ! curl -s --connect-timeout 2 --max-time 4 -o /dev/null http://localhost:3000/ 2>/dev/null; then
		echo "[$(date '+%Y-%m-%d %H:%M:%S')] [keepalive] port 3000 down — reviving server" >>"$LOG_FILE" 2>&1
		bash "$SCRIPT_DIR/start-server.sh" >>"$LOG_FILE" 2>&1 || true
	fi
	sleep "$CHECK_INTERVAL"
done
