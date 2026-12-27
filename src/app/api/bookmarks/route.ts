import { db } from "@/lib/db";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await db.bookmark.findMany({
    include: { article: true },
    orderBy: { createdAt: "desc" },
  });
  return Response.json({ items });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { articleId?: unknown };
  // اعتبارسنجی سخت‌گیرانه نوع ورودی کاربر
  const articleId = Number(body.articleId);
  if (!Number.isInteger(articleId) || articleId <= 0) {
    return Response.json({ error: "articleId must be a positive integer" }, { status: 400 });
  }
  const exists = await db.newsArticle.findUnique({ where: { id: articleId }, select: { id: true } });
  if (!exists) return Response.json({ error: "article not found" }, { status: 404 });
  const existing = await db.bookmark.findFirst({ where: { articleId } });
  if (existing) {
    await db.bookmark.delete({ where: { id: existing.id } });
    return Response.json({ bookmarked: false });
  }
  await db.bookmark.create({ data: { articleId } });
  return Response.json({ bookmarked: true });
}
