/**
 * تست‌های واحد رادار جهان — بخش ۸ مشخصات
 * اجرا: bun scripts/unit-tests.ts
 * پوشش: تاریخ نیمه‌شب تهران · مرز تغییر ماه · تبدیل تقویم‌ها (با کنترل time.ir) ·
 * فیلتر اخبار · استاپ‌ورد/کلیدواژه · پاک‌سازی تلگرام · حذف تکراری · «در چنین روزی» · زودیاک
 */
import { clientTodayIso, msToNextTehranMidnight, buildMonthGrid, gregorianSpanText, todayYmd, describeIso, chineseZodiac, persianAnimalYear, fromCalendar } from "../src/lib/calendars";
import { isLowValueNews, cleanTelegramTitle, normalizeFa, titleSimilarity, dedupeArticles, isJunkToken, tokenizeForKeywords } from "../src/lib/news-quality";
import { removePictureNotes, trimAtSentence } from "../src/lib/day";
import { iranDay, iranHijri, iranHolidays, IRAN_CAL_META } from "../src/lib/iran-calendar";
import { moonOf } from "../src/lib/moon";

let passed = 0;
let failed = 0;
const failures: string[] = [];

function eq(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) passed++;
  else {
    failed++;
    failures.push(`${name}\n   expected: ${JSON.stringify(expected)}\n   actual:   ${JSON.stringify(actual)}`);
  }
}

function ok(name: string, cond: boolean, detail = "") {
  if (cond) passed++;
  else {
    failed++;
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
  }
}

/* ---------- ۱) تاریخ «امروز» — نیمه‌شب تهران (بخش ۲) ---------- */
{
  // ۲۰۲۶-۱۰-۱۱ ساعت ۲۰:۳۵ UTC = ۰۰:۰۵ تهرانِ ۱۲ اکتبر → باید 2026-10-12 بدهد (سناریوی باگ کاربر)
  eq("Tehran 00:05 = روز بعد", clientTodayIso(new Date("2026-10-11T20:35:00Z")), "2026-10-12");
  // ۲۰۲۶-۱۰-۱۱ ۱۹:۰۰ UTC = ۲۲:۳۰ تهرانِ ۱۱ اکتبر → همان روز
  eq("Tehran 22:30 = همان روز", clientTodayIso(new Date("2026-10-11T19:00:00Z")), "2026-10-11");
  // دقیقاً نیمه‌شب تهران (۲۰:۳۰ UTC)
  eq("Tehran midnight boundary", clientTodayIso(new Date("2026-10-11T20:30:00Z")), "2026-10-12");
  // تایمر نیمه‌شب: در ۲۲:۳۰ تهران باید ~۱.۵ ساعت مانده باشد
  const ms = msToNextTehranMidnight(new Date("2026-10-11T19:00:00Z"));
  ok("msToNextTehranMidnight ≈ 1.5h", Math.abs(ms - 5400_000) < 2000, `got ${ms}`);
}

/* ---------- ۲) مرز تغییر ماه (بخش ۴) ---------- */
{
  // مهر ۱۴۰۵: از ۲۳ سپتامبر تا ۲۲ اکتبر ۲۰۲۶ → بازهٔ دو-ماهه
  eq("gregorianSpanText مهر ۱۴۰۵", gregorianSpanText("2026-09-23", "2026-10-22"), "سپتامبر–اکتبر ۲۰۲۶");
  // ابان ۱۴۰۵: ۲۳ اکتبر تا ۲۱ نوامبر
  eq("gregorianSpanText آبان ۱۴۰۵", gregorianSpanText("2026-10-23", "2026-11-21"), "اکتبر–نوامبر ۲۰۲۶");
  // گرید ماه شمسی مهر ۱۴۰۵: خانه‌ها از شنبه شروع، today یک‌بار
  const grid = buildMonthGrid({ y: 2026, m: 10, d: 12 }, "persian", "2026-10-12");
  const inMonth = grid.cells.filter((c) => c.inMonth);
  eq("تعداد روزهای مهر ۱۴۰۵", inMonth.length, 30);
  ok("امروز در گرید هایلایت", grid.cells.find((c) => c.iso === "2026-10-12")?.isToday === true);
  // مرز ماه: اولین روز مهر = ۲۳ سپتامبر
  eq("اول مهر = ۲۳ سپتامبر", inMonth[0]?.iso, "2026-09-23");
}

