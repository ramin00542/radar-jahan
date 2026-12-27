/**
 * کرالر روزانهٔ مناسبت‌ها — «متخصص تقویم همه‌تمدن‌ها»
 *
 * منابع فعال (طبق سفارش کاربر):
 *  ۱) Wikipedia OnThisDay — رایگان، بدون کلید (رویدادهای تاریخی + تعطیلات همان روز)
 *     https://en.wikipedia.org/api/rest_v1/feed/onthisday/all/{MM}/{DD}
 *  ۲) time.ir — اسکرپ HTML فهرست مناسبت‌های رسمی/مذهبی ایران برای تاریخ شمسی همان روز
 *     https://time.ir/fa/event/list/0/{jY}/{jM}/{jD}
 *  ۳) calendarific.com — تعطیلات ملی کشورها (کلید رایگان؛ اختیاری از طریق CALENDARIFIC_API_KEY)
 *     https://calendarific.com/api/v2/holidays?api_key=...&country=US&year=2026
 *
 * قواعد:
 *  - هر ردیف با کلید یکتای (origin, isoDate, title) به‌صورت upsert ذخیره می‌شود:
 *    «اگر مناسبت قبلاً بود آپدیت کن، نه اینکه دوباره بساز»
 *  - تکراری‌ها ادغام می‌شوند (نرمال‌سازی عنوان در همهٔ منابع یک روز)
 *  - عنوان انگلیسی اصلی در titleEn نگه داشته می‌شود؛ عنوان فارسی با ترجمهٔ دسته‌ای LLM
 *    (z-ai-web-dev-sdk — رایگان) پر می‌شود؛ اگر ترجمه ممکن نشد، متن انگلیسی می‌ماند
 *  - منبع هر ردیف در sourceRef ذخیره می‌شود — قانون «بدون منبع ننویس»
 *  - همهٔ ردیف‌ها با تاریخ مطلق میلادی ISO ذخیره می‌شوند (isoDate) تا از هرگونه
 *    خطای منطقهٔ زمانی (+۳:۳۰ / +۴:۳۰) دور بمانند
 */
import { db } from "@/lib/db";
import { getOnThisDay, COUNTRY_FLAGS } from "@/lib/day";
import { icuParts, parseYmd, toUTCDate, JALALI_MONTHS, type Ymd } from "@/lib/calendars";
import { isHistoricalEventTitle } from "@/lib/occasion-categories";
import { readJsonLimited, readTextLimited } from "@/lib/fetch-limited";

export type CrawlSource = "wikipedia" | "fawiki" | "timeir" | "calendarific";

export interface CrawlSummary {
  source: CrawlSource;
  date: string;
  found: number; // موارد شناسایی‌شده در منبع
  added: number; // ردیف جدید
  updated: number; // ردیف موجود که آپدیت شد
  deduped: number; // تکراری که ادغام (نادیده) شد
  note?: string; // یادداشت صادقانه (مثلاً نبودِ کلید)
  error?: string;
}

interface Candidate {
  origin: CrawlSource;
  title: string;
  titleEn: string | null;
  description: string | null;
  type: string;
  region: string;
  emoji: string | null;
  sourceRef: string;
}

const FETCH_TIMEOUT = 12_000;
const UA =
  "WorldRadar/1.0 (+https://github.com/worldradar; contact worldradar@example.org) news-calendar aggregator; Mozilla/5.0 Chrome/124.0";

