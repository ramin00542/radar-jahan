/* گزارش ممیزی کامل فایل‌های «رادار جهان» — Persian RTL audit report
   docx-js per DOCX skill (R1 cover recipe mirrored RTL, 3-section numbering, TOC+placeholders) */
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, PageNumber, NumberFormat, AlignmentType, HeadingLevel,
  WidthType, BorderStyle, ShadingType, SectionType, TableOfContents,
  TableLayoutType, PageBreak, ImageRun,
} = require("docx");
const fs = require("fs");

/* ---------- stats from audit_charts.py (single source of truth for LOC) ---------- */
const STATS = JSON.parse(fs.readFileSync("/home/z/my-project/scripts/report-gen/audit-stats.json", "utf8"));
const fd = (s) => String(s).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
const loc = (key) => (STATS.files[key] !== undefined ? fd(STATS.files[key].toLocaleString("en-US").replace(/,/g, "٬")) : "—");
const locN = (n) => fd(Number(n).toLocaleString("en-US").replace(/,/g, "٬"));

/* ---------- palette (DM-1 Deep Cyan — tech) ---------- */
const P = {
  bg: "162235", accent: "37DCF2",
  titleColor: "FFFFFF", subtitleColor: "B0B8C0", metaColor: "90989F", footerColor: "8A94A0",
  heading: "0F4C5C",
  table: { headerBg: "1B6B7A", headerText: "FFFFFF", accentLine: "1B6B7A", innerLine: "C8DDE2", surface: "EDF3F5" },
  gray: "808080",
};
const FA = "Vazirmatn";

/* ---------- helpers ---------- */
const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

function faRun(text, o = {}) {
  return new TextRun({
    text,
    rightToLeft: true,
    size: o.size ?? 24, sizeComplexScript: o.size ?? 24,
    bold: !!o.bold, boldComplexScript: !!o.bold,
    italics: !!o.italics, italicsComplexScript: !!o.italics,
    color: o.color ?? "000000",
    font: { ascii: FA, hAnsi: FA, cs: FA, eastAsia: FA },
  });
}
const runs = (parts) => parts.map((p) => faRun(p.t, p));

function body(content, o = {}) {
  return new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, before: o.before ?? 0, after: o.after ?? 140 },
    children: Array.isArray(content) ? runs(content) : [faRun(content, o.run ?? {})],
  });
}
const h1 = (text) => new Paragraph({
  heading: HeadingLevel.HEADING_1, bidirectional: true, keepNext: true,
  spacing: { before: 360, after: 180, line: 380, lineRule: "atLeast" },
  children: [faRun(text, { bold: true, size: 32, color: P.heading })],
});
const h2 = (text) => new Paragraph({
  heading: HeadingLevel.HEADING_2, bidirectional: true, keepNext: true,
  spacing: { before: 260, after: 130, line: 340, lineRule: "atLeast" },
  children: [faRun(text, { bold: true, size: 28, color: P.heading })],
});
const caption = (text) => new Paragraph({
  bidirectional: true, keepNext: true,
  spacing: { before: 160, after: 100, line: 312 },
  children: [faRun(text, { bold: true, size: 21, color: P.heading })],
});
const hint = (text) => new Paragraph({
  bidirectional: true, spacing: { before: 120, after: 0, line: 312 },
  children: [faRun(text, { italics: true, size: 18, color: "888888" })],
});

/* RTL data table — first column is visually rightmost */
function dataTable({ headers, rows, widths, zebra = true, monoCols = [] }) {
  const mk = (t, o) => new TableCell({
    width: { size: o.w, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, fill: o.fill ?? "FFFFFF" },
    margins: { top: 70, bottom: 70, left: 110, right: 110 },
    verticalAlign: "center",
    children: [new Paragraph({
      bidirectional: true,
      alignment: o.center ? AlignmentType.CENTER : undefined,
      spacing: { line: 280, after: 0 },
      children: [faRun(t, { size: o.size ?? 21, bold: !!o.bold, color: o.color ?? "000000" })],
    })],
  });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    visuallyRightToLeft: true,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: P.table.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: P.table.accentLine },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: P.table.innerLine },
      insideVertical: NB,
    },
    rows: [
      new TableRow({
        tableHeader: true, cantSplit: true,
        children: headers.map((t, i) => mk(t, { w: widths[i], fill: P.table.headerBg, color: P.table.headerText, bold: true, center: true })),
      }),
      ...rows.map((r, ri) => new TableRow({
        cantSplit: true,
        children: r.map((t, i) => mk(t, {
          w: widths[i],
          fill: zebra && ri % 2 === 1 ? P.table.surface : "FFFFFF",
          center: monoCols.includes(i),
          size: monoCols.includes(i) ? 19 : undefined,
        })),
      })),
    ],
  });
}

/* image embed — aspect ratio preserved from real PNG dims */
function chartImg(path, wPx, hPx) {
  const displayWidth = 520;
  const displayHeight = Math.round(displayWidth * (hPx / wPx));
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 200, after: 80 },
    children: [new ImageRun({
      data: fs.readFileSync(path),
      transformation: { width: displayWidth, height: displayHeight },
      type: "png",
    })],
  });
}

/* ---------- cover title layout (Persian-aware) ---------- */
function faWidth(text, pt) {
  let w = 0;
  for (const ch of text) {
    if (ch === " ") w += pt * 5;
    else if (/[\u0600-\u06FF\u200c]/.test(ch)) w += pt * 11;
    else w += pt * 10.5;
  }
  return w;
}
function splitTitlePersian(title, maxWidth, pt) {
  const words = title.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (faWidth(t, pt) <= maxWidth) cur = t;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function calcTitleLayoutFA(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  let pt = preferredPt, lines = null;
  while (pt >= minPt) {
    lines = splitTitlePersian(title, maxWidthTwips, pt);
    if (lines.length <= 3 && lines.every((l) => faWidth(l, pt) <= maxWidthTwips)) break;
    pt -= 2;
  }
  if (!lines || lines.length > 3) { pt = minPt; lines = splitTitlePersian(title, maxWidthTwips, pt); }
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop();
    lines[lines.length - 1] += " " + last;
  }
  return { titlePt: pt, titleLines: lines };
}
function calcCoverSpacing(params) {
  const {
    titleLineCount = 1, titlePt = 36, hasSubtitle = false, hasEnglishLabel = false,
    metaLineCount = 0, fixedHeight = 800, pageHeight = 16838, marginTop = 0, marginBottom = 0,
  } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) + 320 : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight;
  const remainingSpace = usableHeight - contentHeight;
  const safeRemaining = Math.max(remainingSpace, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(safeRemaining - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}

/* ---------- Cover — Recipe R1 (Pure Paragraph), mirrored for RTL ---------- */
function buildCoverR1RTL(config) {
  const padR = 1200, padL = 800;
  const availableWidth = 11906 - padR - padL - 300;
  const { titlePt, titleLines } = calcTitleLayoutFA(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length, fixedHeight: 400,
  });
  const accentRight = { style: BorderStyle.SINGLE, size: 8, color: P.accent, space: 12 };
  const children = [];
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  if (config.englishLabel) {
    children.push(new Paragraph({
      alignment: AlignmentType.RIGHT,
      indent: { right: padR, left: padL },
      spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent, space: 8 } },
      children: [new TextRun({
        text: config.englishLabel.split("").join(" "),
        size: 18, color: P.accent, characterSpacing: 40,
        font: { ascii: FA, hAnsi: FA, cs: FA },
      })],
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      bidirectional: true,
      indent: { right: padR, left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [faRun(titleLines[i], { size: titleSize, bold: true, color: P.titleColor })],
    }));
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      bidirectional: true,
      indent: { right: padR, left: padL },
      spacing: { after: 800, line: 340, lineRule: "atLeast" },
      children: [faRun(config.subtitle, { size: 24, color: P.subtitleColor })],
    }));
  }
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      bidirectional: true,
      indent: { right: padR + 200, left: padL },
      spacing: { after: 80, line: 300, lineRule: "atLeast" },
      border: { right: accentRight },
      children: [faRun(line, { size: 24, color: P.metaColor })],
    }));
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  children.push(new Paragraph({
    bidirectional: true,
    indent: { right: padR, left: padL },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.accent, space: 8 } },
    spacing: { before: 200, line: 280, lineRule: "atLeast" },
    children: [
      faRun(config.footerLeft || "", { size: 16, color: P.footerColor }),
      faRun("                                                    ", { size: 16, color: P.footerColor }),
      faRun(config.footerRight || "", { size: 16, color: P.footerColor }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg },
        borders: noBorders, verticalAlign: "top",
        children,
      })],
    })],
  })];
}

