import { db } from "@/lib/db";
import type { CategoryId } from "@/lib/feeds";
import type { FetchResult } from "@/lib/news";
import { upsertArticles, upsertSourceStatus } from "@/lib/upsert";
import { cleanTelegramTitle, isLowValueNews } from "@/lib/news-quality";
import { readJsonLimited, readTextLimited } from "@/lib/fetch-limited";

/**
 * جمع‌آوری از کانال‌های عمومی تلگرام — بدون توکن/لاگین، از پیش‌نمایش عمومی t.me/s/<username>.
 *
 * نکات طراحی:
 * - ساختار HTML تلگرام ممکن است تغییر کند؛ پارس خطاپذیر است و هر خطا فقط همان کانال را
 *   «error» می‌کند و هرگز کل چرخهٔ refresh را نمی‌شکند (graceful).
 * - هر پیام به یک NewsArticle تبدیل می‌شود: عنوان از خط اول پیام، لینک ثابت t.me/<chan>/<id>.
 * - لیست کانال‌ها در دیتابیس (جدول telegram_channels) نگه‌داری می‌شود؛ SEED_CHANNELS فقط
 *   بذر اولیه است و ادمین از پنل مدیر می‌تواند کانال اضافه/حذف/فعال‌غیرفعال کند.
 * - ورودی ادمین ۴ فرمت را می‌پذیرد: لینک s/ ، لینک t.me ، @username ، یوزرنیم خالی.
 * - همهٔ کانال‌های seed با GET زندهٔ واقعی تست و تأیید شده‌اند (۶ شهریور ۱۴۰۵).
 */

export interface TelegramChannel {
  /** یوزرنیم کانال بدون @ */
  username: string;
  /** نام نمایشی فارسی در لیست اخبار و منابع */
  name: string;
  category: CategoryId;
  language: "fa" | "en";
  country: string;
}

/** کانال‌های خبری معتبر فارسی — بذر اولیهٔ جدول telegram_channels */
export const SEED_CHANNELS: TelegramChannel[] = [
  // ---------- رسانه‌های جهانی فارسی‌زبان ----------
  { username: "bbcpersian", name: "BBC فارسی · تلگرام", category: "world", language: "fa", country: "uk" },
  { username: "radiofarda", name: "رادیو فردا · تلگرام", category: "world", language: "fa", country: "cz" },
  { username: "aljazeera_persian", name: "الجزیره فارسی · تلگرام", category: "world", language: "fa", country: "qatar" },
  { username: "manototv", name: "من‌وتو · تلگرام", category: "world", language: "fa", country: "uk" },
  { username: "IranintlTV", name: "ایران اینترنشنال · تلگرام", category: "world", language: "fa", country: "uk" },
  // ---------- ایران ----------
  { username: "iribnews", name: "خبرگزاری صداوسیما · تلگرام", category: "iran", language: "fa", country: "iran" },
  { username: "khabaronline_ir", name: "خبرآنلاین · تلگرام", category: "iran", language: "fa", country: "iran" },
  { username: "mashreghnews", name: "مشرق نیوز · تلگرام", category: "iran", language: "fa", country: "iran" },
  { username: "Mellig", name: "ملی‌گرایان مردم‌گرا · تلگرام", category: "iran", language: "fa", country: "iran" },
  { username: "SOSIranConnect", name: "SOS ایران · وضعیت اینترنت · تلگرام", category: "iran", language: "fa", country: "iran" },
  // ---------- جنگ و درگیری ----------
  { username: "withyashar", name: "واروم یاشار · تلگرام", category: "war", language: "fa", country: "iran" },
  { username: "rodast_omiddana", name: "امید دانا · تلگرام", category: "war", language: "fa", country: "iran" },
  { username: "fighter_radar", name: "فایتر رادار · تلگرام", category: "war", language: "fa", country: "iran" },
  { username: "rvtheorist", name: "آروی تئوریست · اخبار جنگ · تلگرام", category: "war", language: "fa", country: "iran" },
  { username: "ProjectLeon7", name: "پراجکت لئون · اخبار جنگ · تلگرام", category: "war", language: "fa", country: "iran" },
  // ---------- اقتصاد ----------
  { username: "eghtesadonline", name: "اقتصاد آنلاین · تلگرام", category: "economy", language: "fa", country: "iran" },
  { username: "ecoshariff", name: "شریف | اقتصاد · تلگرام", category: "economy", language: "fa", country: "iran" },
  // ---------- فناوری و هوش مصنوعی ----------
  { username: "digiato", name: "دیجیاتو · تلگرام", category: "tech", language: "fa", country: "iran" },
  { username: "thezoomit", name: "زومیت · تلگرام", category: "tech", language: "fa", country: "iran" },
  { username: "MatinSenPaii", name: "ماتین سنپای · تلگرام", category: "tech", language: "fa", country: "iran" },
  { username: "tarfandkade_youtube", name: "ترفندکده · تلگرام", category: "tech", language: "fa", country: "iran" },
  { username: "ArchiveTell", name: "آرشیوتل | هوش مصنوعی · تلگرام", category: "ai", language: "fa", country: "iran" },
  // ---------- بازی ----------
  { username: "varzesh3", name: "ورزش سه · تلگرام", category: "sports", language: "fa", country: "iran" },
  { username: "gamefa_official", name: "گیمفا · تلگرام", category: "gaming", language: "fa", country: "iran" },
  { username: "RockstarFans", name: "هواداران راکستار · تلگرام", category: "gaming", language: "fa", country: "iran" },
  { username: "myzoomg", name: "زومجی · تلگرام", category: "gaming", language: "fa", country: "iran" },
  { username: "vigiatonet", name: "ویجیاتو · تلگرام", category: "gaming", language: "fa", country: "iran" },
  { username: "farsibaz", name: "زیرنویس فارسی بازی‌ها · تلگرام", category: "gaming", language: "fa", country: "iran" },
  { username: "par30game", name: "پارسی گیم · تلگرام", category: "gaming", language: "fa", country: "iran" },
];