function normTitle(t: string): string {
  return t
    .toLowerCase()
    .replace(/[\u200c\u200f\u200e]/g, "")
    .replace(/[\s]+/g, " ")
    .replace(/[.,;:!؟?«»"'`()[\]{}—–\-_/\\]/g, "")
    .trim();
}

/** تشخیص تکراریِ بین‌زبانی: پیشوند مشترک ≥۱۲ نویسهٔ نرمال‌شده با ردیف موجود همان روز */
function isDuplicate(norm: string, existingNorms: string[]): boolean {
  if (existingNorms.some((n) => n === norm)) return true;
  const P = 12;
  if (norm.length >= P) {
    const head = norm.slice(0, P);
    if (existingNorms.some((n) => n.startsWith(head) || (n.length >= P && norm.startsWith(n.slice(0, P))))) return true;
  }
  return false;
}

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
  try {
    return await fetch(url, {
      ...init,
      headers: { "User-Agent": UA, Accept: "text/html,application/json;q=0.9,*/*;q=0.8", ...(init?.headers ?? {}) },
      signal: controller.signal,
      cache: "no-store",
    });
  } finally {
    clearTimeout(t);
  }
}

// ---------------------------------------------------------------------------
// ترجمهٔ دسته‌ای فارسی با LLM رایگان (z-ai-web-dev-sdk) — فقط سمت سرور
// ---------------------------------------------------------------------------
interface FaTranslation {
  title: string;
  desc: string;
}

let sdkFailureLogged = false;

/** ترجمهٔ یک دستهٔ کوچک — خروجی متحمل به خطای مدل (پاک‌سازی fences/کاما انتهایی) */
async function translateOneBatch(
  zai: { chat: { completions: { create: (body: unknown) => Promise<any> } } },
  items: { text: string; year?: number }[],
): Promise<Map<string, FaTranslation>> {
  const out = new Map<string, FaTranslation>();
  const payload = items.map((it, i) => ({ i, text: it.text, year: it.year ?? null }));
  const completion = (await Promise.race([
    zai.chat.completions.create({
      messages: [
        {
          role: "system",
          content:
            "تو مترجم حرفه‌ای تقویم و مناسبت‌ها هستی. برای هر آیتم یک عنوان کوتاه فارسی (حداکثر ۶۰ نویسه) و یک توضیح یک‌خطی فارسی بنویس. اسامی خاص را آوانگاری فارسی کن و فقط در صورت لزوم واژهٔ انگلیسی را داخل پرانتز نگه دار. سال میلادی را در ابتدای توضیح بیاور. خروجی فقط و فقط JSON آرایهٔ معتبر باشد — بدون هیچ متن اضافه و بدون markdown.",
        },
        {
          role: "user",
          content:
            `آرایهٔ JSON زیر را ترجمه کن و دقیقاً به شکل JSON آرایه‌ای از {"i":عدد,"title":"فارسی","desc":"فارسی یک‌خطی با ذکر سال"} برگردان:\n` +
            JSON.stringify(payload),
        },
      ],
      temperature: 0.2,
    }),
    new Promise((_, rej) => setTimeout(() => rej(new Error("translation timeout")), 90_000)),
  ])) as { choices?: { message?: { content?: string } }[] };
  const raw = (completion?.choices?.[0]?.message?.content ?? "").trim();
  const candidates = [raw, raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1), raw.replace(/```(?:json)?/g, "").replace(/,\s*([\]}])/g, "$1")];
  let parsed: { i: number; title: string; desc: string }[] | null = null;
  for (const c of candidates) {
    if (!c) continue;
    try {
      const p = JSON.parse(c) as { i: number; title: string; desc: string }[];
      if (Array.isArray(p)) {
        parsed = p;
        break;
      }
    } catch {
      continue;
    }
  }
  if (!parsed) throw new Error(`bad LLM JSON: ${raw.slice(0, 120)}`);
  for (const p of parsed) {
    if (typeof p?.i !== "number" || !items[p.i]) continue;
    const title = String(p.title ?? "").trim();
    const desc = String(p.desc ?? "").trim();
    if (title) out.set(items[p.i].text, { title: title.slice(0, 90), desc: desc.slice(0, 220) });
  }
  return out;
}

async function translateBatch(items: { text: string; year?: number }[]): Promise<Map<string, FaTranslation>> {
  const out = new Map<string, FaTranslation>();
  if (items.length === 0) return out;
  try {
    const mod = (await import("z-ai-web-dev-sdk")) as unknown as { default?: { create(): Promise<any> }; create?(): Promise<any> };
    const create = mod.default?.create ?? mod.create;
    if (!create) throw new Error("z-ai-web-dev-sdk: create() not found");
    const zai = await create.call(mod.default ?? mod);
    // دسته‌های ۸تایی تا پاسخ مدل بریده نشود
    for (let i = 0; i < items.length; i += 8) {
      const chunk = items.slice(i, i + 8);
      try {
        const part = await translateOneBatch(zai, chunk);
        for (const [k, v] of part) out.set(k, v);
      } catch (err) {
        console.warn(
          `[occasion-crawler] translation chunk failed (${chunk.length} items):`,
          err instanceof Error ? err.message.slice(0, 100) : err,
        );
      }
    }
  } catch (err) {
    if (!sdkFailureLogged) {
      sdkFailureLogged = true;
      console.warn(
        "[occasion-crawler] LLM translation unavailable — English titles kept as fallback:",
        err instanceof Error ? err.message : err,
      );
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// زمینهٔ upsert: ردیف‌های موجود همان روز برای ادغام تکراری‌ها
// ---------------------------------------------------------------------------
interface UpsertCtx {
  iso: string;
  y: number;
  m: number;
  d: number;
  byNorm: Map<string, { id: number; origin: string }>; // نرمال عنوان‌های کرال‌شدهٔ موجود
  seedNorms: string[]; // نرمال عنوان‌های seed همان روز (fa + en) برای جلوگیری از دوباره‌نویسی
  stats: CrawlSummary;
}

async function upsertCandidate(c: Candidate, ctx: UpsertCtx): Promise<void> {
  ctx.stats.found += 1;
  // بخش ۵ مشخصات: پرانتزهای تصویری «(pictured)» هرگز وارد DB نشوند
  c = { ...c, title: c.title.replace(/\s*\((?:aftermath\s+)?(?:also\s+)?(?:pictured|shown|depicted|photographed)[^)]*\)/gi, "").replace(/\s*\([^)]*(?:pictured|depicted)[^)]*\)/gi, "").replace(/\s{2,}/g, " ").trim() };
  const norm = normTitle(c.title);
  const normEn = c.titleEn ? normTitle(c.titleEn) : "";
  try {
    // ۱) تکراری با ردیف کرال‌شدهٔ دیگر (هر منبعی) → ادغام
    const existing = ctx.byNorm.get(norm) ?? (normEn ? ctx.byNorm.get(normEn) : undefined);
    if (existing) {
      if (existing.origin === c.origin && existing.id > 0) {
        await db.calendarEvent.update({
          where: { id: existing.id },
          data: {
            title: c.title,
            titleEn: c.titleEn,
            description: c.description,
            type: c.type,
            region: c.region,
            emoji: c.emoji,
            sourceRef: c.sourceRef,
          },
        });
        ctx.stats.updated += 1;
      } else {
        ctx.stats.deduped += 1;
      }
      return;
    }
    // ۲) تکراری با مناسبت ثابت (seed) همان روز → ادغام (نوشتنِ دوباره لازم نیست)
    if (isDuplicate(norm, ctx.seedNorms) || (normEn && isDuplicate(normEn, ctx.seedNorms))) {
      ctx.stats.deduped += 1;
      return;
    }
    // ۳) ردیف تازه
    await db.calendarEvent.upsert({
      where: { origin_isoDate_title: { origin: c.origin, isoDate: ctx.iso, title: c.title } },
      create: {
        origin: c.origin,
        isoDate: ctx.iso,
        calendar: "gregorian",
        year: ctx.y,
        month: ctx.m,
        day: ctx.d,
        title: c.title,
        titleEn: c.titleEn,
        description: c.description,
        type: c.type,
        region: c.region,
        emoji: c.emoji,
        sourceRef: c.sourceRef,
      },
      update: {
        titleEn: c.titleEn,
        description: c.description,
        type: c.type,
        region: c.region,
        emoji: c.emoji,
        sourceRef: c.sourceRef,
      },
    });
    ctx.stats.added += 1;
  } catch (err) {
    // برخورد عنوان تکراری (مثلاً دو رویداد متفاوت با ترجمهٔ یکسان) → ادغام و ادامه
    const msg = err instanceof Error ? err.message : String(err);
    if (/Unique constraint|P2002/i.test(msg)) {
      ctx.stats.deduped += 1;
      return;
    }
    throw err;
  } finally {
    ctx.byNorm.set(norm, { id: -1, origin: c.origin });
    if (normEn) ctx.byNorm.set(normEn, { id: -1, origin: c.origin });
  }
}

// ---------------------------------------------------------------------------
// منبع ۱: Wikipedia OnThisDay (رایگان)
// ---------------------------------------------------------------------------
async function crawlWikipedia(g: Ymd, ctx: UpsertCtx): Promise<void> {
  try {
    const data = await getOnThisDay(g.m, g.d, "en");
    if (!data) {
      ctx.stats.error = "wikipedia feed unavailable";
      return;
    }
    interface WikiRow {
      year?: number;
      text?: string;
    }
    const picked: { item: WikiRow; kind: "event" | "holiday" }[] = [];
    for (const it of data.selected.slice(0, 6)) picked.push({ item: it, kind: "event" });
    for (const it of data.events.slice(0, 12)) picked.push({ item: it, kind: "event" });
    for (const it of data.holidays.slice(0, 15)) picked.push({ item: it as WikiRow, kind: "holiday" });

    // حذف تکرار درون‌منبعی
    const seen = new Set<string>();
    const uniq = picked.filter(({ item }) => {
      const text = (item.text ?? "").trim();
      if (text.length < 8) return false;
      const n = normTitle(text);
      if (!n || seen.has(n)) return false;
      seen.add(n);
      return true;
    });

    const trans = await translateBatch(
      uniq.map(({ item }) => ({ text: item.text!.trim(), year: item.year })),
    );

    for (const { item, kind } of uniq) {
      try {
        const textEn = item.text!.trim().slice(0, 220);
        const year = item.year ?? 0;
        const fa = trans.get(textEn) ?? trans.get(item.text!.trim());
        const fallbackTitle = textEn.length > 90 ? `${textEn.slice(0, 87)}…` : textEn;
        await upsertCandidate(
          {
            origin: "wikipedia",
            title: fa ? fa.title : fallbackTitle,
            titleEn: textEn,
            description:
              fa?.desc ??
              (kind === "holiday"
                ? null
                : year
                  ? `${year} میلادی`
                  : null),
            type: kind === "holiday" ? "holiday" : "history",
            region: kind === "holiday" ? "کشورها" : "تاریخ جهان",
            emoji: kind === "holiday" ? "🌍" : "📜",
            sourceRef: "Wikipedia OnThisDay",
          },
          ctx,
        );
      } catch (err) {
        console.warn("[occasion-crawler] wikipedia item skipped:", err instanceof Error ? err.message.slice(0, 80) : err);
      }
    }
  } catch (err) {
    ctx.stats.error = err instanceof Error ? err.message : String(err);
  }
}

// ---------------------------------------------------------------------------
// منبع ۲: time.ir (اسکرپ HTML — مناسبت‌های رسمی ایران)
// ---------------------------------------------------------------------------
const TIMEIR_KEYWORDS =
  /(روز|عید|جشن|شهادت|ولادت|سالروز|بزرگداشت|نامگذاری|نام‌گذاری|شب|آغاز|اختتام|لحظه|سالگرد|اعلام|هفته|قیام|پیروزی|فتح|ورود|امضا|تولد|درگذشت)/;
const TIMEIR_EXCLUDE = /(ساعت|وقت|دمای|آب‌وهوا|آب و هوا|اوقات|اذان|طلوع|غروب|جمع‌بندی|تبلیغ)/;

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&zwnj;/g, "\u200c")
    .replace(/\s+/g, " ")
    .trim();
}

async function crawlTimeIr(jalali: { y: number; m: number; d: number }, ctx: UpsertCtx): Promise<void> {
  const pad = (n: number) => String(n).padStart(2, "0");
  const urls = [
    `https://time.ir/fa/event/list/0/${jalali.y}/${pad(jalali.m)}/${pad(jalali.d)}`,
    `https://time.ir/fa/event/list/0/${jalali.y}/${jalali.m}/${jalali.d}`,
  ];
  try {
    let text = "";
    let lastStatus = 0;
    for (const url of urls) {
      try {
        const res = await fetchWithTimeout(url);
        lastStatus = res.status;
        if (res.ok) {
          text = await readTextLimited(res, 5_000_000);
          if (text.includes("<li")) break;
        }
      } catch {
        continue;
      }
    }
    if (!text) {
      ctx.stats.error = `time.ir unreachable (last status ${lastStatus})`;
      return;
    }
    // بلوک رویدادها: <li>…</li> در صفحهٔ فهرست مناسبت‌ها
    const items = [...text.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)]
      .map((mm) => stripTags(mm[1]))
      .filter((t) => t.length > 4 && t.length < 220 && TIMEIR_KEYWORDS.test(t) && !TIMEIR_EXCLUDE.test(t));
    const seen = new Set<string>();
    const uniq = items.filter((t) => {
      const n = normTitle(t);
      if (seen.has(n)) return false;
      seen.add(n);
      return true;
    });
    for (const t of uniq) {
      const isMourning = /(شهادت|عزاداری|اربعین|رحلت|درگذشت)/.test(t);
      const isFestival = /(جشن|عید)/.test(t);
      const isHistory = isHistoricalEventTitle(t);
      await upsertCandidate(
        {
          origin: "timeir",
          title: t,
          titleEn: null,
          description: null,
          type: isMourning ? "religious" : isFestival ? "festival" : isHistory ? "history" : "national",
          region: "ایران",
          emoji: isMourning ? "🕯️" : isFestival ? "🎉" : isHistory ? "🏛️" : "🇮🇷",
          sourceRef: "time.ir",
        },
        ctx,
      );
    }
  } catch (err) {
    ctx.stats.error = err instanceof Error ? err.message : String(err);
  }
}