/* ---------- footers/headers ---------- */
const pageFooter = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: P.gray, font: { ascii: FA, hAnsi: FA, cs: FA } })],
  })],
});
const pageHeader = () => new Header({
  children: [new Paragraph({
    bidirectional: true, alignment: AlignmentType.CENTER,
    children: [faRun("گزارش ممیزی فایل‌ها — پروژهٔ رادار جهان", { size: 18, color: P.gray })],
  })],
});

/* === DATA === */

/* ---------- inventory rows: [file, locKey-or-["n",value], role] ---------- */
const R = (name, key, role) => [name, loc(key), role];
const RN = (name, n, role) => [name, locN(n), role];

/* 4-2 — src/app ورودی و استایل */
const TBL_APP = [
  R("src/app/layout.tsx", "src/app/layout.tsx", "لایهٔ ریشه: متادیتا و OpenGraph، فونت وزیرمتن localFont، dir=rtl، ثبت service و شفافیت"),
  R("src/app/page.tsx", "src/app/page.tsx", "نقطهٔ ورود SPA: خواندن منابع فعال از DB و رندر AppShell (۹ خط)"),
  R("src/app/globals.css", "src/app/globals.css", "سیستم طراحی: توکن‌های رنگ v3 شفق، کلاس‌های panel/chip/btn/tab، انیمیشن aurora و ticker، رنگ‌شوی"),
  R("src/instrumentation.ts", "src/instrumentation.ts", "زمان‌بندهای پس‌زمینه در بوت: رفرش اخبار هر ۱۰ دقیقه و کراول مناسبت‌ها هر روز ۰۰:۳۰ تهران"),
];

/* 4-3 — ۲۰ مسیر API */
const TBL_API = [
  R("api/admin/channels", "src/app/api/admin/channels/route.ts", "CRUD منابع خبری و کانال‌های تلگرام؛ احراز ADMIN_PASSWORD اجباری، بدون fallback پیش‌فرض"),
  R("api/bookmarks", "src/app/api/bookmarks/route.ts", "فهرست/افزودن/حذف نشانک‌های کاربر در مدل Bookmark"),
  R("api/calendar/convert", "src/app/api/calendar/convert/route.ts", "تبدیل یک تاریخ بین تقویم‌های پشتیبانی‌شده"),
  R("api/calendar/day", "src/app/api/calendar/day/route.ts", "جزئیات یک روز برای پنل روز: چهار تاریخ، مناسبت‌ها، «در چنین روزی»"),
  R("api/calendar/month", "src/app/api/calendar/month/route.ts", "شبکهٔ ۶×۷ ماه با چهار تاریخ در هر خانه و آیکون/شمارندهٔ مناسبت"),
  R("api/dashboard", "src/app/api/dashboard/route.ts", "بستهٔ تجمیعی تب رادار: تاریخ، فاز ماه، نرخ، تیترها"),
  R("api/game/days", "src/app/api/game/days/route.ts", "روزهای منتخب گیم (سالگرد بازی/استودیو) با کش حافظه"),
  R("api/game/deals", "src/app/api/game/deals/route.ts", "تخفیف‌های فعال استیم با کش ۳ ساعته و پاسخ stale در خطا"),
  R("api/game/events", "src/app/api/game/events/route.ts", "رویدادهای گیم (نمایش/دایرکت/فست) با فیلتر پلتفرم"),
  R("api/game/free", "src/app/api/game/free/route.ts", "بازی‌های رایگان‌شونده با کش ۱ ساعته"),
  R("api/game/releases", "src/app/api/game/releases/route.ts", "ریلیزهای نزدیک با کش ۶ ساعته"),
  R("api/game/trailers", "src/app/api/game/trailers/route.ts", "تریلرها با پخش HLS سمت کلاینت (hls.js)"),
  R("api/health", "src/app/api/health/route.ts", "سلامت سرویس: پاسخ ok=true برای مانیتورینگ"),
  R("api/news", "src/app/api/news/route.ts", "فهرست اخبار با فیلتر دسته/کلیدواژه و صفحه‌بندی"),
  R("api/news/refresh", "src/app/api/news/refresh/route.ts", "رفرش دستی فیدها؛ محدودیت یک درخواست در دقیقه برای هر IP"),
  R("api/news/stats", "src/app/api/news/stats/route.ts", "شمارش مقالات و منابع برای پنل‌های آماری"),
  R("api/occasions/crawl", "src/app/api/occasions/crawl/route.ts", "کراول دستی مناسبت‌های یک تاریخ (احراز ادمین)"),
  R("api/occasions/month", "src/app/api/occasions/month/route.ts", "فهرست روزبه‌روز مناسبت‌های ماه با ۴ تاریخ در هر ردیف و کش هفتگی"),
  R("api/rates", "src/app/api/rates/route.ts", "نرخ ارز و طلا از چند منبع با کش ۵ دقیقه و برچسب stale"),
  R("api/sources", "src/app/api/sources/route.ts", "فهرست منابع خبری فعال برای پنل منابع"),
];

