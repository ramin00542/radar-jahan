#!/usr/bin/env bash
# ساخت بسته سورس‌کد «رادار جهان» برای اجرای لوکال
# خروجی: /home/z/my-project/download/radar-jahan-source.zip
set -euo pipefail

ROOT=/home/z/my-project
STAGE=$ROOT/scripts/pkg
APP=$STAGE/radar-jahan
OUT=$ROOT/download/radar-jahan-source.zip

echo "== 1) staging =="
rm -rf "$STAGE"
mkdir -p "$APP"

# سورس‌ها و دارایی‌ها
cp -r "$ROOT/src"       "$APP/src"
cp -r "$ROOT/prisma"    "$APP/prisma"     # schema + migrations (بدون dev.db)
cp -r "$ROOT/public"    "$APP/public"
cp -r "$ROOT/docs"      "$APP/docs"       # مستندات کامل
cp "$ROOT/README.md"    "$APP/README.md"
cp "$ROOT/.env.example" "$APP/.env.example"
cp "$ROOT/package.json" "$APP/"
cp "$ROOT/next.config.ts" "$APP/"
cp "$ROOT/tailwind.config.ts" "$APP/"
cp "$ROOT/postcss.config.mjs" "$APP/"
cp "$ROOT/tsconfig.json" "$APP/"
cp "$ROOT/eslint.config.mjs" "$APP/"
cp "$ROOT/components.json" "$APP/"
cp "$ROOT/bun.lock"     "$APP/"
cp "$ROOT/.gitignore"   "$APP/"
rm -f "$APP/prisma/dev.db" "$APP/prisma/dev.db-journal"

echo "== 2) patch package.json =="
node -e '
const fs = require("fs");
const p = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
p.name = "radar-jahan";
p.version = "1.0.0";
p.description = "رادار جهان — رادار خبر زنده جهانی + تقویم چندتمدنی (Next.js + Prisma + SQLite)";
p.engines = { node: ">=20.9.0" };
p.scripts.dev = "next dev -p 3000";
p.scripts.start = "NODE_ENV=production DATABASE_URL=file:$PWD/prisma/dev.db node .next/standalone/server.js";
fs.writeFileSync(process.argv[1], JSON.stringify(p, null, 2) + "\n");
' "$APP/package.json"

echo "== 3) .env + .env.example =="
cat > "$APP/.env" <<'EOF'
# مسیر دیتابیس SQLite — نسبی نسبت به پوشه prisma/ حل می‌شود
DATABASE_URL=file:./dev.db

# کلید ورود به بخش مدیر — قبل از اجرا با یک مقدار تصادفی جایگزین کنید
ADMIN_PASSWORD=CHANGE_ME_BEFORE_RUN

# ترجمه ماشینی اخبار خارجی — پیش‌فرض خاموش (نیازمند سرویس ترجمه پولی)
ENABLE_TRANSLATION=0
EOF
cp "$APP/.env" "$APP/.env.example"

echo "== 3b) README =="
cp "$ROOT/scripts/pkg-readme.md" "$APP/README.md"

echo "== 4) zip =="
rm -f "$OUT"
cd "$STAGE"
zip -qr "$OUT" radar-jahan -x "*.log" "*node_modules*"
cd "$ROOT"

echo "== DONE =="
du -h "$OUT"
unzip -l "$OUT" | tail -3
