import { NextRequest } from "next/server";
import { crawlOccasionsForDate } from "@/lib/occasion-crawler";
import { parseYmd } from "@/lib/calendars";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * درخواست دستی کرال مناسبت‌ها (همان کاری که کرون روزانهٔ ۰۰:۳۰ تهران می‌کند).
 * احراز: هدر x-admin-key (یا پارامتر key) برابر ADMIN_PASSWORD.
 * نمونه: POST /api/occasions/crawl?date=2026-09-17
 */
async function handle(req: NextRequest) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < 6) {
    return Response.json(
      { error: "admin-key-not-configured", message: "کلید مدیر تنظیم نشده است — ADMIN_PASSWORD را در .env قرار دهید." },
      { status: 503 },
    );
  }
  const provided = req.headers.get("x-admin-key") ?? req.nextUrl.searchParams.get("key") ?? "";
  if (provided !== expected) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const dateParam = req.nextUrl.searchParams.get("date");
  const date = dateParam && parseYmd(dateParam) ? dateParam : undefined;
  try {
    const summaries = await crawlOccasionsForDate(date ?? new Date().toISOString().slice(0, 10));
    return Response.json({ ok: true, date: date ?? "today", summaries });
  } catch (err) {
    return Response.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