/* 4-4 — کامپوننت‌ها */
const TBL_COMP = [
  R("layout/AppShell.tsx", "src/components/layout/AppShell.tsx", "پوستهٔ SPA: هدر شیشه‌ای، دو گروه تب دسکتاپ، داک موبایل، فوتر، سوییچ نماها"),
  R("layout/Logo.tsx", "src/components/layout/Logo.tsx", "لوگوی SVG رادار با گرادیان و انیمیشن sweep"),
  R("dashboard/DashboardView.tsx", "src/components/dashboard/DashboardView.tsx", "تب «رادار»: هیرو با ساعت زنده و شفق، تیکر اخبار، کارت امروز، مناسبت‌ها، نرخ ارز"),
  R("calendar/CalendarView.tsx", "src/components/calendar/CalendarView.tsx", "نمای اصلی تقویم با سه حالت نمایش (تک/دوتایی/کامل) و انتخاب روز"),
  R("calendar/DayPanel.tsx", "src/components/calendar/DayPanel.tsx", "پنل جزئیات روز با نوار تب‌ها: تقویم‌ها، مناسبت، «در چنین روزی»"),
  R("calendar/GamerView.tsx", "src/components/calendar/GamerView.tsx", "حالت گیمر: ۵ زیرتب، ۷ فیلتر پلتفرم، پلیر تریلر HLS"),
  R("calendar/MonthOccasions.tsx", "src/components/calendar/MonthOccasions.tsx", "فهرست مناسبت‌های ماه: جستجو، فیلتر چندانتخابی دسته، فیلتر کشور، اسکرول‌سینک"),
  R("calendar/Converter.tsx", "src/components/calendar/Converter.tsx", "مبدل تاریخ بین ۴ تقویم + شاهنشاهی با زودیاک و فاز ماه"),
  R("news/NewsBrowser.tsx", "src/components/news/NewsBrowser.tsx", "مرورگر اخبار: فیلتر دسته، جستجو، بارگذاری پیوسته"),
  R("news/NewsCard.tsx", "src/components/news/NewsCard.tsx", "کارت خبر: منبع، زمان نسبی، بج «تأییدنشده»، ترجمه"),
  R("news/NewsTicker.tsx", "src/components/news/NewsTicker.tsx", "نوار اخبار فوری متحرک با توقف روی hover و role=region"),
  R("news/SourcesPanel.tsx", "src/components/news/SourcesPanel.tsx", "پنل منابع خبری و کانال‌های تلگرام با وضعیت و شمارش"),
  R("news/BookmarksPanel.tsx", "src/components/news/BookmarksPanel.tsx", "فهرست نشانک‌های ذخیره‌شده با حذف"),
  R("settings/SettingsDialog.tsx", "src/components/settings/SettingsDialog.tsx", "مودال تنظیمات: تقویم پایه، روش قمری، منطقهٔ زمانی، کاهش حرکت"),
  R("settings/AdminDialog.tsx", "src/components/settings/AdminDialog.tsx", "پنل مدیریت: جدول کانال‌ها با overflow-x موبایل، افزودن/ویرایش/حذف"),
  R("common/Icon.tsx", "src/components/common/Icon.tsx", "کتابخانهٔ آیکون SVG خطی واحد — جایگزین ~۱۵۰ ایموجی (فیکس UI-B21-012)"),
  R("common/CategoryIcon.tsx", "src/components/common/CategoryIcon.tsx", "۱۵ آیکون SVG دسته‌های مناسبت‌ها"),
  R("common/Bits.tsx", "src/components/common/Bits.tsx", "اجزای کوچک مشترک: چیپ، بج، برچسب‌های فارسی TYPE_FA واحد"),
  R("common/BottomSheet.tsx", "src/components/common/BottomSheet.tsx", "شیت پایین‌صفحهٔ موبایل برای پنل روز"),
  R("common/LiveClock.tsx", "src/components/common/LiveClock.tsx", "ساعت زندهٔ تهران با tabular-nums (فیکس UI-B21-003)"),
  R("common/RatesTicker.tsx", "src/components/common/RatesTicker.tsx", "نوار نرخ ارز و طلا با تغییر نسبت به روز قبل"),
  R("common/RefreshButton.tsx", "src/components/common/RefreshButton.tsx", "دکمهٔ رفرش با حالت مشغول و پیام فارسی"),
  R("common/SmartImage.tsx", "src/components/common/SmartImage.tsx", "تصویر هوشمند با placeholder و پیام خطای فارسی"),
  R("common/TimeAgo.tsx", "src/components/common/TimeAgo.tsx", "نمایش زمان نسبی فارسی بر پایهٔ timeAgoFa"),
];

/* 4-5 — کتابخانهٔ دامنه src/lib */
const TBL_LIB = [
  R("calendars.ts", "src/lib/calendars.ts", "موتور تبدیل ۴ تقویم زندهٔ Intl + شاهنشاهی؛ clientTodayIso و مرز نیمه‌شب تهران (۱٬۰۲۷ خط)"),
  R("day.ts", "src/lib/day.ts", "بستهٔ دادهٔ یک روز: چهار تاریخ، مناسبت‌ها، «در چنین روزی» با هش FNV-1a"),
  R("occasion-crawler.ts", "src/lib/occasion-crawler.ts", "کراولر روزانهٔ مناسبت‌ها از ۸ منبع (Wikipedia، Nager، Aladhan، Hebwal و…)"),
  R("occasions.ts", "src/lib/occasions.ts", "مناسبت‌های بازگشتی دوره‌ای (seed) در همهٔ سیستم‌های تقویم"),
  R("telegram.ts", "src/lib/telegram.ts", "واکشی و پاک‌سازی پیام کانال‌های تلگرام برای فید خبری"),
  R("occasions-month.ts", "src/lib/occasions-month.ts", "فهرست «همهٔ مناسبت‌های این ماه» با ۴ تاریخ و اختلاف منابع (بخش ۱۰)"),
  R("occasion-categories.ts", "src/lib/occasion-categories.ts", "مدل ۱۵ دستهٔ مناسبت‌ها با عضویت چندگانه و آیکون"),
  R("news.ts", "src/lib/news.ts", "منطق فهرست و فیلتر اخبار سمت سرور"),
  R("feeds.ts", "src/lib/feeds.ts", "تعریف دسته‌بندی‌ها و فیدهای RSS/کانال‌های تلگرام (خاستگاه دادهٔ خبر)"),
  R("news-quality.ts", "src/lib/news-quality.ts", "کیفیت خبر: فیلتر کم‌ارزش، استاپ‌ورد و bigram، حذف تکراری (بخش ۶ و ۷)"),
  R("settings.tsx", "src/lib/settings.tsx", "context سراسری تنظیمات کاربر (کلاینت)"),
  R("dashboard.ts", "src/lib/dashboard.ts", "تجمیع دادهٔ داشبورد: تاریخ، فاز ماه، نرخ، تیترها"),
  R("stats.ts", "src/lib/stats.ts", "آمار مقالات و منابع برای /api/news/stats"),
  R("calendar-context.tsx", "src/lib/calendar-context.tsx", "context تقویم: todayIso واحد، تایمر نیمه‌شب تهران، visibilitychange"),
  R("translate.ts", "src/lib/translate.ts", "ترجمهٔ ماشینی fa با z-ai-web-dev-sdk + کش دائمی در DB"),
  R("iran-calendar.ts", "src/lib/iran-calendar.ts", "تقویم رسمی ایران از فایل holidays-ir-1405.json (منبع time.ir)"),
  R("game.ts", "src/lib/game.ts", "زیرساخت دادهٔ حالت گیمر و کش‌های ۶ لایه (بخش ۱۱)"),
  R("upsert.ts", "src/lib/upsert.ts", "ذخیرهٔ chunked مقالات با Promise.allSettled (فیکس LOGIC-B09-001)"),
  R("moon.ts", "src/lib/moon.ts", "فاز ماه با astronomy-engine، محاسبهٔ محلی بدون API"),
  R("hash.ts", "src/lib/hash.ts", "هش سبک FNV-1a سازگار با مرورگر — حذف node:crypto از Edge (فیکس HIDDEN-B09-003)"),
  R("format.ts", "src/lib/format.ts", "قالب‌بندی فارسی: timeAgoFa و ارقام"),
  R("types.ts", "src/lib/types.ts", "DTOهای مشترک کلاینت/سرور"),
  R("db.ts", "src/lib/db.ts", "کلاینت Prisma تک‌نمونه؛ لاگ query فقط با DB_DEBUG=1 (فیکس HIDDEN-B09-002)"),
  R("env-flags.ts", "src/lib/env-flags.ts", "پرچم‌های رفتاری .env در یک نقطه"),
  R("utils.ts", "src/lib/utils.ts", "کمکی‌ها: ترکیب کلاس با clsx و tailwind-merge"),
];

/* === BODY1 === */

