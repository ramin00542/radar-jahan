import { NextRequest } from "next/server";
import { parseYmd, todayYmd } from "@/lib/calendars";
import { getFullDay } from "@/lib/day";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const g = parseYmd(req.nextUrl.searchParams.get("date")) ?? todayYmd();
  const data = await getFullDay(g);
  return Response.json(data);
}
