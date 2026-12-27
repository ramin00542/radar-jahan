/**
 * کیفیت اخبار — بخش ۶ و ۷ مشخصات:
 *  1) فیلتر محتوای کم‌ارزش (فال/طالع‌بینی/ساعات سعد و نحس/تبلیغ/کسب‌درآمد/کریپتوی تبلیغاتی)
 *     — این‌ها هرگز ذخیره نمی‌شوند و هرگز وارد نوار «فوری» نمی‌شوند
 *  2) پاک‌سازی تیتر تلگرام (امضا، @id، شمارندهٔ واکنش، هشتگ، ایموجی اضافی، «📝 …»)
 *  3) نرمال‌سازی فارسی (ی/ک عربی، اعراب، کشیده، ZWNJ)
 *  4) حذف خبر تکراری بین منابع (شباهت تیتر + بازهٔ زمانی)
 *  5) کلیدواژه‌ها: استاپ‌ورد کامل + حذف تاریخ/ماه/نام منبع + bigram
 * تست واحد: scripts/unit-tests.ts
 */

/* ----------------------------- نرمال‌سازی فارسی ----------------------------- */

/** نرمال‌سازی متن فارسی برای مقایسه: ی/ک عربی→فارسی، حذف اعراب/تشدید/کشیده، یکسان‌سازی ZWNJ و ارقام عربی */
export function normalizeFa(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670]/g, "") // اعراب و تنوین
    .replace(/\u0640/g, "") // کشیده (تطویل)
    .replace(/[يى]/g, "ی")
    .replace(/[كک]/g, "ک")
    .replace(/[ۀة]/g, "ه")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/\u200c/g, " ") // نیم‌فاصله → فاصله برای مقایسه (در نمایش دست نمی‌زنیم)
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/\s+/g, " ")
    .trim();
}

/* ------------------------- فیلتر محتوای کم‌ارزش ------------------------- */

/**
 * الگوهای کم‌ارزش — محافظه‌کارانه: فقط ترکیب‌های صریح (نه هر خبری که واژهٔ «تبلیغ»
 * را دربارهٔ صنعت تبلیغات دارد). الگوها هم با normalizeFa یکسان‌سازی می‌شوند
 * تا با متنِ نرمال‌شده مطابق باشند (مثلاً آ→ا در «درآمد→درامد»).
 */
const LOW_VALUE_RAW: string[] = [
  "فال (روزانه|امروز|روز|شنبه|یکشنبه|دوشنبه|سه.?شنبه|چهارشنبه|پنج.?شنبه|جمعه)",
  "فال و طالع|طالع بینی|طالع‌بینی",
  "ساعت سعد|ساعت نحس|ساعات سعد",
  "حکایت ستاره|ستاره‌شناسی شخصی",
  "(کسب درامد|درامد دلاری|درامد میلیونی|کلیک کنید و پول)",
  "(کد تخفیف|تخفیف ویژه|حراج ویژه|خرید با تخفیف|اپلیکیشن ما را نصب)",
  "(سیگنال (ارز|کریپتو|خرید)|پامپ|کانال واتساپ|آیدی تلگرام ما)",
  "(قرعه.?کشی|جوایز نقدی|ثبت نام رایگان وبینار)",
];
const LOW_VALUE_PATTERNS: RegExp[] = LOW_VALUE_RAW.map((s) => new RegExp(normalizeFa(s)));

/** true = این مطلب کم‌ارزش است و نباید ذخیره/نمایش شود (به‌ویژه در نوار «فوری») */
export function isLowValueNews(title: string, description?: string | null): boolean {
  const t = normalizeFa(title);
  const d = description ? normalizeFa(description).slice(0, 200) : "";
  const text = `${t} ${d}`;
  return LOW_VALUE_PATTERNS.some((re) => re.test(text));
}

/* --------------------------- پاک‌سازی تیتر تلگرام --------------------------- */