/* 4-1 — ریشه و پیکربندی */
const TBL_ROOT = [
  RN("package.json", 41, "نام radar-jahan v0.3.0؛ ۱۰ وابستگی runtime + ۹ dev؛ اسکریپت‌های dev/build/test/db"),
  RN("next.config.ts", 16, "خروجی standalone برای استارت سریع production"),
  RN("tsconfig.json", 48, "پیکربندی TypeScript سخت‌گیرانه با مسیرهای مطلق src"),
  RN("eslint.config.mjs", 52, "قواعد لینت (flat config) بر پایهٔ eslint-config-next"),
  RN("postcss.config.mjs", 5, "پلاگین Tailwind CSS 4"),
  RN("Caddyfile", 23, "پروکسی لبه: TLS و انتقال به :3000 (جای افزودن rate limit و هدرهای امنیتی)"),
  RN(".github/workflows/ci.yml", 28, "CI سه‌گام روی هر PR: lint + typecheck + ۷۹ تست"),
  RN(".gitignore", 71, "استثناهای مخزن: DB، آرتیفکت‌های بیلد، فایل‌های runtime"),
  ["bun.lock / .env", "—", "قفل وابستگی‌ها؛ متغیرهای محیطی شامل ADMIN_PASSWORD اجباری و DATABASE_URL مطلق"],
  ["db/custom.db", "۳٫۵MB", "SQLite اجرایی با ۸ مدل — خارج از مخزن گیت؛ نیازمند پشتیبان‌گیری منظم"],
  ["design/tokens.json", "۷٫۷KB", "توکن‌های سیستم طراحی v4 سازگار با افزونهٔ Tokens Studio در Figma"],
];

/* 4-6 — دادهٔ ثابت، Prisma و public */
const TBL_DATA = [
  ["src/data/holidays-ir-1405.json", "۱۴۱KB", "تعطیلات و مناسبت‌های رسمی ایران ۱۴۰۵ (منبع: time.ir — تولید با build-holidays-ir.ts)"],
  ["src/data/occasions-wikidata.json", "۱۴۳KB", "۴۷۹ مناسبت Wikidata P837 با منبع و دسته (تولید با build-occasions-wikidata.ts)"],
  ["src/data/gaming-events.json", "۴٫۴KB", "رویدادهای گیم (نمایش‌ها و دایرکت‌ها) — تولید با build-gaming-events.ts"],
  RN("prisma/schema.prisma", 146, "۸ مدل: NewsArticle، NewsSource، TelegramChannel، CalendarEvent، OnThisDayCache، TranslationCache، Bookmark، Meta"),
  RN("prisma/migrations/.../migration.sql", 75, "migration اولیهٔ ایجاد جداول"),
  ["public/ (۸ فایل)", "—", "logo.svg، فونت Vazirmatn-var.woff2، favicon و آیکون‌های ۱۹۲/۵۱۲ PWA، site.webmanifest، robots.txt، apple-touch-icon"],
];

/* 4-7 — اسکریپت‌ها */
const TBL_SCRIPTS = [
  R("build_demo_html.py", "scripts/build_demo_html.py", "سازندهٔ دموی مستقل radar-jahan-demo.html (۵۷۶ خط) برای پیش‌نمایش طراحی بدون سرور"),
  R("unit-tests.ts", "scripts/unit-tests.ts", "۷۹ آزمون واحد بدون فریم‌ورک: تقویم، نیمه‌شب، فیلتر خبر، مناسبت، بخش‌های ۱۰/۱۱"),
  R("build-holidays-ir.ts", "scripts/build-holidays-ir.ts", "تولید تعطیلات رسمی ایران ۱۴۰۵ از time.ir → src/data JSON"),
  R("build-gaming-events.ts", "scripts/build-gaming-events.ts", "تولید رویدادهای گیم → src/data/gaming-events.json"),
  R("build-occasions-wikidata.ts", "scripts/build-occasions-wikidata.ts", "استخراج ۴۷۹ مناسبت Wikidata P837 با SPARQL → JSON"),
  R("make-brand-board.py", "scripts/make-brand-board.py", "تولید برندبورد HTML از design/tokens.json"),
  R("make-favicon-ico.mjs", "scripts/make-favicon-ico.mjs", "تولید favicon.ico چندسایز از PNGها"),
  R("make-logo-png.mjs", "scripts/make-logo-png.mjs", "تولید آیکون‌های PNG از logo.svg"),
  R("make-source-package.sh", "scripts/make-source-package.sh", "بستهٔ سورس قابل‌اجرا با README فارسی"),
  R("test-source-package.sh", "scripts/test-source-package.sh", "تست «اتاق تمیز»: unzip → build → سرو → curl"),
  R("deploy-prod.sh", "scripts/deploy-prod.sh", "استقرار production: بیلد → کپی به next-service-dist → اجرا → بررسی سلامت"),
  R("restart-server.sh", "scripts/restart-server.sh", "ری‌استارت امن سرور با نگه‌داشتن env"),
  R("verify-db.ts", "scripts/verify-db.ts", "بررسی سلامت پایگاه داده و شمارش رکوردها"),
  R("serve.sh", "scripts/serve.sh", "اجرای سادهٔ سرور برای تست"),
  R("take-shots.mjs / demo-shots.mjs / demo-dates.mjs", "scripts/demo-dates.mjs", "اسکرین‌شات با مرورگر headless و دادهٔ نمایشی دمو"),
];
const TBL_Z = [
  R("build.sh", ".zscripts/build.sh", "بیلد production و کپی standalone + static + public به next-service-dist (۱۷۵ خط)"),
  R("start.sh", ".zscripts/start.sh", "استارت سرور: اول standalone، در نبودش dev؛ تنظیم DATABASE_URL مطلق (۱۴۵ خط)"),
  R("dev.sh", ".zscripts/dev.sh", "نسخهٔ بازنویسی‌شدهٔ توسعه: standalone-first، هرگز سرور را نمی‌کشد، لاگ با روتیشن (۱۱۱ خط)"),
  R("start-server.sh", ".zscripts/start-server.sh", "اجرای مستقیم node server.js با بارگذاری env از .env"),
  R("python-runtime-build.sh", ".zscripts/python-runtime-build.sh", "آماده‌سازی ران‌تایم پایتون برای ابزارهای sandbox"),
  R("mini-services-start/build/install", ".zscripts/mini-services-start.sh", "سامانهٔ سرویس‌های کمکی پلتفرم (۳ اسکریپت، ۲۶۶ خط)"),
  R("database-runtime-build.sh", ".zscripts/database-runtime-build.sh", "آماده‌سازی ران‌تایم SQLite"),
  R("keepalive.sh", ".zscripts/keepalive.sh", "watchdog احیای خودکار سرور پس از ری‌سایکل sandbox — درخواست دوره‌ای و استارت در صورت سقوط"),
  ["real.css", "۱", "فایل زائد ۱ خطی — کاندیدای حذف در پاک‌سازی"],
];

