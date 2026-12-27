import { NextRequest } from "next/server";
import { crawlOccasionsForDate } from "@/lib/occasion-crawler";
import { parseYmd } from "@/lib/calendars";
import { checkAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * درخواست دستی کرال مناسبت‌ها (همان کاری که کرون روزانهٔ ۰۰:۳۰ تهران می‌کند).
 * فقط POST و فقط هدر x-admin-key؛ کلید در URL پذیرفته نمی‌شود.
 * نمونه: POST /api/occasions/crawl?date=2026-09-17
 */
export async function POST(req: NextRequest) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  const dateParam = req.nextUrl.searchParams.get("date");
  const date = dateParam && parseYmd(dateParam) ? dateParam : undefined;
  try {
    const summaries = await crawlOccasionsForDate(date ?? new Date().toISOString().slice(0, 10));
    return Response.json({ ok: true, date: date ?? "today", summaries }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[crawl] failed", err);
    return Response.json({ ok: false, error: "crawl-failed" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