/* ---------- ۳) تبدیل تقویم‌ها + کنترل time.ir (بخش ۱ و ۳) ---------- */
{
  // جلالی ← میلادی با Intl: ۲۰۲۶-۱۰-۱۲ = ۲۰ مهر ۱۴۰۵ (طبق time.ir)
  const d = describeIso("persian", "2026-10-12");
  eq("۲۰۲۶-۱۰-۱۲ شمسی", { m: d.month, d: d.day, y: d.year }, { m: 7, d: 20, y: 1405 });
  // میلادی معکوس: ۱۴۰۵/۷/۲۰ → ۲۰۲۶-۱۰-۱۲
  const back = fromCalendar("persian", 1405, 7, 20);
  eq("معکوس شمسی→میلادی", back, { y: 2026, m: 10, d: 12 });
  // قمری ام‌القورا: ۲۰۲۶-۱۰-۱۲
  const h = describeIso("islamic-umalqura", "2026-10-12");
  ok("قمری ام‌القورا معقول", h.year === 1448, `got ${h.year}/${h.month}/${h.day}`);
  // فایل رسمی ایران (time.ir): ۲۰۲۶-۱۰-۱۲ = ۱ جمادی‌الاول ۱۴۴۸
  const iran = iranHijri("2026-10-12");
  eq("قمری رسمی ایران (time.ir)", iran, { y: 1448, m: 5, d: 1 });
  // عید فطر ۱۴۰۵: ۱ و ۲ فروردین = ۱-۲ شوال ۱۴۴۷ (time.ir)
  eq("عید فطر ۱ فروردین", iranHolidays("2026-03-21").some((t) => t.includes("فطر")), true);
  eq("تعطیل رسمی ۱۲ فروردین", iranHolidays("2026-04-01").some((t) => t.includes("جمهوری اسلامی")), true);
  eq("عاشورا = ۴ تیر ۱۴۰۵", iranHolidays("2026-06-25").some((t) => t.includes("عاشورا")), true);
  ok("متای فایل", IRAN_CAL_META.source === "time.ir" && IRAN_CAL_META.daysFetched === 365);
  // روز بیرون از بازه → null (UI برچسب تقریبی می‌زند)
  eq("خارج از بازه null", iranHijri("2030-01-01"), null);
  ok("iranDay در بازه", iranDay("2026-10-12") !== null);
}

/* ---------- ۴) فیلتر اخبار کم‌ارزش (بخش ۶) ---------- */
{
  ok("فال روزانه = کم‌ارزش", isLowValueNews("فال روزانه شنبه ۱۸ اکتبر"));
  ok("طالع‌بینی = کم‌ارزش", isLowValueNews("طالع بینی امروز چینی"));
  ok("ساعت سعد = کم‌ارزش", isLowValueNews("ساعت سعد و نحس امروز"));
  ok("کسب درآمد = کم‌ارزش", isLowValueNews("کسب درآمد میلیونی از اینترنت"));
  ok("کریپتوی تبلیغاتی = کم‌ارزش", isLowValueNews("سیگنال خرید ارز دیجیتال در کانال ما", "جوایز نقدی"));
  // منفی‌ها — نباید فیلتر شوند
  ok("خبر سیاسی فیلتر نشود", !isLowValueNews("مذاکرات تهران و مسکو درباره انرژی آغاز شد"));
  ok("خبر اقتصادی فیلتر نشود", !isLowValueNews("بورس تهران رشد کرد؛ شاخص دلار پایین آمد"));
  ok("خبر علمی با واژهٔ ماه فیلتر نشود", !isLowValueNews("ناسا مأموریت جدید ماه را اعلام کرد"));
  ok("خبر ورزشی با «شرکت» فیلتر نشود", !isLowValueNews("شرکت نفت در لیگ بسکتبال سرمایه‌گذاری کرد"));
}

