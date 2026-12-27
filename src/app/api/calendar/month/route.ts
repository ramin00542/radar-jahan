import { buildMonthGrid, parseYmd, todayYmd, ymdToString } from "@/lib/calendars";
import { getOccasionsForRange } from "@/lib/day";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  // بخش ۲: کلاینت «امروزِ» دستگاه کاربر را می‌فرستد (today=YYYY-MM-DD)؛ سرور فقط fallback
  const today = parseYmd(sp.get("today")) ?? todayYmd();
  const anchor = parseYmd(sp.get("date")) ?? today;
  const calendar = sp.get("calendar") ?? "persian";
  const grid = buildMonthGrid(anchor, calendar, ymdToString(today));
  const occasions = await getOccasionsForRange(grid.cells.map((c) => c.gregorian));
  return Response.json({ grid, occasions, today: ymdToString(today) });
}
