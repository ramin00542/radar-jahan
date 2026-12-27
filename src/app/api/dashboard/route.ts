import { getDashboard } from "@/lib/dashboard";
import { parseYmd, todayYmd } from "@/lib/calendars";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  // فیلتر زبان سراسری: lang=fa فقط مقالات فارسی را در کل داشبورد برمی‌گرداند
  const lang = req.nextUrl.searchParams.get("lang") ?? undefined;
  const safeLang = lang === "fa" || lang === "en" || lang === "all" ? lang : undefined;
  // بخش ۲ مشخصات: «امروز» از کلاینت می‌آید (ساعت دستگاه کاربر) — سرور فقط fallback است
  const dateParam = parseYmd(req.nextUrl.searchParams.get("date")) ?? todayYmd();
  const data = await getDashboard(safeLang === "all" ? undefined : safeLang, dateParam);
  return Response.json(data);
}