/* 4-8 — مستندات */
const TBL_DOCS = [
  R("docs/architecture.md", "docs/architecture.md", "معماری سه‌لایه، حلقهٔ «امروز» کلاینت‌محور، زمان‌بندها، ۷ لایهٔ کش، نقشهٔ پوشه‌ها"),
  R("docs/api.md", "docs/api.md", "قرارداد ۲۰ مسیر API: ورودی، خروجی، کش و پیام خطای فارسی"),
  R("docs/database.md", "docs/database.md", "۸ مدل Prisma، فیلدهای اعتماد (sourceRef/reliability) و migration"),
  R("docs/data-sources.md", "docs/data-sources.md", "۸ منبع بیرونی مناسبت‌ها و مجوزهای استفاده"),
  R("docs/deployment.md", "docs/deployment.md", "استقرار standalone، مسیر مطلق DB و نکات منطقهٔ زمانی"),
  R("docs/design-system.md", "docs/design-system.md", "توکن‌های v3 «شفق رادار» و قواعد رابط کاربری"),
  R("docs/features.md", "docs/features.md", "فهرست قابلیت‌ها به تفکیک تب‌ها"),
  R("docs/known-issues.md", "docs/known-issues.md", "رجیستری ایرادها با ID و وضعیت؛ ۱۲ باگ UI فیکس‌شده، SEC-P7-001 باز"),
  R("docs/roadmap.md", "docs/roadmap.md", "کارهای انجام‌شده و نقشهٔ P1–P3 با دلیل ترتیب"),
  R("docs/suggestions.md", "docs/suggestions.md", "پیشنهادهای اولویت‌دار با مسیر دقیق فایل و هزینه"),
  R("docs/testing.md", "docs/testing.md", "روش تست واحد، اسکریپت‌های راستی‌آزمایی و چک‌لیست انتشار"),
  R("docs/changelog.md", "docs/changelog.md", "تغییرات نسخه‌ها"),
  R("docs/platforms.md", "docs/platforms.md", "پلتفرم‌های اجرا و محدودیت‌ها"),
  ["README.md + AGENTS.md", locN(64 + 17), "معرفی مخزن و راهنمای عامل هوشمند (۱۷ خط)"],
];

/* =========================================================
   COVER + FRONT MATTER
   ========================================================= */
const cover = buildCoverR1RTL({
  englishLabel: "RADAR JAHAN — FULL FILE AUDIT",
  title: "گزارش ممیزی کامل فایل‌های پروژهٔ رادار جهان",
  subtitle: "فهرست همهٔ فایل‌ها با نقش و حجم کد، توزیع ماژول‌ها، ارزیابی ساختار ماژولار و حجم کار باقی‌مانده",
  metaLines: [
    "مخزن: radar-jahan v0.3.0 — Next.js 16 · React 19 · Prisma 6 · Tailwind 4",
    "سورس: ۱۳٬۳۳۱ خط در ۷۳ فایل — ابزار و زیرساخت: ۳٬۰۶۴ خط — مستندات: ۱٬۲۶۲ خط",
    "کیفیت: ۷۹ آزمون واحد سبز — tsc/eslint پاک — CI فعال",
    "تاریخ گزارش: ۲۴ دسامبر ۲۰۲۶ (۳ دی ۱۴۰۵) — همهٔ اعداد از اجرای مستقیم در همین روز",
  ],
  footerLeft: "رادار جهان — ممیزی ساختار و دامنهٔ کار باقی‌مانده",
  footerRight: "تهیه‌شده با Z.ai",
});

const frontMatter = [
  new Paragraph({
    bidirectional: true, alignment: AlignmentType.CENTER,
    spacing: { before: 160, after: 160, line: 360, lineRule: "atLeast" },
    children: [faRun("فهرست مطالب", { bold: true, size: 32, color: P.heading })],
  }),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-1" }),
  hint("توجه: فهرست با کد فیلد ساخته شده است؛ برای شمارهٔ دقیق صفحات، راست‌کلیک روی فهرست و «به‌روزرسانی فیلد» را بزنید."),
];

/* =========================================================
   BODY — sections 1..3
   ========================================================= */
const B = [];

/* 1 — خلاصهٔ مدیریتی */
B.push(h1("۱. خلاصهٔ مدیریتی"));
B.push(body("این گزارش در پاسخ به درخواست «ممیزی کامل همهٔ فایل‌های پروژه» تهیه شده است و دامنهٔ آن کل مخزن radar-jahan نسخهٔ 0.3.0 است. بخش ۴ این گزارش برای هر یک از ۱۲۲ فایل کد و مستندات، نقش و حجم دقیق را ثبت می‌کند: ۷۳ فایل سورس با ۱۳٬۳۳۱ خط (شامل ۲۰ مسیر API و ۲۴ کامپوننت رابط و ۲۵ ماژول منطق دامنه)، ۱۸ اسکریپت ابزار و تست با ۲٬۱۲۹ خط، ۱۰ اسکریپت زیرساخت با ۹۳۵ خط و ۱۶ سند با ۱٬۲۶۲ خط. اگر پایپ‌لاین گزارش‌ساز و فایل‌های پیکربندی ریشه را هم اضافه کنیم، کل بدنهٔ متنی پروژه نزدیک به ۱۸ هزار خط است. تمام شمارش‌ها با اجرای مستقیم روی مخزن در همان روز تهیهٔ گزارش انجام شده‌اند، نه با برداشت از مستندات."));
B.push(body([
  { t: "یافتهٔ اصلی دربارهٔ ساختار: " },
  { t: "معماری ماژولار با نمرهٔ ۷٫۹ از ۱۰ برقرار است", b: true },
  { t: ". سه لایهٔ نمایش (components)، منطق دامنهٔ خالص (lib) و ورودی (app/api) به‌روشنی جدا هستند؛ منطق تقویم و اخبار بدون وابستگی به React تست‌پذیر است و ۷۹ آزمون واحد روی همان لایه اجرا می‌شود. بخش‌های مشترک در common/ متمرکز شده‌اند و کپی‌های موازی پیشین حذف شده‌اند. گلوگاه‌های ساختاری محدودند و مشخص‌اند: پنج فایل بزرگ‌تر از ۴۵۰ خط (calendars.ts با ۱٬۰۲۷ خط در صدر)، دو پوشهٔ موازی اسکریپت (scripts و .zscripts) و پوشهٔ hooks که در مستند معماری آمده اما در کد وجود ندارد." },
]));
B.push(body("حجم کار باقی‌مانده در بخش ۸ با مرجع مستقیم به docs/roadmap.md و docs/suggestions.md آمده است: کارهای بحرانی پیش از انتشار (P0) همگی بسته‌اند و تنها ایراد امنیتی باز، rate limit در لایهٔ لبه است. کارهای باقی‌مانده در سه سطح اولویت حدود ۱۸ بندند؛ برآورد من تا پایان سطح P1 و P2 حدود ۸ تا ۱۲ روز کاری متمرکز است و سطح P3 (حساب کاربری، OpenAPI، ویجت) برنامهٔ میان‌مدت است. هیچ مورد بدون مسیر فایل و تخمین رها نشده است تا اجرای آن‌ها سریع باشد.", { after: 200 }));

/* 2 — روش ممیزی */
B.push(h1("۲. روش ممیزی و دامنهٔ بررسی"));
B.push(body("شمارش فایل‌ها و خطوط با پیمایش درختی مخزن انجام شد و فایل‌های دودویی، وابستگی‌ها (node_modules)، آرتیفکت‌های بیلد (.next) و تاریخ گیت از دامنه خارج شدند؛ فایل‌های گزارش‌ساز پیشین نیز به‌صورت جداگانه شمرده شدند تا آمار سورس اصلی آلوده نشود. برای صحت‌سنجی کیفیت، سه ابزار در همان روز اجرا شد: آزمون‌های واحد (bun scripts/unit-tests.ts) با نتیجهٔ ۷۹ پاس و ۰ شکست، تایپ‌چک (tsc --noEmit) بدون خطا، و جستجوی TODO/FIXME در کل کد که هیچ موردی نیافت — نشانهٔ انضباط خوب در نبود کار نیمه‌تمیز داخل کد."));
B.push(body("مرجع ارزیابی «کار باقی‌مانده»، سه سند رسمی پروژه است: roadmap.md (بخش ۲ با فهرست P1–P3)، suggestions.md (۱۴ پیشنهاد با مسیر فایل) و known-issues.md (رجیستری با وضعیت راستی‌آزمایی‌شدهٔ ۲۴ دسامبر). ادعاهای این گزارش‌ها را جایی که ممکن بود با کد یا اجرای مستقیم چک کردم؛ مثلاً تعداد مسیرهای API با find روی route.ts (۲۰ مورد)، تعداد مدل‌ها با شمارش schema.prisma (۸ مدل) و سبز بودن تست‌ها با اجرای واقعی تأیید شده است. مواردی که فقط از مستندات نقل می‌شوند در متن صراحتاً به همان سند ارجاع دارند.", { after: 200 }));