/** سقف کل کانال‌ها — محافظت از مدت‌زمان چرخهٔ refresh (هر کانال ~۱ تا ۱۵ ثانیه) */
export const MAX_CHANNELS = 80;

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const sleep = (ms: number) => new Promise((s) => setTimeout(s, ms));

/** تبدیل HTML پیام تلگرام به متن ساده */
function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|blockquote)>/gi, "\n")
    .replace(/<tg-emoji[^>]*>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&laquo;/g, "«")
    .replace(/&raquo;/g, "»")
    .replace(/&#(\d+);/g, (_, code: string) => {
      const n = Number(code);
      return n > 0 && n < 0x10_ffff && !Number.isNaN(n) ? String.fromCodePoint(n) : "";
    })
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

interface ParsedMessage {
  postId: string;
  url: string;
  text: string;
  publishedAt: Date;
}

/** استخراج پیام‌های متنی از HTML پیش‌نمایش t.me/s/ */
export function parseTelegramPreview(html: string, username: string): ParsedMessage[] {
  if (!/tgme_widget_message/.test(html)) return []; // ساختار تغییر کرده یا کانال در دسترس نیست
  // هر پیام از یک div با class="tgme_widget_message …" شروع می‌شود؛ با split، بلوک‌ها جدا می‌شوند
  const blocks = html.split(/<div class="tgme_widget_message[\s"]/).slice(1);
  const messages: ParsedMessage[] = [];
  for (const block of blocks) {
    // پیام‌های service (ورود/سنجاق) و پیام‌های بدون متن را رد کن
    if (/tgme_widget_message_service/.test(block.split("tgme_widget_message_text")[0])) continue;
    const postId = block.match(/data-post="([^"]+)"/)?.[1];
    // یوزرنیم تلگرام case-insensitive است (مثلاً Digiato ↔ digiato)
    if (!postId || postId.split("/")[0].toLowerCase() !== username.toLowerCase()) continue;

    // متن پیام: از ابتدای div متن تا فوتر پیام (یا اولین </div> به‌عنوان fallback)
    const textStart = block.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>/);
    let rawText: string | null = null;
    if (textStart && textStart.index !== undefined) {
      const from = textStart.index + textStart[0].length;
      const footerAt = block.indexOf('<div class="tgme_widget_message_footer', from);
      const closeAt = block.indexOf("</div>", from);
      const end = footerAt !== -1 ? footerAt : closeAt;
      rawText = end !== -1 ? block.slice(from, end) : null;
    }
    if (rawText === null) continue;
    const text = htmlToText(rawText);
    if (text.length < 3) continue; // فقط عکس/ویدیو بدون کپشن

    const dtRaw = block.match(/<time[^>]+datetime="([^"]+)"/)?.[1];
    let published = dtRaw ? new Date(dtRaw) : new Date();
    if (isNaN(published.getTime())) published = new Date();

    messages.push({
      postId,
      url: `https://t.me/${postId}`,
      text,
      publishedAt: published,
    });
  }
  // جدیدترین اول + حذف تکراری
  const seen = new Set<string>();
  return messages
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
    .filter((m) => (seen.has(m.url) ? false : (seen.add(m.url), true)))
    .slice(0, 30);
}