// ---------------------------------------------------------------------------
// منبع ۲-ب: ویکی‌پدیای فارسی — بخش «مناسبت‌ها»ی صفحهٔ روز شمسی (جایگزین پایدارِ time.ir در سندباکس‌های فیلترشده)
// ---------------------------------------------------------------------------
const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
const toFaDigits = (n: number) => String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);

async function crawlFaWiki(jalali: { y: number; m: number; d: number }, ctx: UpsertCtx): Promise<void> {
  try {
    const title = `${toFaDigits(jalali.d)} ${JALALI_MONTHS[jalali.m - 1]}`;
    const url =
      `https://fa.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&formatversion=2&format=json&origin=*`;
    const res = await fetchWithTimeout(url, { headers: { Accept: "application/json" } });
    if (!res.ok) {
      ctx.stats.note = `fa.wikipedia HTTP ${res.status}`;
      return;
    }
    const json = (await readJsonLimited(res, 3_000_000)) as { parse?: { wikitext?: string }; error?: { info?: string } };
    const wikitext = json?.parse?.wikitext ?? "";
    if (!wikitext) {
      ctx.stats.note = `fa.wikipedia empty (${json?.error?.info ?? "no parse"})`;
      return;
    }
    // برش بخش «مناسبت‌ها» تا سرتیتر بعدی ==
    const sec = /==\s*مناسبت[^=]*==(\s*\([^)]*\))?([\s\S]*?)(?=\n==[^=]|$)/.exec(wikitext);
    if (!sec) {
      ctx.stats.note = "section مناسبت‌ها not found";
      return;
    }
    // پاک‌سازی نشانه‌گذاری ویکی: [[x|y]]→y، [[x]]→x، '''، ارجاع‌ها، کامنت‌ها
    const clean = (s: string) =>
      s
        .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
        .replace(/<ref[^/]*\/>/gi, "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/\{\{[^}]*\}\}/g, "") // الگوهای ویکی مثل {{مدرک}}
        .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1")
        .replace(/'{2,5}/g, "")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim();
    const items = sec[2]
      .split("\n")
      .filter((l) => /^\*\s*/.test(l))
      .map((l) => clean(l.replace(/^\*\s*/, "")))
      .filter((t) => t.length > 4 && t.length < 220 && TIMEIR_KEYWORDS.test(t) && !TIMEIR_EXCLUDE.test(t));
    const seen = new Set<string>();
    const uniq = items.filter((t) => {
      const n = normTitle(t);
      if (seen.has(n)) return false;
      seen.add(n);
      return true;
    });
    for (const t of uniq) {
      try {
        const isIntl = /(جهانی|بین‌المللی|بین المللی)/.test(t);
        const isMourning = /(شهادت|عزاداری|اربعین|رحلت|درگذشت)/.test(t);
        const isFestival = /(جشن|عید)/.test(t);
        const isHistory = isHistoricalEventTitle(t);
        await upsertCandidate(
          {
            origin: "fawiki",
            title: t,
            titleEn: null,
            description: null,
            type: isMourning ? "religious" : isFestival ? "festival" : isHistory ? "history" : isIntl ? "international" : "national",
            region: isIntl ? "جهانی" : "ایران",
            emoji: isMourning ? "🕯️" : isFestival ? "🎉" : isHistory ? "🏛️" : isIntl ? "🌍" : "🇮🇷",
            sourceRef: "ویکی‌پدیای فارسی — روزشماری",
          },
          ctx,
        );
      } catch (err) {
        console.warn("[occasion-crawler] fawiki item skipped:", err instanceof Error ? err.message.slice(0, 80) : err);
      }
    }
  } catch (err) {
    ctx.stats.error = err instanceof Error ? err.message : String(err);
  }
}

// ---------------------------------------------------------------------------
// منبع ۳: calendarific.com (کلید رایگان — اختیاری)
// ---------------------------------------------------------------------------
const CALENDARIFIC_COUNTRIES = [
  "IR", "US", "JP", "DE", "IN", "GB", "FR", "BR", "CA", "AU",
  "CN", "RU", "TR", "IT", "ES", "MX", "KR", "AE", "SA", "EG",
];
const COUNTRY_FA: Record<string, string> = {
  IR: "ایران", US: "آمریکا", JP: "ژاپن", DE: "آلمان", IN: "هند",
  GB: "بریتانیا", FR: "فرانسه", BR: "برزیل", CA: "کانادا", AU: "استرالیا",
  CN: "چین", RU: "روسیه", TR: "ترکیه", IT: "ایتالیا", ES: "اسپانیا",
  MX: "مکزیک", KR: "کره جنوبی", AE: "امارات", SA: "عربستان", EG: "مصر",
};

interface CalHoliday {
  date: string;
  localName: string;
  name: string;
  countryCode: string;
  global?: boolean;
  type?: string[];
}

const CAL_TTL = 30 * 86400_000;

async function getCalendarificYear(cc: string, year: number, key: string): Promise<CalHoliday[] | null> {
  const lang = `calendarific:${cc}`;
  const cached = await db.onThisDayCache.findUnique({ where: { month_day_lang: { month: 0, day: year, lang } } });
  if (cached && Date.now() - new Date(cached.fetchedAt).getTime() < CAL_TTL) {
    try {
      return JSON.parse(cached.data) as CalHoliday[];
    } catch {
      /* refetch */
    }
  }
  const res = await fetchWithTimeout(
    `https://calendarific.com/api/v2/holidays?api_key=${encodeURIComponent(key)}&country=${cc}&year=${year}`,
  );
  if (!res.ok) throw new Error(`calendarific ${cc} HTTP ${res.status}`);
  const json = (await readJsonLimited(res, 3_000_000)) as { response?: { holidays?: CalHoliday[] } };
  const holidays = json?.response?.holidays ?? [];
  if (holidays.length > 0) {
    await db.onThisDayCache.upsert({
      where: { month_day_lang: { month: 0, day: year, lang } },
      create: { month: 0, day: year, lang, data: JSON.stringify(holidays), fetchedAt: new Date() },
      update: { data: JSON.stringify(holidays), fetchedAt: new Date() },
    });
  }
  return holidays;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function crawlCalendarific(g: Ymd, ctx: UpsertCtx): Promise<void> {
  const key = process.env.CALENDARIFIC_API_KEY;
  if (!key || key.length < 10) {
    ctx.stats.note = "بدون کلید CALENDARIFIC_API_KEY — این منبع رد شد (کلید رایگان: calendarific.com)";
    return;
  }
  const iso = `${g.y}-${String(g.m).padStart(2, "0")}-${String(g.d).padStart(2, "0")}`;
  try {
    for (const cc of CALENDARIFIC_COUNTRIES) {
      let holidays: CalHoliday[] | null = null;
      try {
        holidays = await getCalendarificYear(cc, g.y, key);
      } catch (err) {
        ctx.stats.error = `${cc}: ${err instanceof Error ? err.message : String(err)}`;
        continue;
      }
      await sleep(1100); // سقف رایگان: ۱ درخواست بر ثانیه
      for (const h of (holidays ?? []).filter((h) => h.date === iso)) {
        const isIr = cc === "IR";
        const faName = COUNTRY_FA[cc] ?? cc;
        await upsertCandidate(
          {
            origin: "calendarific",
            title: isIr ? h.localName || h.name : h.name,
            titleEn: h.name,
            description: `تعطیلات ${faName}${h.global ? " — تعطیل سراسری" : ""}`,
            type: (h.type ?? []).some((t) => /National holiday/i.test(t)) ? "holiday" : "national",
            region: faName,
            emoji: COUNTRY_FLAGS[cc] ?? "🏳️",
            sourceRef: "calendarific.com",
          },
          ctx,
        );
      }
    }
  } catch (err) {
    ctx.stats.error = err instanceof Error ? err.message : String(err);
  }
}

// ---------------------------------------------------------------------------
// نقطهٔ ورود اصلی
// ---------------------------------------------------------------------------
export async function crawlOccasionsForDate(iso: string): Promise<CrawlSummary[]> {
  const g = parseYmd(iso);
  if (!g) throw new Error(`bad ISO date: ${iso}`);

  // تبدیل همان روز در همهٔ تقویم‌ها — برای ردیف‌های seed و برای آدرس تاریخ شمسیِ منابع ایرانی
  const dateObj = toUTCDate(g);
  const jalali = icuParts(dateObj, "persian", "fa");
  const hijri = icuParts(dateObj, "islamic-umalqura", "fa");

  // ردیف‌های موجود همان روز: کرال‌شده (برای آپدیت/ادغام) + seed همهٔ تقویم‌ها (برای جلوگیری از دوباره‌نویسی)
  const rows = await db.calendarEvent.findMany({
    where: {
      OR: [
        { isoDate: iso },
        {
          AND: [
            {
              origin: "seed",
              OR: [
                { calendar: "gregorian", month: g.m, day: g.d },
                { calendar: "jalali", month: jalali.month, day: jalali.day },
                { calendar: "hijri", month: hijri.month, day: hijri.day },
              ],
            },
            { OR: [{ year: null }, { year: g.y }] },
          ],
        },
      ],
    },
    select: { id: true, origin: true, title: true, titleEn: true, isoDate: true },
  });
  const byNorm = new Map<string, { id: number; origin: string }>();
  for (const r of rows.filter((r) => r.isoDate === iso)) {
    byNorm.set(normTitle(r.title), { id: r.id, origin: r.origin });
    if (r.titleEn) byNorm.set(normTitle(r.titleEn), { id: r.id, origin: r.origin });
  }
  const seedNorms = rows
    .filter((r) => r.origin === "seed")
    .flatMap((r) => [normTitle(r.title), ...(r.titleEn ? [normTitle(r.titleEn)] : [])]);

  const mk = (source: CrawlSource): UpsertCtx => ({
    iso,
    y: g.y,
    m: g.m,
    d: g.d,
    byNorm,
    seedNorms,
    stats: { source, date: iso, found: 0, added: 0, updated: 0, deduped: 0 },
  });

  const wikiCtx = mk("wikipedia");
  const timeirCtx = mk("timeir");
  const fawikiCtx = mk("fawiki");
  const calCtx = mk("calendarific");

  // منابع به‌ترتیب؛ wikipedia ابتدا (کش‌دار)، سپس منابع ایرانی و calendarific
  await crawlWikipedia(g, wikiCtx);
  await crawlTimeIr({ y: jalali.year, m: jalali.month, d: jalali.day }, timeirCtx);
  await crawlFaWiki({ y: jalali.year, m: jalali.month, d: jalali.day }, fawikiCtx);
  await crawlCalendarific(g, calCtx);

  const summaries = [wikiCtx.stats, timeirCtx.stats, fawikiCtx.stats, calCtx.stats];
  console.log(
    `[occasion-crawler] ${iso}: added=${summaries.reduce((s, r) => s + r.added, 0)} updated=${summaries.reduce((s, r) => s + r.updated, 0)} deduped=${summaries.reduce((s, r) => s + r.deduped, 0)} — ${summaries
      .map((s) => `${s.source}: f=${s.found}${s.error ? ` ERR=${s.error.slice(0, 80)}` : ""}${s.note ? ` (${s.note.slice(0, 60)})` : ""}`)
      .join(" | ")}`,
  );
  return summaries;
}

/** تاریخ امروز/فردای تهران به‌صورت ISO میلادی (YYYY-MM-DD) */
export function tehranIsoDate(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86400_000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