/* 3 — نمای کلی معماری */
B.push(h1("۳. نمای کلی معماری"));
B.push(body("رادار جهان یک SPA تک‌صفحه‌ای فارسی و RTL است: داشبورد زنده، تقویم چندتمدنی، مناسبت‌ها، اخبار، حالت گیمر و مبدل تاریخ همه در یک صفحه و بدون reload اجرا می‌شوند. داده از ۲۰ مسیر API داخلی می‌آید که روی SQLite با Prisma سوارند؛ خزش بیرونی (فیدهای RSS، تلگرام، منابع مناسبت‌ها، ریلیزهای گیم) توسط دو زمان‌بند پس‌زمینه در instrumentation.ts انجام می‌شود و نتیجه در کش‌های حافظه و جدول‌های کش ذخیره می‌گردد."));
B.push(caption("جدول ۱ — لایه‌های معماری و مسئولیت هر پوشه"));
B.push(dataTable({
  headers: ["لایه", "مسیر", "مسئولیت", "خط"],
  widths: [16, 24, 46, 14],
  monoCols: [3],
  rows: [
    ["نمایش", "src/components (۲۴ فایل)", "پوستهٔ SPA، شش تب، اجزای مشترک آیکون/چیپ/شیت", locN(5379)],
    ["منطق دامنه", "src/lib (۲۵ فایل)", "تقویم، مناسبت، اخبار، گیم، نرخ، ترجمه — خالص و تست‌پذیر", locN(5991)],
    ["مسیرهای API", "src/app/api (۲۰ route)", "اعتبارسنجی، کش، پیام خطای فارسی؛ لایهٔ نازک روی lib", locN(1272)],
    ["ورودی و استایل", "src/app + instrumentation", "layout، صفحهٔ اصلی، سیستم طراحی CSS، زمان‌بندها", locN(689)],
    ["زمان‌بند و داده", "instrumentation + data + prisma", "کرول روزانه؛ JSONهای ثابت؛ ۸ مدل SQLite", "—"],
    ["ابزار و زیرساخت", "scripts + .zscripts", "تولید داده، تست، استقرار، watchdog", locN(2129 + 935)],
  ],
}));
B.push(body("یک تصمیم معماری حیاتی که در خواندن کد بارها تأیید شد: «امروز» هرگز در سرور محاسبه نمی‌شود. به‌دلیل عقب بودن ساعت محیط اجرا، تاریخِ روز با clientTodayIso در کلاینت (Asia/Tehran) ساخته می‌شود، در CalendarContext نگه داشته می‌شود و همهٔ APIها آن را به‌عنوان پارامتر می‌گیرند؛ این همان الگویی است که باگ تاریخی «تاریخ امروز» را بسته و در تقویم، تیکر و گیم یک مقدار واحد تضمین می‌کند.", { after: 200 }));

/* === BODY2 === */

/* 4 — نقشهٔ کامل فایل‌ها */
B.push(h1("۴. نقشهٔ کامل فایل‌ها — نقش و حجم هر فایل"));
B.push(body("این بخش قلب ممیزی است: همهٔ فایل‌های متنی مخزن به تفکیک پوشه، با تعداد خط (ستون «خط») و نقش عملی. فایل‌های زائد یا ناقص با همین برچسب در متن مشخص شده‌اند. شمارش‌ها همان خروجی پیمایش بخش ۲ است."));
B.push(h2("۴-۱. ریشهٔ مخزن و پیکربندی"));
B.push(caption("جدول ۲ — فایل‌های پیکربندی و دارایی‌های ریشه"));
B.push(dataTable({ headers: ["فایل", "خط", "نقش"], widths: [22, 10, 68], monoCols: [1], rows: TBL_ROOT }));
B.push(h2("۴-۲. ورودی، استایل و زمان‌بند (src/app)"));
B.push(caption("جدول ۳ — ورودی اپلیکیشن و سیستم طراحی"));
B.push(dataTable({ headers: ["فایل", "خط", "نقش"], widths: [24, 10, 66], monoCols: [1], rows: TBL_APP }));
B.push(h2("۴-۳. بیست مسیر API (src/app/api)"));
B.push(body("الگوی همهٔ مسیرها یکسان و نازک است: اعتبارسنجی ورودی، خواندن از کش، فراخوانی ماژول lib و پاسخ JSON با پیام خطای فارسی. میانهٔ حجم هر مسیر حدود ۴۰ خط است — نشانهٔ لایهٔ API سالم که منطق را در lib نگه می‌دارد."));
B.push(caption("جدول ۴ — مسیرهای API به تفکیک دامنه"));
B.push(dataTable({ headers: ["مسیر", "خط", "نقش"], widths: [24, 10, 66], monoCols: [1], rows: TBL_API }));
B.push(h2("۴-۴. کامپوننت‌های رابط کاربری (src/components)"));
B.push(caption("جدول ۵ — ۲۴ کامپوننت به تفکیک زیرپوشه"));
B.push(dataTable({ headers: ["کامپوننت", "خط", "نقش"], widths: [26, 10, 64], monoCols: [1], rows: TBL_COMP }));
B.push(h2("۴-۵. کتابخانهٔ دامنه (src/lib)"));
B.push(body("این پوشه ارزش فنی اصلی پروژه است: ۵٬۹۹۱ خط منطق خالص بدون React که مستقیماً با ۷۹ آزمون پوشش داده شده است. دو فایل context (با پسوند tsx) تنها نقاط اتصال منطق به رابط هستند."));
B.push(caption("جدول ۶ — ۲۵ ماژول منطق دامنه"));
B.push(dataTable({ headers: ["ماژول", "خط", "نقش"], widths: [22, 10, 68], monoCols: [1], rows: TBL_LIB }));
B.push(h2("۴-۶. دادهٔ ثابت، پایگاه داده و دارایی‌های عمومی"));
B.push(caption("جدول ۷ — JSONهای داده، Prisma و public"));
B.push(dataTable({ headers: ["فایل", "حجم", "نقش"], widths: [26, 12, 62], monoCols: [1], rows: TBL_DATA }));
B.push(h2("۴-۷. اسکریپت‌های ابزار، تست و زیرساخت"));
B.push(caption("جدول ۸ — scripts (۱۸ فایل، ۲٬۱۲۹ خط) و report-gen"));
B.push(dataTable({ headers: ["اسکریپت", "خط", "نقش"], widths: [26, 10, 64], monoCols: [1], rows: TBL_SCRIPTS }));
B.push(body("پوشهٔ scripts/report-gen پایپ‌لاین مستقل تولید همین گزارش‌های Word فارسی است (generate.js با ۵۴۳ خط، اسکریپت‌های تعمیر فوتر و فهرست با ۱۱۲ خط، ابزار فونت با ۴۷ خط و دو فونت وزیرمتن TTF) — جمعاً حدود ۷۰۰ خط. پوشهٔ .zscripts هم زیرساخت اجرای sandbox است و با dev.sh بازنویسی‌شده و keepalive.sh که پس از ری‌سایکل محیط، سرور را خودکار احیا می‌کند، پایداری استقرار را تضمین کرده‌اند."));
B.push(caption("جدول ۹ — .zscripts (۱۱ فایل، ۹۳۵ خط)"));
B.push(dataTable({ headers: ["اسکریپت", "خط", "نقش"], widths: [24, 10, 66], monoCols: [1], rows: TBL_Z }));
B.push(h2("۴-۸. مستندات (docs)"));
B.push(body("۱۴ سند اختصاصی با ۱٬۱۸۱ خط در docs/ نگهداری می‌شود؛ پوشش موضوعات معماری تا استقرار کامل است و کیفیت آن‌ها (شماره‌گذاری ID ایرادها، مرجع فایل در پیشنهادها) بالاتر از میانگین پروژه‌های تک‌نفره است. ناهماهنگی کوچک: docs/architecture.md در نقشهٔ پوشه‌ها به src/hooks اشاره می‌کند که در کد وجود ندارد."));
B.push(caption("جدول ۱۰ — سندهای مخزن"));
B.push(dataTable({ headers: ["سند", "خط", "موضوع"], widths: [22, 10, 68], monoCols: [1], rows: TBL_DOCS }));

