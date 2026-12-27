import { parseYmd, todayYmd, ymdToString } from "@/lib/calendars";
import { db } from "@/lib/db";
import { ensureOccasionsSeeded } from "@/lib/day";

export const dynamic = "force-dynamic";

/**
 * GET /api/game/days — روزهای گیمی و سالگرد بازی‌ها (بخش ۱۱)
 * منبع: تقویم مناسبت‌های سایت (seed منبع‌دار: ویکی‌پدیا CC BY-SA / سایت رسمی) — همان موتور بخش ۱۰
 * خروجی: ۱۲۰ روز پیش‌رو + روزهای سالگرد تکرارشونده؛ همه با دسته/منبع/اعتبار
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const today = parseYmd(sp.get("today")) ?? todayYmd();
  const todayIso = ymdToString(today);
  const horizon = 120; // روز
  try {
    await ensureOccasionsSeeded();
    const y = today.y;
    const rows = await db.calendarEvent.findMany({
      where: { type: "gaming", OR: [{ year: null }, { year: y }, { year: y + 1 }] },
      orderBy: [{ year: "asc" }, { month: "asc" }, { day: "asc" }],
    });
    const isoOf = (r: { year: number | null; month: number; day: number }): { iso: string; recurring: boolean } => {
      if (r.year) return { iso: `${r.year}-${String(r.month).padStart(2, "0")}-${String(r.day).padStart(2, "0")}`, recurring: false };
      const thisYear = `${y}-${String(r.month).padStart(2, "0")}-${String(r.day).padStart(2, "0")}`;
      if (thisYear >= todayIso) return { iso: thisYear, recurring: true };
      return { iso: `${y + 1}-${String(r.month).padStart(2, "0")}-${String(r.day).padStart(2, "0")}`, recurring: true };
    };
    const horizonEnd = new Date(`${todayIso}T00:00:00Z`);
    horizonEnd.setUTCDate(horizonEnd.getUTCDate() + horizon);
    const horizonIso = horizonEnd.toISOString().slice(0, 10);
    const seen = new Set<string>();
    const items = rows
      .map((r) => {
        const { iso, recurring } = isoOf(r);
        return {
          id: `day-${r.id}${recurring ? "" : `-${r.year}`}`,
          iso,
          recurring,
          title: r.title,
          titleEn: r.titleEn,
          description: r.description,
          emoji: r.emoji,
          sourceRef: r.sourceRef ?? "ویکی‌پدیا (CC BY-SA)",
          sourceUrl: r.sourceUrl ?? "https://en.wikipedia.org/wiki/Category:Video_game_culture",
          reliability: r.reliability ?? "community",
        };
      })
      .filter((i) => i.iso >= todayIso && i.iso <= horizonIso && !seen.has(i.iso + i.title) && (seen.add(i.iso + i.title), true))
      .sort((a, b) => a.iso.localeCompare(b.iso));
    return Response.json({ ok: true, today: todayIso, horizon, items });
  } catch (err) {
    console.error("[api/game/days]", err instanceof Error ? err.message : err);
    return Response.json({ ok: false, error: "دریافت روزهای گیمی ممکن نشد — کمی بعد دوباره تلاش کنید." }, { status: 502 });
  }
}
