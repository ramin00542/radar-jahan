import { NextRequest } from "next/server";
import { fromCalendar, getDayInfo, parseYmd, todayYmd } from "@/lib/calendars";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const from = sp.get("from");
  if (from && from !== "gregorian") {
    const y = Number(sp.get("y"));
    const m = Number(sp.get("m"));
    const d = Number(sp.get("d"));
    if (!y || !m || !d) return Response.json({ error: "y, m, d required" }, { status: 400 });
    const g = fromCalendar(from, y, m, d);
    if (!g) return Response.json({ error: "تاریخ نامعتبر یا خارج از محدوده" }, { status: 400 });
    return Response.json(getDayInfo(g));
  }
  const g = parseYmd(sp.get("date")) ?? todayYmd();
  return Response.json(getDayInfo(g));
}
