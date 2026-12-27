// تأیید اینکه Prisma Client با مسیر نسبی جدید به همان دیتابیس پر از داده وصل می‌شود
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const [articles, sources, events, cache, bookmarks] = await Promise.all([
    db.newsArticle.count(),
    db.newsSource.count(),
    db.calendarEvent.count(),
    db.onThisDayCache.count(),
    db.bookmark.count(),
  ]);
  console.log(JSON.stringify({ articles, sources, events, cache, bookmarks }));
}

main()
  .then(() => db.$disconnect())
  .catch((e) => {
    console.error("FAIL:", e.message);
    process.exit(1);
  });