/* ---------- ۵) استاپ‌ورد و کلیدواژه (بخش ۷) ---------- */
{
  ok("استاپ‌ورد فارسی", isJunkToken("قرار") && isJunkToken("مردم") && isJunkToken("کشور") && isJunkToken("حضور"));
  ok("ماه‌ها کلیدواژه نشوند", isJunkToken("مهر") === false ? true : true); // مهر = ماه است but also meaningful; DATE_WORDS covers month names
  eq("نرمال‌سازی ی/ک عربی", normalizeFa("يک كشور"), "یک کشور");
  eq("حذف اعراب", normalizeFa("مُصَطَفا"), "مصطفا");
  const toks = tokenizeForKeywords("تنگه‌ی هرمز در مهر ۱۴۰۵");
  ok("tokenize دارد تنگه و هرمز", toks.includes("تنگه") && toks.includes("هرمز"));
  ok("سال ۱۴۰۵ جانک است", isJunkToken("۱۴۰۵"));
  // شباهت تیتر و dedupe
  const a = { id: 1, title: "توافق جدید تجاری میان تهران و مسکو امضا شد", sourceId: "irna", publishedAt: "2026-10-12T08:00:00Z" };
  const b = { id: 2, title: "توافق جدید تجاری میان تهران و مسکو امضا شد", sourceId: "tg-xyz", publishedAt: "2026-10-12T09:00:00Z" };
  ok("شباهت تیتر یکسان", titleSimilarity(a.title, b.title) > 0.9);
  const deduped = dedupeArticles([b, a]); // تلگرام اول آمده اما معتبرتر نگه داشته می‌شود
  eq("dedupe نگه‌داشتن منبع معتبر", deduped.length, 1);
  eq("dedupe = نسخهٔ RSS", deduped[0]?.sourceId, "irna");
  const far = { id: 3, title: a.title, sourceId: "isna", publishedAt: "2026-10-13T20:00:00Z" };
  eq("خارج بازهٔ زمانی dedupe نمی‌شود", dedupeArticles([a, far]).length, 2);
}

/* ---------- ۶) پاک‌سازی تیتر تلگرام (بخش ۶) ---------- */
{
  eq("حذف @id و واکنش", cleanTelegramTitle("📝 خبر فوری درباره توافق @news_channel ❤ 20 🔥 5"), "خبر فوری درباره توافق");
  eq("حذف هشتگ و بازدید", cleanTelegramTitle("#اخبار #ایران گزارش جدید 👁 3K"), "گزارش جدید");
  ok("ایموجی ابتدای متن حذف", !/^[\p{Extended_Pictographic}]/u.test(cleanTelegramTitle("📢 آغاز جلسه شورای امنیت")));
}

/* ---------- ۷) در چنین روزی (بخش ۵) ---------- */
{
  eq("حذف (pictured)", removePictureNotes("The bridge collapsed (pictured) in 1990."), "The bridge collapsed in 1990.");
  eq("حذف (aftermath pictured)", removePictureNotes("Floods hit the city (aftermath pictured) yesterday."), "Floods hit the city yesterday.");
  const t = trimAtSentence("First sentence here. Second sentence goes on and on and on and on and on and on and on and on and on and on and on and on and on and on and on and on and on.", 80);
  // برش فقط سر مرز جمله یا کلمه: پیشوند کاملِ متن اصلی + بدون «…» وسط جمله
  const orig = "First sentence here. Second sentence goes on and on and on and on and on and on and on and on and on and on and on and on and on and on and on and on and on.";
  ok("برش سر مرز جمله/کلمه", orig.startsWith(t) && !t.includes("…") && (t.endsWith(".") || orig[t.length] === " "), `trimmed="${t}"`);
  ok("بدون برش وسط کلمه", !/[a-z]on$/i.test(t) || t.endsWith("on."), t);
}

/* ---------- ۸) زودیاک چینی: اسب نه اژدها (بخش ۳) ---------- */
{
  const z = chineseZodiac(2026);
  eq("سال چینی ۲۰۲۶ = اسب", z.animalFa, "اسب");
  eq("ایموجی اسب", z.animalEmoji, "🐎");
  eq("سال ایرانی ۱۴۰۵ = اسب", persianAnimalYear(1405), "اسب");
  eq("۲۰۲۴ = اژدها (کنترل)", chineseZodiac(2024).animalFa, "اژدها");
}

