# رادار جهان — تصویر production
# بیلد با Bun (lockfile پروژه) و اجرا با Node روی خروجی standalone نکست.
FROM oven/bun:1.3.4 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bunx prisma generate && bun run build

FROM node:22-slim AS run
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_URL=file:/app/data/radar.db
# خروجی standalone + فایل‌های استاتیک و public (اسکریپت build کپی‌شان کرده است)
COPY --from=build /app/.next/standalone ./
# اسکیما و مایگریشن‌ها برای ساخت/به‌روزرسانی دیتابیس در اولین اجرا
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/node_modules/prisma ./node_modules/prisma
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
RUN mkdir -p /app/data && chown -R node:node /app
USER node
VOLUME ["/app/data"]
EXPOSE 3000
# اول مایگریشن‌ها روی دیتابیس (در volume ماندگار) اعمال می‌شود، بعد سرور بالا می‌آید.
# ADMIN_PASSWORD را از محیط بدهید؛ بدون آن پنل مدیر با 503 پاسخ می‌دهد.
CMD ["sh", "-c", "node ./node_modules/prisma/build/index.js migrate deploy --schema prisma/schema.prisma && node server.js"]