function makeTitle(text: string): { title: string; description: string | null } {
  // پاک‌سازی تلگرام (بخش ۶ مشخصات): امضا، @id، شمارندهٔ واکنش، هشتگ، ایموجی اضافی، «📝 …»
  const cleaned = cleanTelegramTitle(text);
  const clean = cleaned.replace(/\s+/g, " ").trim();
  if (!clean) return { title: "", description: null };
  if (clean.length <= 140) return { title: clean, description: null };
  const cut = clean.slice(0, 140);
  const lastSpace = cut.lastIndexOf(" ");
  // برش فقط سر مرز کلمه (بدون نقطه‌چین وسط جمله — بخش ۵)
  const title = (lastSpace > 70 ? cut.slice(0, lastSpace) : cut).trim() + "…";
  return { title, description: clean.slice(0, 600) };
}

/** واکشی HTML پیش‌نمایش عمومی یک کانال (t.me/s/ و telegram.me/s/ یکی است) */
async function fetchPreviewHtml(username: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`https://t.me/s/${encodeURIComponent(username)}`, {
      signal: controller.signal,
      redirect: "follow",
      cache: "no-store",
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,*/*",
        "Accept-Language": "fa,en;q=0.8",
      },
    });
    if (!res.ok) throw new Error(`Status code ${res.status}`);
    return await readTextLimited(res, 5_000_000);
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// ---------- پنل مدیر: نرمال‌سازی ورودی، پروب زنده، افزودن/حذف/وضعیت ----------
// ---------------------------------------------------------------------------

/**
 * پذیرش ۴ فرمت ورودی کانال:
 *   https://telegram.me/s/iranintltv   |   https://t.me/IranintlTV
 *   @IranintlTV                        |   IranintlTV
 * خروجی: یوزرنیم استانداردشده یا null اگر ورودی نامعتبر است.
 */
export function normalizeChannelInput(raw: string): string | null {
  let s = raw.trim();
  if (s.length === 0 || s.length > 200) return null;
  s = s.replace(/^@/, "");
  // هر URLای که به /s/<user> یا /<user> ختم می‌شود (t.me / telegram.me / https یا http)
  const urlMatch = s.match(/^https?:\/\/(?:t\.me|telegram\.me|telegram\.dog)\/(?:s\/)?([A-Za-z0-9_]+)\/?$/i);
  if (urlMatch) s = urlMatch[1]!;
  if (!/^[A-Za-z][A-Za-z0-9_]{3,64}$/.test(s)) return null; // قواعد یوزرنیم تلگرام
  return s.toLowerCase();
}

export interface ChannelProbe {
  ok: boolean;
  error?: string;
  title?: string;
  subs?: string | null;
  textPosts?: number;
  newest?: Date | null;
  html?: string;
}

/**
 * بررسی زندهٔ کانال: پیش‌نمایش عمومی دارد؟ عنوان/اعضا/تعداد پیام متنی/جدیدترین پیام چه است؟
 * اگر `keepHtml` باشد، HTML برای seed فوری مقالات برمی‌گردد.
 */
export async function probeTelegramChannel(username: string, keepHtml = false): Promise<ChannelProbe> {
  try {
    const html = await fetchPreviewHtml(username);
    if (!/tgme_widget_message/.test(html)) {
      // صفحه باز شد ولی پیش‌نمایش پیام ندارد → کانال خصوصی/بسته یا مسدود
      return { ok: false, error: "این کانال پیش‌نمایش عمومی ندارد (خصوصی است یا پیش‌نمایشش بسته شده)" };
    }
    const title =
      html
        .match(/<div class="tgme_channel_info_header_title[^"]*"[^>]*>\s*<span dir="auto">([\s\S]*?)<\/span>/)?.[1]
        ?.replace(/<[^>]+>/g, "")
        .trim() ??
      html.match(/property="og:title" content="([^"]+)"/)?.[1] ??
      username;
    const subs = html.match(/<div class="tgme_channel_info_counter"><span class="counter_value">([^<]+)<\/span>/)?.[1] ?? null;
    const msgs = parseTelegramPreview(html, username);
    if (msgs.length === 0) {
      return { ok: false, error: "پیش‌نمایش باز شد اما هیچ پیام متنی قابل خواندن نبود" };
    }
    return {
      ok: true,
      title: title.slice(0, 120),
      subs,
      textPosts: msgs.length,
      newest: msgs[0]?.publishedAt ?? null,
      ...(keepHtml ? { html } : {}),
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message.slice(0, 160) : "خطای ناشناخته در اتصال به تلگرام" };
  }
}

/** خواندن همهٔ کانال‌ها از دیتابیس؛ اگر جدول خالی باشد با SEED_CHANNELS بذر می‌شود */
export async function getAllTelegramChannels() {
  let rows = await db.telegramChannel.findMany({ orderBy: { createdAt: "asc" } });
  if (rows.length === 0) {
    await db.telegramChannel.createMany({
      data: SEED_CHANNELS.map((c) => ({
        id: c.username.toLowerCase(),
        name: c.name,
        category: c.category,
        language: c.language,
        country: c.country,
        addedBy: "seed",
      })),
    });
    rows = await db.telegramChannel.findMany({ orderBy: { createdAt: "asc" } });
  }
  return rows;
}

/** کانال‌های فعال به فرمت TelegramChannel — برای چرخهٔ refresh */
export async function getActiveTelegramChannels(category?: string, lang?: string): Promise<TelegramChannel[]> {
  const rows = await getAllTelegramChannels();
  return rows
    .filter((r) => r.enabled)
    .filter((r) => (category ? r.category === category : true))
    .filter((r) => (lang && lang !== "all" ? r.language === lang : true))
    .map((r) => ({
      username: r.id,
      name: r.name,
      category: r.category as CategoryId,
      language: r.language === "en" ? "en" : "fa",
      country: r.country,
    }));
}

/**
 * افزودن کانال توسط ادمین: پروب زنده → ذخیره در دیتابیس → seed فوری مقالات همین الان
 * (تا بدون انتظار برای چرخهٔ ۱۰ دقیقه‌ای، خبرها همان لحظه در سایت بیاید)
 */
export async function addTelegramChannel(opts: {
  username: string; // یوزرنیم نرمال‌شده
  name?: string;
  category: CategoryId;
  country?: string;
}): Promise<
  | { ok: true; channel: { id: string; name: string; category: string; subs: string | null; articles: number } }
  | { ok: false; error: string }
> {
  const { username, category } = opts;
  const probe = await probeTelegramChannel(username, true);
  if (!probe.ok) return { ok: false, error: probe.error ?? "کانال قابل خواندن نیست" };

  const name = (opts.name?.trim() || probe.title || username).slice(0, 120);
  const channel = await db.telegramChannel.upsert({
    where: { id: username },
    create: {
      id: username,
      name,
      category,
      language: "fa",
      country: opts.country?.slice(0, 40) || "iran",
      addedBy: "admin",
      subs: probe.subs ?? null,
    },
    update: { name, category, enabled: true, subs: probe.subs ?? null },
  });

  // seed فوری مقالات از HTMLای که همین حالا گرفتیم
  const messages = probe.html ? parseTelegramPreview(probe.html, username) : [];
  if (messages.length > 0) {
    const rows = messages.map((m) => {
      const { title, description } = makeTitle(m.text);
      return {
        title,
        description,
        url: m.url,
        imageUrl: null,
        source: channel.name,
        sourceId: `tg-${username}`,
        category,
        language: channel.language,
        country: channel.country,
        publishedAt: m.publishedAt,
      };
    }).filter((r) => r.title && !isLowValueNews(r.title, r.description));
    if (rows.length > 0) await upsertArticles(rows);
    await upsertSourceStatus(
      { id: `tg-${username}`, name: channel.name, url: `https://t.me/s/${username}`, category, language: channel.language },
      "ok",
      rows.length,
    );
    await db.telegramChannel.update({
      where: { id: username },
      data: { lastFetchedAt: new Date(), lastStatus: "ok", lastCount: rows.length },
    });
  }

  return {
    ok: true,
    channel: { id: username, name: channel.name, category, subs: probe.subs ?? null, articles: messages.length },
  };
}

// ---------------------------------------------------------------------------
// ------------------------- چرخهٔ جمع‌آوری خبر -------------------------------
// ---------------------------------------------------------------------------

async function fetchChannel(ch: TelegramChannel): Promise<FetchResult> {
  const sourceId = `tg-${ch.username}`;
  const channelUrl = `https://t.me/s/${ch.username}`;
  try {
    const html = await fetchPreviewHtml(ch.username);
    const messages = parseTelegramPreview(html, ch.username);
    if (messages.length === 0) {
      // صفحه ۲۰۰ بود ولی پیامی پارس نشد → تغییر ساختار یا کانال بدون پیش‌نمایش عمومی
      console.warn(`[telegram] ${ch.username}: no messages parsed (HTML structure changed or preview disabled)`);
      await upsertSourceStatus(
        { id: sourceId, name: ch.name, url: channelUrl, category: ch.category, language: ch.language },
        "error",
        0,
        "no messages parsed",
      );
      await db.telegramChannel.update({
        where: { id: ch.username },
        data: { lastFetchedAt: new Date(), lastStatus: "error", lastCount: 0 },
      }).catch(() => undefined);
      return { feedId: sourceId, status: "error", count: 0, error: "no messages parsed" };
    }

    const rows = messages.map((m) => {
      const { title, description } = makeTitle(m.text);
      return {
        title,
        description,
        url: m.url,
        imageUrl: null,
        source: ch.name,
        sourceId,
        category: ch.category,
        language: ch.language,
        country: ch.country,
        publishedAt: m.publishedAt,
      };
    }).filter((r) => r.title && !isLowValueNews(r.title, r.description));
    if (rows.length === 0) {
      await upsertSourceStatus(
        { id: sourceId, name: ch.name, url: channelUrl, category: ch.category, language: ch.language },
        "ok",
        0,
      );
      return { feedId: sourceId, status: "ok", count: 0 };
    }
    await upsertArticles(rows);
    await upsertSourceStatus(
      { id: sourceId, name: ch.name, url: channelUrl, category: ch.category, language: ch.language },
      "ok",
      rows.length,
    );
    await db.telegramChannel.update({
      where: { id: ch.username },
      data: { lastFetchedAt: new Date(), lastStatus: "ok", lastCount: rows.length },
    }).catch(() => undefined);
    return { feedId: sourceId, status: "ok", count: rows.length };
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 200) : "unknown error";
    console.warn(`[telegram] ${ch.username}: ${message}`);
    await upsertSourceStatus(
      { id: sourceId, name: ch.name, url: channelUrl, category: ch.category, language: ch.language },
      "error",
      0,
      message,
    );
    await db.telegramChannel.update({
      where: { id: ch.username },
      data: { lastFetchedAt: new Date(), lastStatus: "error", lastCount: 0 },
    }).catch(() => undefined);
    return { feedId: sourceId, status: "error", count: 0, error: message };
  }
}

/**
 * جمع‌آوری کانال‌های داده‌شده — ترتیبی (با مکث کوتاه بین کانال‌ها برای جلوگیری از ریت‌لیمیت).
 * خطای هر کانال فقط همان کانال را error می‌کند؛ هرگز throw نمی‌کند.
 */
export async function refreshTelegramChannels(channels: TelegramChannel[]): Promise<FetchResult[]> {
  const results: FetchResult[] = [];
  for (let i = 0; i < channels.length; i++) {
    results.push(await fetchChannel(channels[i]));
    if (i < channels.length - 1) await sleep(800);
  }
  return results;
}
