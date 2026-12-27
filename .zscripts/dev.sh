#!/bin/bash
# اسکریپت بوت سرور «رادار جهان» (نقطهٔ ورود پلتفرم هنگام راه‌اندازی سندباکس)
#
# نسخهٔ مقاوم‌شده — چرا؟ نسخهٔ قبلی با set -e و trap کشتن سرور، هر بار که
# health-check در ۶۰ ثانیه پاس نمی‌شد، خودِ سرور را می‌کشت و سایت پیش‌نمایش
# با 502 از کار می‌افتاد. رفتار جدید:
#   1. اگر بیلد production موجود باشد، مستقیم standalone اجرا می‌شود (استارت <۱ ثانیه)
#   2. هیچ‌گاه سرور کشته نمی‌شود — حتی اگر health-check شکست بخورد
#   3. مهلت انتظار به ۱۸۰ ثانیه افزایش یافته
#   4. نگهبان (keepalive.sh) در پس‌زمینه اجرا می‌شود تا اگر سرور وسط نشست
#      مرد، خودش دوباره بالا بیاوردش
#   5. اگر سرور از قبل روشن باشد، دوباره اجرا نمی‌شود (idempotent)

set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

log_step_start() {
	local step_name="$1"
	echo "=========================================="
	echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting: $step_name"
	echo "=========================================="
	export STEP_START_TIME
	STEP_START_TIME=$(date +%s)
}

log_step_end() {
	local step_name="${1:-Unknown step}"
	local end_time
	end_time=$(date +%s)
	local duration=$((end_time - STEP_START_TIME))
	echo "=========================================="
	echo "[$(date '+%Y-%m-%d %H:%M:%S')] Completed: $step_name"
	echo "[LOG] Step: $step_name | Duration: ${duration}s"
	echo "=========================================="
	echo ""
}

wait_for_service() {
	local host="$1"
	local port="$2"
	local service_name="$3"
	local max_attempts="${4:-90}"
	local attempt=1

	echo "Waiting for $service_name to be ready on $host:$port..."
	while [ "$attempt" -le "$max_attempts" ]; do
		if curl -s --connect-timeout 2 --max-time 5 "http://$host:$port" >/dev/null 2>&1; then
			echo "$service_name is ready!"
			return 0
		fi
		sleep 2
		attempt=$((attempt + 1))
	done
	echo "WARNING: $service_name not confirmed ready after ~$((max_attempts * 2))s (leaving it running anyway)"
	return 1
}

cd "$PROJECT_DIR"

if ! command -v bun >/dev/null 2>&1; then
	echo "ERROR: bun is not installed or not in PATH"
	exit 1
fi

# اگر سرور همین حالا زنده است، فقط نگهبان را مطمئن شو و خارج شو
if curl -s --connect-timeout 2 --max-time 4 -o /dev/null http://localhost:3000/ 2>/dev/null; then
	echo "Server already running on :3000 — skipping startup"
else
	# ۱) نصب وابستگی‌ها — اگر شکست خورد ولی node_modules موجود است، ادامه بده
	log_step_start "bun install"
	if ! bun install; then
		if [ -d "$PROJECT_DIR/node_modules" ]; then
			echo "WARNING: bun install failed, but node_modules exists — continuing"
		else
			echo "ERROR: bun install failed and no node_modules — cannot start"
			exit 1
		fi
	fi
	log_step_end "bun install"

	# ۲) آماده‌سازی دیتابیس — شکستش مانع اجرای سرور نیست
	log_step_start "bun run db:push"
	if ! bun run db:push; then
		echo "WARNING: db:push failed (database may already exist) — continuing"
	fi
	log_step_end "bun run db:push"

	# ۳) اجرای سرور (production اگر بیلد موجود است، وگرنه dev)
	log_step_start "Starting server"
	bash "$SCRIPT_DIR/start-server.sh"
	log_step_end "Starting server"

	# ۴) انتظار برای آماده‌شدن (۱۸۰ ثانیه) — و در صورت شکست، سرور کشته نمی‌شود
	log_step_start "Waiting for server"
	wait_for_service "localhost" "3000" "Next.js server" 90 || true
	log_step_end "Waiting for server"
fi

# ۵) نگهبان: اگر سرور بعداً مرد، خودش احیایش می‌کند (تک‌نسخه‌ای)
if ! pgrep -f "keepalive.sh" >/dev/null 2>&1; then
	nohup bash "$SCRIPT_DIR/keepalive.sh" >/dev/null 2>&1 &
	disown $! 2>/dev/null || true
	echo "Keepalive watchdog started"
else
	echo "Keepalive watchdog already running"
fi

echo "radar-jahan server is running on :3000"
exit 0