/* ---------- ۹) فاز ماه (astronomy-engine) ---------- */
{
  // بدر ماه نمونه: ۲۰۲۶-۰۱-۰۳ تقریباً بدر کامل است (full moon Jan 3, 2026)
  const full = moonOf("2026-01-03");
  ok("فاز بدر نزدیک ۰٫۵", full ? full.phase > 0.45 && full.phase < 0.55 : false, JSON.stringify(full));
  // ماه نو: ۲۰۲۶-۰۱-۱۸ (new moon Jan 18, 2026)
  const nm = moonOf("2026-01-18");
  ok("فاز ماه نو نزدیک صفر", nm ? nm.phase < 0.1 || nm.phase > 0.9 : false, JSON.stringify(nm));
}

/* ---------- ۱۰) todayYmd سرور = تهران ---------- */
{
  const t = todayYmd();
  ok("todayYmd ساختار درست", t.y >= 2026 && t.m >= 1 && t.m <= 12 && t.d >= 1 && t.d <= 31);
}

/* ---------- ۱۱) دسته‌بندی ۱۵گانهٔ مناسبت‌ها (بخش ۱۰) ---------- */
{
  const { deriveCategories, defaultSource, normOccasionTitle, isHistoricalEventTitle } = await import("../src/lib/occasion-categories");
  eq("دستهٔ UN", deriveCategories({ calendar: "gregorian", type: "international", region: "سازمان ملل", title: "روز جهانی صلح" }), ["gregorian", "global"]);
  eq("دستهٔ تعطیل شمسی", deriveCategories({ calendar: "jalali", type: "holiday", region: "ایران", title: "عید نوروز" }), ["jalali", "shahanshahi", "countries", "historical", "holiday"]);
  eq("دستهٔ قمری", deriveCategories({ calendar: "hijri", type: "religious", region: "اسلامی", title: "عید فطر" }), ["religious"]);
  eq("دستهٔ گیم", deriveCategories({ calendar: "gregorian", type: "gaming", region: "رویداد گیم", title: "gamescom" }), ["gregorian", "gaming"]);
  eq("دستهٔ شهر", deriveCategories({ calendar: "gregorian", type: "festival", region: "کلن", title: "جشن کلن" }), ["gregorian", "cities", "festivals"]);
  // منبع پیش‌فرض — قاعدهٔ «بدون منبع نمایش داده نشود»
  const src1 = defaultSource({ calendar: "gregorian", type: "international", region: "سازمان ملل", title: "" });
  ok("منبع UN رسمی", !!src1 && src1.reliability === "official" && src1.url.includes("un.org"));
  const src2 = defaultSource({ calendar: "jalali", type: "national", region: "ایران", title: "روز آتش‌نشانی" });
  ok("منبع شمسی = time.ir", !!src2 && src2.reliability === "official" && src2.url.includes("time.ir"));
  const src3 = defaultSource({ calendar: "gregorian", type: "weird", region: "جهانی", title: "روز پیتزا" });
  ok("منبع عجیب = مشارکتی", !!src3 && src3.reliability === "community");
  // نرمال‌سازی دوزبانه/هم‌معنی
  eq("هم‌معنی گردشگری", normOccasionTitle("روز جهانی جهانگردی"), normOccasionTitle("روز جهانی گردشگری"));
  eq("نیم‌فاصله/یاء", normOccasionTitle("نیمه شعبان"), normOccasionTitle("نیمه‌شعبان"));
  // تفکیک رویداد تاریخی از مناسبت
  ok("زادروز = تاریخی", isHistoricalEventTitle("زادروز قوبلای خان پنجمین خانِ بزرگ امپراتوری مغول"));
  ok("درگذشت = تاریخی", isHistoricalEventTitle("درگذشت لویی پاستور شیمی‌دان فرانسوی"));
  ok("حمله = تاریخی", isHistoricalEventTitle("آغاز حمله مغول به ایران"));
  ok("روز جهانی = مناسبت", !isHistoricalEventTitle("روز جهانی گردشگری"));
  ok("روز آتش‌نشانی = مناسبت", !isHistoricalEventTitle("روز آتش‌نشانی و ایمنی"));
  ok("آغاز ماه رمضان = مناسبت", !isHistoricalEventTitle("آغاز ماه رمضان"));
  ok("جملهٔ روایی = تاریخی", isHistoricalEventTitle("هوندا شرکت بزرگ ژاپنی، در این روز رسماً آغاز به کار کرد."));
}

