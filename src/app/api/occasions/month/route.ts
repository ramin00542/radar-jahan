import { parseYmd, todayYmd, ymdToString } from "@/lib/calendars";
import { getMonthOccasions } from "@/lib/occasions-month";

export const dynamic = "force-dynamic";

/**
 * GET /api/occasions/month?date=2026-10-12&calendar=persian&today=2026-10-12&category=gaming
 * بخش ۱۰ — «همهٔ مناسبت‌های این ماه» روزبه‌روز در ۴ تقویم.
 * category اختیاری: حالت گیمر category=gaming می‌فرستد (بخش ۱۱).
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  // «امروز» از ساعت دستگاه کاربر (بخش ۲ مشخصات) — سرور فقط fallback
  const today = parseYmd(sp.get("today")) ?? todayYmd();
  const date = parseYmd(sp.get("date")) ?? today;
  const calParam = sp.get("calendar");
  const calendar = calParam === "gregorian" || calParam === "shahanshahi" ? calParam : "persian";
  const category = sp.get("category") ?? undefined;
  // دستهٔ «تاریخی» فقط با hist=1 نشان داده می‌شود (پیش‌فرض: فقط مناسبت‌ها)
  const includeHistorical = sp.get("hist") === "1";
  try {
    const data = await getMonthOccasions(ymdToString(date), calendar, ymdToString(today), category, includeHistorical);
    return Response.json({ ok: true, ...data });
  } catch (err) {
    console.error("[api/occasions/month]", err instanceof Error ? err.message : err);
    return Response.json(
      { ok: false, error: "دریافت مناسبت‌های ماه ممکن نشد — کش قبلی حفظ شده است. کمی بعد دوباره تلاش کنید." },
      { status: 502 },
    );
  }
}