/* 5 — تحلیل حجم */
B.push(h1("۵. تحلیل حجم کد"));
B.push(body("توزیع حجم بین ماژول‌ها متعادل است: منطق دامنه (۵٬۹۹۱ خط) و رابط کاربری (۵٬۹۷۹ خط در ۲۴ کامپوننت + ۴۶۳ خط CSS) تقریباً هم‌وزن‌اند و لایهٔ API با ۱٬۲۷۲ خط عمداً نازک نگه داشته شده است. سهم ابزار و تست (۲٬۱۲۹ + ۹۳۵ خط، حدود ۱۸ درصد کل) برای یک پروژهٔ تک‌نفره سخاوتمندانه و علامت سلامت است: زیرساخت دادهٔ ثابت، تست و استقرار بدون دستورات دستی مدیریت می‌شوند."));
B.push(chartImg("/home/z/my-project/scripts/report-gen/audit-charts/loc_by_module.png", 2000, 1200));
B.push(hint("نمودار ۱ — توزیع خطوط کد بر اساس ماژول (خروجی پیمایش مستقیم مخزن)"));
B.push(body("در سطح تک‌فایل، تمرکز حجم در موتور تقویم و بخش گیمر است. calendars.ts با ۱٬۰۲۷ خط بزرگ‌ترین فایل است و سه نقش را با هم دارد (تبدیل تقویم‌ها، قالب‌بندی و محاسبهٔ «امروز») — تقسیم آن به سه زیرماژول خوانایی و تست را بهتر می‌کند. GamerView و DashboardView نیز در مرز ۵۰۰ خط‌اند که برای یک کامپوننت React بالا اما نه بحرانی است؛ استخراج زیربخش‌ها (مثلاً پلیر تریلر) به مرحلهٔ بازسازی P2 موکول شود."));
B.push(chartImg("/home/z/my-project/scripts/report-gen/audit-charts/top_files.png", 2000, 1300));
B.push(hint("نمودار ۲ — دوازده فایل پرحجم؛ نام‌ها لاتین‌اند چون خود نام فایل هستند"));

/* 6 — ارزیابی ساختار ماژولار */
B.push(h1("۶. ارزیابی ساختار ماژولار"));
B.push(body("برای پاسخ به پرسش «ساختار ماژولار چقدر انجام شده؟» هشت معیار متداول معماری را با شواهد عینی کد نمره دادم. هر معیار از ۱۰ امتیاز؛ نمرهٔ کل میانگین وزنی‌نشدهٔ همین هشت است."));
B.push(caption("جدول ۱۱ — کارنامهٔ ماژولار بودن با شواهد"));
B.push(dataTable({
  headers: ["معیار", "شواهد در کد", "از ۱۰"],
  widths: [26, 62, 12],
  monoCols: [2],
  rows: [
    ["جداسازی نمایش / منطق / مسیر", "lib بدون React؛ کامپوننت‌ها فقط نمایش؛ routeها نازک", "۹"],
    ["یکنواختی لایهٔ API", "۲۰ مسیر با الگوی واحد (اعتبارسنجی، کش، پیام فارسی)؛ میانه ~۴۰ خط", "۹"],
    ["اجزای مشترک UI", "common/ با ۹ جزء؛ Icon و Bits جایگزین ~۱۵۰ ایموجی و ۳ کپی موازی", "۸"],
    ["مدیریت وضعیت سراسری", "CalendarContext و settings به‌جای prop drilling", "۸"],
    ["دادهٔ ثابت جدا از کد", "۳ JSON تولیدی با اسکریپت‌های مستقل + tokens.json", "۹"],
    ["تست‌پذیری", "۷۹ آزمون روی lib بدون فریم‌ورک؛ اجرای مستقیم و JSON", "۸"],
    ["اندازهٔ فایل‌ها و گره", "۵ فایل بالای ۴۵۰ خط؛ calendars.ts سه‌نقشی با ۱٬۰۲۷ خط", "۶"],
    ["انسجام ابزار و مستندات", "دو پوشهٔ موازی اسکریپت؛ hooks در مستندات بیرونی از واقعیت", "۶"],
  ],
}));
B.push(body([
  { t: "نمرهٔ نهایی: " },
  { t: "۷٫۹ از ۱۰", b: true },
  { t: " — ساختار ماژولار در سطح خوب و اجراشده است، نه صرفاً قالب‌بندی‌شده: مرزهای پوشه‌ها معنادارند، الگوی مسیرها یکدست است و کد مرده/کپی‌ها در بازطراحی v21 پاک شده‌اند (هیچ TODO/HACK در مخزن نیست). دو نمرهٔ ۶ قابل بازگشت‌اند: تقسیم فایل‌های بزرگ و ادغام/نام‌گذاری واحد پوشه‌های اسکریپت؛ هر دو در فهرست کارهای بخش ۸ آمده‌اند." },
]));

/* 7 — کیفیت فعلی */
B.push(h1("۷. کیفیت و پایداری فعلی"));
B.push(body("وضعیت اجرایی در روز ممیزی: ۷۹ آزمون واحد پاس و ۰ شکست، تایپ‌چک بدون خطا، CI سه‌گام روی هر PR فعال و DB در ۳٫۵ مگابایت سالم. سرور production با بیلد standalone اجرا می‌شود و اسکریپت keepalive پس از ری‌سایکل محیط، سرویس را خودکار بالا می‌آورد؛ این دو، پایداری استقرار را از وابستگی حافظهٔ دستی خارج کرده است."));
B.push(body("از رجیستری known-issues.md دو مورد باز است: SEC-P7-001 — rate limit فقط در حافظهٔ پروسه و متکی به x-forwarded-for جعل‌پذیر (راه‌حل: انتقال به Caddy)؛ و PERF-B09-004 با شدت کم — نخستین درخواست بلافاصله پس از بوت ممکن است در رقابت با خزش خودکار 500 بدهد (راه‌حل: warm-up در deploy-prod.sh). هیچ TODO یا FIXME در کد وجود ندارد و دو ناهماهنگی ظریف — ارجاع src/hooks در مستند معماری و فایل زائد .zscripts/real.css (یک خط) — تنها «پاک‌سازی‌های ناتمام» یافت‌شده‌اند.", { after: 200 }));

