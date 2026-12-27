/**
 * بخش ۱۱ — رویدادهای رسمی گیم با تاریخ واقعی از «سایت رسمی» هر رویداد
 *
 * منبع: اسکرپ صفحات رسمی (gamescom.global، thegameawards.com، استیم، summergamefest.com)
 * قاعدهٔ «هیچ داده‌ای از خودت نساز»: اگر سایت رسمی تاریخ نداد/در دسترس نبود → dateText=null
 * و در UI «تاریخ اعلام‌نشده» + لینک رسمی نشان داده می‌شود.
 * خروجی: src/data/gaming-events.json — کش هفتگی (اسکریپت هفتگی قابل اجراست)
 *
 * اجرا: bunx tsx scripts/build-gaming-events.ts
 */
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";

interface EventDef {
  id: string;
  titleFa: string;
  titleEn: string;
  url: string;
  wiki?: string;
  /** الگوهای استخراج تاریخ از HTML رسمی — اولین تطبیق برنده است */
  patterns?: RegExp[];
  /** الگوی سال ویرایش (وقتی متن تاریخ سال ندارد، مثل Next Fest) */
  yearPattern?: RegExp;
  noteFa?: string;
}

const EVENTS: EventDef[] = [
  {
    id: "gamescom",
    titleFa: "گیمزکام (کلن)",
    titleEn: "gamescom",
    url: "https://www.gamescom.global/",
    wiki: "https://en.wikipedia.org/wiki/Gamescom",
    patterns: [/(gamescom\s+\d{4}[^\d]{0,80}?(\d{1,2})\s*[-–]\s*(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4}))/i],
  },
  {
    id: "tga",
    titleFa: "جوایز بازی (The Game Awards)",
    titleEn: "The Game Awards",
    url: "https://thegameawards.com/",
    wiki: "https://en.wikipedia.org/wiki/The_Game_Awards",
    patterns: [/(The Game Awards\s*[-–]\s*((January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+\d{4}))/i],
  },
  {
    id: "steam-next-fest",
    titleFa: "جشن دموهای رایگان استیم (Steam Next Fest)",
    titleEn: "Steam Next Fest",
    url: "https://store.steampowered.com/sale/nextfest",
    wiki: "https://en.wikipedia.org/wiki/Steam_(service)",
    patterns: [
      /((January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}\s+through\s+\d{1,2})/i,
      /(Save the date[^<]{0,140})/i,
    ],
    yearPattern: /Next Fest[^\d]{0,60}?(January|February|March|April|May|June|July|August|September|October|November|December)\s+(20\d\d)/i,
  },
  {
    id: "sgf",
    titleFa: "سامر گیم فست",
    titleEn: "Summer Game Fest",
    url: "https://summergamefest.com/",
    wiki: "https://en.wikipedia.org/wiki/Summer_Game_Fest",
    patterns: [/(((January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}),\s+\d{4})/i],
  },
  {
    id: "nintendo-direct",
    titleFa: "نینتندو دایرکت (پخش زندهٔ رسمی)",
    titleEn: "Nintendo Direct",
    url: "https://www.nintendo.com/nintendo-direct/",
    wiki: "https://en.wikipedia.org/wiki/Nintendo_Direct",
    noteFa: "زمان‌بندی هر پخش فقط از طریق کانال رسمی نینتندو اعلام می‌شود.",
  },
  {
    id: "state-of-play",
    titleFa: "استیت آو پلی (سونی)",
    titleEn: "PlayStation State of Play",
    url: "https://blog.playstation.com/tag/state-of-play/",
    wiki: "https://en.wikipedia.org/wiki/PlayStation_(brand)",
    noteFa: "زمان‌بندی هر پخش فقط از طریق وبلاگ رسمی پلی‌استیشن اعلام می‌شود.",
  },
  {
    id: "xbox-showcase",
    titleFa: "نمایشگاه ایکس‌باکس گیمز",
    titleEn: "Xbox Games Showcase",
    url: "https://news.xbox.com/",
    wiki: "https://en.wikipedia.org/wiki/Xbox_Games_Showcase",
    noteFa: "زمان‌بندی فقط از طریق Xbox Wire (مرجع رسمی) اعلام می‌شود.",
  },
  {
    id: "esports",
    titleFa: "رویدادهای ایسپورت (تقویم جهانی)",
    titleEn: "Esports events calendar",
    url: "https://liquipedia.net/",
    noteFa: "تقویم ایسپورت به‌ازای هر بازی متفاوت است — از مرجع جامعه‌ای Liquipedia (CC BY-SA) دنبال کنید.",
  },
];