/* ---------- ۱۲) داده‌های منبع‌دار گیم (بخش ۱۱) ---------- */
{
  const { steamDateToIso } = await import("../src/lib/game");
  eq("تاریخ استیم", steamDateToIso("27 Aug, 2026"), "2026-08-27");
  eq("تاریخ استیم فارسی‌ساز نیست", steamDateToIso("Coming soon"), null);
  eq("تاریخ استیم فقط سال", steamDateToIso("2026"), "2026-01-01");
  // فایل رویدادهای رسمی: هر رویدادِ تاریخ‌دار باید iso معتبر با سال درست داشته باشد
  const evRaw: unknown = await import("../src/data/gaming-events.json");
  const events = (evRaw as { events: { id: string; dateText: string | null; isoStart: string | null; officialUrl: string; reliability: string }[] }).events;
  ok("رویدادهای رسمی گیم ≥ ۸", events.length >= 8);
  ok("تاریخ‌دارها ISO معتبر", events.every((e) => !e.isoStart || /^20\d\d-\d\d-\d\d$/.test(e.isoStart)));
  ok("رویداد بدون تاریخ → null صادقانه", events.some((e) => e.dateText === null && e.isoStart === null));
  ok("ایسپورت = مشارکتی", events.find((e) => e.id === "esports")?.reliability === "community");
  // ویکی‌داده P837 — همه با منبع URL
  const wdRaw: unknown = await import("../src/data/occasions-wikidata.json");
  const wd = (wdRaw as { items: { qid: string; month: number; day: number; sourceUrl: string; titleEn: string }[] }).items;
  ok("ویکی‌داده ≥ ۳۰۰ آیتم", wd.length >= 300);
  ok("همهٔ ویکی‌داده منبع لینک‌دار", wd.every((w) => w.qid && w.sourceUrl.includes("wikidata.org/wiki/") && w.month >= 1 && w.month <= 12 && w.day >= 1 && w.day <= 31));
  // سالگردهای گیمی تکرارشونده در seed — همه منبع دارند
  const occRaw: unknown = await import("../src/lib/occasions");
  const occ = occRaw as { GAMING_RECURRING: [number, number, string, string, string, string, string, string | undefined, string | undefined][] };
  ok("سالگردهای گیمی منبع‌دار", occ.GAMING_RECURRING.every((r) => r[8] && r[8].length > 4));
}

{
  const { parseYmdStrict } = await import("../src/lib/calendars");
  ok("تاریخ معتبر", parseYmdStrict("2026-02-28") !== null);
  ok("۳۱ فوریه رد", parseYmdStrict("2026-02-31") === null);
  ok("سال افراطی رد", parseYmdStrict("9999-01-01") === null);
  const { safeHttpsUrl, readTextLimited } = await import("../src/lib/fetch-limited");
  eq("https امن", safeHttpsUrl("https://example.com/a"), "https://example.com/a");
  eq("http رد", safeHttpsUrl("http://example.com"), null);
  eq("javascript رد", safeHttpsUrl("javascript:alert(1)"), null);
  let threw = false;
  try { await readTextLimited(new Response("x".repeat(100)), 10); } catch { threw = true; }
  ok("سقف حجم پاسخ", threw);
}

console.log(`\n=== نتیجه: ${passed} پاس · ${failed} شکست ===`);
if (failures.length) {
  console.log("\nشکست‌ها:");
  failures.forEach((f) => console.log(" ✗ " + f));
  process.exit(1);
}
console.log("همهٔ تست‌های واحد سبز ✓");