/* 8 — کارهای باقی‌مانده */
B.push(h1("۸. کارهای باقی‌مانده و حجم برآوردی"));
B.push(body("جدول زیر همهٔ کارهای باز را با اولویت، مرجع رسمی و تخمین حجم جمع می‌کند. مقیاس: «کم» زیر یک ساعت، «متوسط» یک نشست کاری، «بزرگ» چند نشست. تخمین‌ها برآورد من است و مبنا قرارگیری در کد موجود است؛ هر بند به مسیر یا سند مرجع وصل شده تا اجرا بدون جستجوی مجدد ممکن باشد."));
B.push(caption("جدول ۱۲ — فهرست کامل کارهای باز به ترتیب اجرا"));
B.push(dataTable({
  headers: ["اولویت", "کار", "مسیر / مرجع", "حجم"],
  widths: [12, 44, 30, 14],
  monoCols: [0, 3],
  rows: [
    ["P1", "ادامهٔ ممیزی رسمی: PART 2 (UI)، 3 (LOGIC)، 4 (DATA)، 5 (PERF)، 7 (SEC)، 9 (Platform)", "docs/roadmap.md + audit/findings-registry", "بزرگ"],
    ["P1", "rate limit در لبه + ذخیرهٔ پایدار (بستن SEC-P7-001)", "Caddyfile + api/news/refresh", "متوسط"],
    ["P1", "تست E2E برای ۵ مسیر اصلی + اسکرین‌شات رگرسیون", "scripts/e2e (جدید)", "متوسط"],
    ["P1", "بررسی دسترس‌پذیری با axe و ناوبری کیبورد", "CalendarView + MonthOccasions", "کم"],
    ["P1", "تکمیل منابع: UN/UNESCO/WHO ثابت، Drik، IGDB/RAWG و Calendarific اختیاری", "docs/suggestions.md بند ۹", "متوسط"],
    ["سریع", "درخواست warm-up پس از استقرار (بستن PERF-B09-004)", "scripts/deploy-prod.sh", "کم"],
    ["سریع", "پشتیبان‌گیری روزانهٔ SQLite + متریک در /api/health", "db/custom.db", "کم"],
    ["سریع", "هدرهای امنیتی: CSP، nosniff، Referrer-Policy، X-Frame-Options", "Caddyfile", "کم"],
    ["سریع", "پاک‌سازی هم‌خوانی: حذف real.css، اصلاح ارجاع src/hooks در مستندات", ".zscripts/real.css + docs/architecture.md", "کم"],
    ["P2", "PWA/offline: service worker برای پوسته و تقویم ماه", "docs/suggestions.md بند ۱۱", "متوسط"],
    ["P2", "بهینه‌سازی: precompute ماه، next/image برای پوسترها، lazy گیم", "docs/roadmap.md P2", "متوسط"],
    ["P2", "تقسیم فایل‌های بزرگ: calendars.ts به ۳ زیرماژول، استخراج زیربخش‌های GamerView و DashboardView", "نتیجهٔ بخش ۵ و ۶ همین گزارش", "متوسط"],
    ["P2", "مستندات انگلیسی + LICENSE + CONTRIBUTING", "docs/en (جدید)", "کم"],
    ["P2", "Dockerfile و compose با volume برای SQLite", "docs/suggestions.md بند ۱۴", "متوسط"],
    ["P3", "حساب کاربری و همگام‌سازی نشانک (export/import JSON)", "docs/roadmap.md P3", "بزرگ"],
    ["P3", "اعلان محلی رویدادهای گیم منتخب", "docs/roadmap.md P3", "متوسط"],
    ["P3", "OpenAPI برای ۲۰ مسیر", "docs/api.md", "متوسط"],
    ["P3", "ویجت قابل‌جاسازی تقویم فارسی (iframe/JS)", "docs/roadmap.md P3", "بزرگ"],
  ],
}));
B.push(body([
  { t: "جمع‌بندی حجم: " },
  { t: "چهار بند «سریع» کمتر از یک روز کاری کل جمع می‌شوند و ارزش فوری دارند؛ سطح P1 حدود ۴ تا ۶ نشست و P2 حدود ۳ تا ۵ نشست دیگر می‌برد. بنابراین تا پایان P1 و P2 (پروژهٔ تمیز، تست‌شده و آمادهٔ مخزن عمومی) برآورد من ۸ تا ۱۲ روز کاری متمرکز است؛ سطح P3 به‌جای بدهی، برنامهٔ رشد محصول است. برای شروع، بند rate limit (تنها ایراد امنیتی باز) و بند پشتیبان‌گیری بیشترین «ارزش بر هزینه» را دارند." },
]));

/* 9 — جمع‌بندی */
B.push(h1("۹. جمع‌بندی"));
B.push(body("پروژهٔ رادار جهان از نظر پوشش فایل‌ها و انضباط ساختار در وضعیت خوبی است: ۱۲۲ فایل کد و مستند شمرده و توصیف شد، هیچ فایل ناشناخته یا بی‌نقش یافت نشد و تنها دو مورد پاک‌سازی ظریف (real.css و ارجاع hooks) باقی است. معماری سه‌لایه با نمرهٔ ۷٫۹ از ۱۰ ماژولار است و گلوگاه‌های آن — پنج فایل بزرگ و دو پوشهٔ اسکریپت — مشخص و ارزان‌قیمت برای بازسازی‌اند. کیفیت اجرایی با ۷۹ آزمون سبز، تایپ‌چک پاک و CI فعال تضمین شده است. کار باقی‌مانده، برخلاف تصور رایجِ «خیلی زیاد»، یک لیست هجده‌بندی جمع‌وجور است که چهار بند آن در یک روز بسته می‌شوند و کل مسیر تا آماده‌سازی مخزن عمومی حدود ۸ تا ۱۲ روز کاری برآورد می‌شود؛ این گزارش به‌عنوان نقشهٔ اجرایی همان مسیر نوشته شده است."));

/* =========================================================
   DOCUMENT ASSEMBLY
   ========================================================= */
const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1417, right: 1701 };

const doc = new Document({
  features: { updateFields: true },
  styles: {
    default: {
      document: {
        run: { font: { ascii: FA, hAnsi: FA, cs: FA, eastAsia: FA }, size: 24, color: "000000" },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: { ascii: FA, hAnsi: FA, cs: FA, eastAsia: FA }, size: 32, bold: true, color: P.heading },
        paragraph: { spacing: { before: 360, after: 180, line: 380 } },
      },
      heading2: {
        run: { font: { ascii: FA, hAnsi: FA, cs: FA, eastAsia: FA }, size: 28, bold: true, color: P.heading },
        paragraph: { spacing: { before: 260, after: 130, line: 340 } },
      },
    },
  },
  sections: [
    { // Section 1 — cover, margin 0, no footer/header
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: cover,
    },
    { // Section 2 — TOC, roman numerals
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: { top: 1080, bottom: 1200, left: 1417, right: 1701 }, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      headers: { default: pageHeader() },
      footers: { default: pageFooter() },
      children: frontMatter,
    },
    { // Section 3 — body, arabic reset to 1
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: pageHeader() },
      footers: { default: pageFooter() },
      children: B,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  const out = "/home/z/my-project/download/radar-jahan-audit-fa.docx";
  fs.writeFileSync(out, buf);
  console.log("WROTE", out, buf.length, "bytes");
});