const MONTH_NUM: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

/** از متن تاریخِ رسمی، ISO شروع بساز — سال از خود متن یا fallbackYear (الگوی ویرایش) */
function isoFromMatch(text: string, fallbackYear?: number): string | null {
  const clean = text.replace(/\s+/g, " ").trim();
  const y = clean.match(/(20[2-9]\d)/);
  const year = y ? Number(y[1]) : (fallbackYear ?? null);
  // دو ترتیب: «23-29 August 2027» (روز قبل از ماه) و «December 10, 2026» (روز بعد از ماه)
  const before = clean.match(/(\d{1,2})(?:\s*[-–]\s*\d{1,2})?\s+(January|February|March|April|May|June|July|August|September|October|November|December)/i);
  const after = clean.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?!\d)/i);
  let monthName: string | null = null;
  let d = 0;
  if (before) {
    d = Number(before[1]);
    monthName = before[2];
  } else if (after) {
    monthName = after[1];
    d = Number(after[2]);
  }
  if (!monthName || !d) return null;
  const month = MONTH_NUM[monthName.toLowerCase()];
  if (!month || d < 1 || d > 31) return null;
  if (!year || year < 2025 || year > 2035) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

async function main() {
  const out: {
    id: string;
    titleFa: string;
    titleEn: string;
    officialUrl: string;
    wikipediaUrl: string | null;
    dateText: string | null;
    isoStart: string | null;
    dateSourceLabel: string;
    reliability: "official" | "community";
    noteFa?: string;
    fetchedAt: string;
  }[] = [];

  for (const ev of EVENTS) {
    let dateText: string | null = null;
    let isoStart: string | null = null;
    if (ev.patterns?.length) {
      try {
        const res = await fetch(ev.url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) });
        if (res.ok) {
          const html = await res.text();
          const text = htmlToText(html);
          const ym = ev.yearPattern ? html.match(ev.yearPattern) : null;
          const fallbackYear = ym ? Number(ym[2]) : undefined;
          // همهٔ تطبیق‌ها را جمع کن و نزدیک‌ترین «آینده» را انتخاب کن (سایت‌ها گاهی دو ویرایش دارند)
          const today = new Date().toISOString().slice(0, 10);
          const candidates: { dateText: string; iso: string }[] = [];
          for (const source of [text, html]) {
            for (const re of ev.patterns) {
              for (const m of source.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"))) {
                const dt = m[0].replace(/\s+/g, " ").trim();
                const iso = isoFromMatch(dt, fallbackYear);
                if (iso) candidates.push({ dateText: dt, iso });
              }
            }
          }
          if (candidates.length) {
            const future = candidates.filter((c) => c.iso >= today).sort((a, b) => a.iso.localeCompare(b.iso));
            const pick = future[0] ?? candidates.sort((a, b) => b.iso.localeCompare(a.iso))[0];
            dateText = pick.dateText;
            isoStart = pick.iso;
          }
        }
      } catch {
        // شبکه — تاریخ null می‌ماند
      }
    }
    out.push({
      id: ev.id,
      titleFa: ev.titleFa,
      titleEn: ev.titleEn,
      officialUrl: ev.url,
      wikipediaUrl: ev.wiki ?? null,
      dateText,
      isoStart,
      dateSourceLabel: isoStart || dateText ? "سایت رسمی رویداد (بازیابی خودکار هفتگی)" : "سایت رسمی رویداد",
      reliability: ev.id === "esports" ? "community" : "official",
      noteFa: ev.noteFa,
      fetchedAt: new Date().toISOString(),
    });
    console.log(`· ${ev.id}: ${isoStart ?? dateText ?? "— بدون تاریخ اعلام‌شده"}`);
  }

  const outPath = join(process.cwd(), "src/data/gaming-events.json");
  const prev = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8")) : null;
  const okCount = out.filter((o) => o.isoStart).length;
  if (okCount === 0 && prev) {
    console.error("هیچ تاریخی استخراج نشد — خروجی قبلی حفظ شد");
    process.exit(1);
  }
  writeFileSync(outPath, JSON.stringify({ meta: { source: "سایت‌های رسمی رویدادها", extractedAt: new Date().toISOString(), dated: okCount, count: out.length }, events: out }, null, 1) + "\n");
  console.log(`✓ ${out.length} رویداد (${okCount} با تاریخ رسمی) → src/data/gaming-events.json`);
}

main();