const LEADING_EMOJI_RE =
  /^[\p{Extended_Pictographic}\u200c\u200d\uFE0F\u20E3\s#*_~`|•▪️●▶️⬅️➡️🆕📢📣📝🖊️🖊✍️❗️⚠️‼️⁉️➰➿✅☑️✔️ 🔰⭐️🌟✨💥🔥⚡️]-*/u;

/**
 * پاک‌سازی تیتر/متن پیام تلگرام (بخش ۶ مشخصات):
 *  - امضا و شناسهٔ کانال: «@id»، «🔗 t.me/x»، «ارسال شده از …»
 *  - شمارندهٔ واکنش/بازدید: «❤ 20 🔥 5»، «👍 ۱.۲K»، «👁 3K»
 *  - هشتگ‌ها (#اخبار)، برچسب‌های گروهی (#channel@x)
 *  - ایموجی سرهمی ابتدای متن، «📝»، خطوط تبلیغاتی پایانی
 */
export function cleanTelegramTitle(text: string): string {
  let s = text;
  // علامت‌های جهت‌دهی و نویسه‌های نامرئی تلگرام (‎/‏/⠀)
  s = s.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u2800]/g, " ");
  // واکنش‌ها/بازدید: «❤ 20»، «🔥 1.2K»، «👍 ۳۵»، «👁‍🗨 3K views»، «💬 12»
  s = s.replace(/[\p{Extended_Pictographic}\uFE0F\u200d]\s*[۰-۹0-9][۰-۹0-9.,KMkG]*\s*(?:K|M|K|هزار|میلیون)?(?=\s|$)/gu, " ");
  s = s.replace(/\d+(?:[.,]\d+)?\s*(?:K|M)\s*(?:views|بازدید)/gi, " ");
  s = s.replace(/@\w+/g, " "); // @id
  s = s.replace(/(?:https?:\/\/)?t\.me\/\S+/gi, " "); // لینک کانال
  s = s.replace(/#[\w\u0600-\u06FF_]+/g, " "); // هشتگ
  s = s.replace(/(?:ارسال شده|فرستاده) از|فروارد از|بازنشر از/g, " ");
  s = s.replace(/📝/g, " "); // «📝 …»
  s = s.replace(/هفته نامه|روزنامه صما|ادامه در/g, " ");
  s = LEADING_EMOJI_RE.test(s) ? s.replace(LEADING_EMOJI_RE, "") : s; // ایموجی ابتدای متن
  s = s.replace(/\*|_|~|`|#\s*$/g, " "); // قالب‌بندی باقی‌مانده تلگرام
  s = s.replace(/\s+/g, " ").trim();
  // «…» یا «...» ابتدای/انتهای بی‌مورد و نقطه‌چین‌های تکراری
  s = s.replace(/^[.…،,\-–—\s]+|[.…،,\-–—\s]+$/g, "");
  return s.trim();
}

/* ------------------------------ حذف تکراری‌ها ------------------------------ */

export interface DedupableArticle {
  id: number | string;
  title: string;
  sourceId: string;
  publishedAt: string | Date;
}

function titleTokens(title: string): Set<string> {
  const norm = normalizeFa(title)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ");
  return new Set(norm.split(/\s+/).filter((w) => w.length >= 2));
}

/** شباهت ژاکارد توکن‌های دو تیتر (۰ تا ۱) */
export function titleSimilarity(a: string, b: string): number {
  const A = titleTokens(a);
  const B = titleTokens(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

const SIMILARITY_THRESHOLD = 0.55; // بالای این = همان خبر
const TIME_WINDOW_MS = 8 * 3600_000; // بازهٔ زمانی ۸ ساعته

/** اولویت منبع: خبرگزاری/RSS بر تلگرام مقدم است (تلگرام = «تأییدنشده») */
function sourceRank(sourceId: string): number {
  return sourceId?.startsWith("tg-") ? 1 : 0;
}

/**
 * حذف خبر تکراری از یک فهرست مرتب (جدید→قدیم):
 * همان ماجرا از چند منبع (سایت + کانال تلگرام) فقط یک‌بار؛
 * ملاک: شباهت تیتر ≥ ۰٫۵۵ و فاصلهٔ انتشار ≤ ۸ ساعت. نگه‌داشته‌شده = منبع معتبرتر/زودتر.
 */
export function dedupeArticles<T extends DedupableArticle>(articles: T[]): T[] {
  const kept: T[] = [];
  for (const a of articles) {
    const tA = new Date(a.publishedAt).getTime();
    let dup = false;
    for (const k of kept) {
      const tK = new Date(k.publishedAt).getTime();
      if (Math.abs(tA - tK) > TIME_WINDOW_MS) continue;
      if (titleSimilarity(a.title, k.title) >= SIMILARITY_THRESHOLD) {
        // اگر کاندید منبع معتبرتر است، جای نگه‌داشته‌شده را بگیر
        if (sourceRank(a.sourceId) < sourceRank(k.sourceId)) {
          kept.splice(kept.indexOf(k), 1, a);
        }
        dup = true;
        break;
      }
    }
    if (!dup) kept.push(a);
  }
  return kept;
}

/* ------------------------- کلیدواژه‌ها (بخش ۷) ------------------------- */

/** استاپ‌ورد کامل فارسی + انگلیسی پرکاربرد (برای ابر کلیدواژه‌ها) */
export const STOPWORDS_FA = new Set([
  // حروف و نقش‌نماها
  "و", "در", "به", "از", "که", "با", "را", "این", "برای", "است", "شد", "های", "می", "بر", "تا", "یک", "هم", "اما", "یا",
  "او", "ما", "شما", "آن", "بود", "کرد", "خود", "هر", "اگر", "شود", "کند", "نیز", "دارد", "شده", "کرده", "باید", "پس",
  "دو", "چه", "بی", "بین", "همه", "خبر", "اعلام", "درباره", "چند", "نمی", "بعد", "قبل", "روی", "دیگر", "دربارهٔ", "وی",
  "آنها", "آن‌ها", "اینها", "این‌ها", "ها", "هایی", "ای", "هایی", "نیز", "چون", "چرا", "چگونه", "کدام", "همچنین", "بنابراین",
  "قرار", "جدید", "مردم", "کشور", "حضور", "انتشار", "مجموعه", "شرکت", "گزارش", "مقام", "مقامات", "بر اساس", "درباره",
  "طی", "روی", "سوی", "کنار", "برابر", "علت", "دلیل", "بار", "بارها", "کنون", "اکنون", "همیشه", "شاید", "حتما", "خیلی",
  "بسیار", "کمی", "کل", "تمام", "جای", "جا", "راه", "روی", "اول", "آخر", "قبلی", "بعدی", "تازه", "همان", "چنین", "چیز",
  "کسی", "چیزی", "جایی", "جمع", "طبق", "مورد", "طرف", "نظر", "علیه", "مورد", "بین", "دنبال", "مثل", "مانند", "برای",
  "روز", "روزها", "سال", "سالها", "هفته", "ماه", "ساعت", "دقیقه", "شب", "صبح", "امروز", "دیروز", "فردا", "شاید",
  "گفت", "گوید", "گفته", "کردن", "شدن", "داشتن", "دادن", "آمدن", "رفتن", "دیدن", "داد", "دهد", "داشت", "داشته",
  // ارقام حرفی و عناوین عمومی
  "میلادی", "شمسی", "قمری", "بین الملل", "بین‌المللی", "جهانی", "ملی", "عمومی",
  // انگلیسی پرکاربرد
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with", "at", "by", "from", "as", "is", "are", "was",
  "were", "be", "been", "it", "its", "this", "that", "these", "those", "after", "over", "new", "how", "what", "why",
  "who", "says", "say", "said", "will", "has", "have", "had", "not", "but", "his", "her", "their", "our", "you",
  "your", "about", "into", "up", "out", "more", "than", "first", "one", "two", "can", "could", "may", "might", "just",
  "now", "get", "gets", "vs", "amid", "us", "uk", "de", "la", "el", "le", "here", "all", "best", "top", "week",
  "year", "day", "live", "review", "how",
]);

/** واژه‌های تاریخ/ماه/تقویم که در ابر کلیدواژه معنای خبری ندارند */
export const DATE_WORDS = new Set([
  // ماه‌های شمسی
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
  // ماه‌های میلادی فارسی
  "ژانویه", "فوریه", "مارس", "آوریل", "مه", "ژوئن", "ژوئیه", "اوت", "سپتامبر", "اکتبر", "نوامبر", "دسامبر",
  // ماه‌های قمری
  "محرم", "صفر", "ربیع‌الاول", "ربیع‌الثانی", "جمادی‌الاول", "جمادی‌الثانی", "رجب", "شعبان", "رمضان", "شوال", "ذی‌القعده", "ذی‌الحجه",
  // سال‌های رایج (شمسی/میلادی/قمری) و اعداد
  "۱۴۰۵", "۱۴۰۴", "۲۰۲۶", "۲۰۲۷", "۱۴۴۸", "۱۴۴۷", "1405", "1404", "2026", "2027", "1448", "1447",
]);

/** نام منبع‌ها و کانال‌ها (حروف کوچک، نرمال‌شده) که نباید کلیدواژه شوند */
export const SOURCE_NAMES = new Set([
  "irna", "isna", "mehr", "mehrnews", "ilna", "iribnews", "zoomit", "digiato", "gamefa", "vigiatonet", "varzesh3",
  "khabaronline", "hamshahri", "bartarinha", "mashreghnews", "bbc", "cnn", "reuters", "aljazeera", "guardian",
  "dw", "voa", "radiofarda", "iranintl", "telegraph", " nytimes", "nytimes", "techcrunch", "theverge", "polygon",
  "ign", "gamespot", "eurogamer", "pcgamer", "videogames", "گیمفا", "زومیت", "دیجیاتو", "ایسنا", "ایرنا", "مهر",
  "ایلنا", "خبرآنلاین", "همشهری", "برترین‌ها", "مشرق",
]);

/** متن یک تیتر را به توکن‌های قابل‌شماره‌شده تبدیل می‌کند (نرمال‌سازی کامل بخش ۷) */
export function tokenizeForKeywords(title: string): string[] {
  const norm = normalizeFa(title)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'’-]/gu, " ")
    .replace(/^['’-]+|['’-]+$/g, "");
  return norm.split(/\s+/).filter(Boolean);
}

/** آیا توکن باید حذف شود؟ (استاپ‌ورد/تاریخ/منبع/لاتین بی‌معنی/کوتاه) */
export function isJunkToken(w: string): boolean {
  if (!w || w.length < 3) return true;
  if (STOPWORDS_FA.has(w)) return true;
  if (DATE_WORDS.has(w)) return true;
  if (SOURCE_NAMES.has(w.trim())) return true;
  // لاتین بی‌معنی: ترکیب‌های کوتاه حروف انگلیسی بدون واجد نام‌خاص‌بودن (خودکار: طول ≤ 4 و بدون مصوت دوم؟)
  // محافظه‌کار: لاتین‌های کوتاه ≤ 3 حرف حذف می‌شوند؛ بقیه به شمارش می‌آیند (اسامی برند مهم‌اند)
  if (/^[a-z]{1,3}$/.test(w)) return true;
  if (/^\d+$/.test(w)) return true;
  return false;
}
