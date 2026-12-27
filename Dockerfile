# رادار جهان — تصویر production
# بیلد با Bun (lockfile پروژه) و اجرا با Node روی خروجی standalone نکست.
FROM oven/bun:1.3.4 AS build
WORKDIR /app
# DATABASE_URL ساختگی فقط برای prisma generate و بیلد؛ دیتابیس واقعی در volume است.
ENV DATABASE_URL=file:/tmp/build.db
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bunx prisma generate && bun run build

FROM node:22-slim AS run
WORKDIR /app
# OpenSSL برای موتورهای Prisma در ایمیج slim لازم است.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    TZ=Asia/Tehran \
    DATABASE_URL=file:/app/data/radar.db
COPY --from=build --chown=node:node /app/.next/standalone ./
# کل node_modules برای Prisma CLI و وابستگی‌هایش (migrate deploy) و کلاینت تولیدشده
COPY --from=build --chown=node:node /app/node_modules ./node_modules
# فقط اسکیما و مایگریشن‌ها — نه دیتابیس توسعه
COPY --from=build --chown=node:node /app/prisma/schema.prisma ./prisma/schema.prisma
COPY --from=build --chown=node:node /app/prisma/migrations ./prisma/migrations
RUN mkdir -p /app/data && chown node:node /app/data
USER node
VOLUME ["/app/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "-c", "node ./node_modules/prisma/build/index.js migrate deploy --schema prisma/schema.prisma && exec node server.js"]
