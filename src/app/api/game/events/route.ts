import { parseYmd, todayYmd, ymdToString } from "@/lib/calendars";
import { db } from "@/lib/db";
import { ensureOccasionsSeeded } from "@/lib/day";
import eventsRaw from "@/data/gaming-events.json";

export const dynamic = "force-dynamic";

/**
 * GET /api/game/events — نمایشگاه‌ها و رویدادهای گیم (بخش ۱۱)
 * دو منبع: ۱) src/data/gaming-events.json — تاریخ از «سایت رسمی» هر رویداد (اسکرپ هفتگی)
 *          ۲) DB: ردیف‌های گیم seed (سالگرد/ریلیز/نمایشگاه با منبع) برای ماه‌های پیش‌رو
 * قانون: رویداد بدون تاریخ اعلام‌شده → dateText=null و UI «تاریخ اعلام‌نشده» + لینک رسمی
 */
interface StoredEvent {
  id: string;
  titleFa: string;
  titleEn: string;
  officialUrl: string;
  wikipediaUrl: string | null;
  dateText: string | null;
  isoStart: string | null;
  dateSourceLabel: string;
  reliability: string;
  noteFa?: string;
}
const STORED = eventsRaw as { meta: { extractedAt: string; source: string }; events: StoredEvent[] };

interface GameEventDTO {
  id: string;
  titleFa: string;
  titleEn: string;
  dateText: string | null;
  iso: string | null;
  officialUrl: string;
  wikipediaUrl?: string | null;
  sourceRef: string;
  sourceUrl: string;
  reliability: string;
  noteFa?: string;
  /** «گذشته» = آخرین دورهٔ برگزارشده (سایت رسمی هنوز دورهٔ بعد را اعلام نکرده) */
  past?: boolean;
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const today = parseYmd(sp.get("today")) ?? todayYmd();
  const todayIso = ymdToString(today);
  const y = today.y;
  try {
    await ensureOccasionsSeeded();
    const dbRows = await db.calendarEvent.findMany({
      where: { type: "gaming", OR: [{ year: null }, { year: y }, { year: y + 1 }] },
      orderBy: [{ year: "asc" }, { month: "asc" }, { day: "asc" }],
    });
    const dbEvents: GameEventDTO[] = dbRows
      .map((r) => {
        const iso = r.year ? `${r.year}-${String(r.month).padStart(2, "0")}-${String(r.day).padStart(2, "0")}` : `${y}-${String(r.month).padStart(2, "0")}-${String(r.day).padStart(2, "0")}`;
        const nextIso = r.year ? null : `${y + 1}-${String(r.month).padStart(2, "0")}-${String(r.day).padStart(2, "0")}`;
        const upcomingIso = iso >= todayIso ? iso : nextIso;
        return {
          id: `db-${r.id}`,
          titleFa: r.title,
          titleEn: r.titleEn ?? r.title,
          dateText: upcomingIso ? "از تقویم مناسبت‌ها (بخش تقویم گیمر)" : null,
          iso: upcomingIso,
          officialUrl: r.sourceUrl || "https://en.wikipedia.org/wiki/Category:Video_game_culture",
          wikipediaUrl: r.sourceUrl?.includes("wikipedia") ? r.sourceUrl : null,
          sourceRef: r.sourceRef ?? "ویکی‌پدیا (CC BY-SA)",
          sourceUrl: r.sourceUrl || "https://en.wikipedia.org/wiki/Category:Video_game_culture",
          reliability: r.reliability ?? "community",
        };
      })
      .filter((e) => e.iso);

    const official: GameEventDTO[] = STORED.events.map((e) => ({
      id: `ev-${e.id}`,
      titleFa: e.titleFa,
      titleEn: e.titleEn,
      dateText: e.dateText,
      iso: e.isoStart,
      officialUrl: e.officialUrl,
      wikipediaUrl: e.wikipediaUrl,
      sourceRef: e.dateSourceLabel,
      sourceUrl: e.officialUrl,
      reliability: e.reliability,
      noteFa: e.noteFa,
      past: e.isoStart ? e.isoStart < todayIso : false,
    }));

    // ادغام: رسمی‌ها اول؛ تکرار عنوان حذف (رویدادهای DB با برگهٔ رسمی هم‌پوشانی دارند)
    const seen = new Set(official.map((e) => e.titleEn.toLowerCase()));
    const merged = [...official, ...dbEvents.filter((e) => !seen.has(e.titleEn.toLowerCase()))];
    merged.sort((a, b) => (a.iso ?? "9999").localeCompare(b.iso ?? "9999"));

    return Response.json({
      ok: true,
      events: merged,
      meta: { extractedAt: STORED.meta.extractedAt, source: STORED.meta.source },
    });
  } catch (err) {
    console.error("[api/game/events]", err instanceof Error ? err.message : err);
    // fallback: حداقل دادهٔ فایل رسمی برسد (کش DB لازم نیست)
    try {
      const official: GameEventDTO[] = STORED.events.map((e) => ({ ...e, id: `ev-${e.id}`, iso: e.isoStart, officialUrl: e.officialUrl, sourceRef: e.dateSourceLabel, sourceUrl: e.officialUrl, past: e.isoStart ? e.isoStart < todayIso : false }));
      return Response.json({ ok: true, degraded: true, events: official, meta: { extractedAt: STORED.meta.extractedAt, source: STORED.meta.source } });
    } catch {
      return Response.json({ ok: false, error: "دریافت رویدادهای گیم ممکن نشد — کمی بعد دوباره تلاش کنید." }, { status: 502 });
    }
  }
}
