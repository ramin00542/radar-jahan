/* گزارش وضعیت و پیشنهادهای «رادار جهان» + گزارش پلاگین‌های Figma و Canva
   Persian RTL report — docx-js per DOCX skill (R1 cover recipe, 3-section numbering) */
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, PageNumber, NumberFormat, AlignmentType, HeadingLevel,
  WidthType, BorderStyle, ShadingType, SectionType, TableOfContents,
  TableLayoutType, PageBreak,
} = require("docx");
const fs = require("fs");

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
function dataTable({ headers, rows, widths, zebra = true }) {
  const mk = (t, o) => new TableCell({
    width: { size: o.w, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, fill: o.fill ?? "FFFFFF" },
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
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
        })),
      })),
    ],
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
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) + 320 : 0; // +320: subtitle wraps to 2 lines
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
  // 1. top whitespace (dynamic)
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  // 2. English label with accent bottom border (right-aligned physical)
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
  // 3. main title lines (dynamic size, RTL start = right)
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      bidirectional: true,
      indent: { right: padR, left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [faRun(titleLines[i], { size: titleSize, bold: true, color: P.titleColor })],
    }));
  }
  // 4. subtitle
  if (config.subtitle) {
    children.push(new Paragraph({
      bidirectional: true,
      indent: { right: padR, left: padL },
      spacing: { after: 800, line: 340, lineRule: "atLeast" },
      children: [faRun(config.subtitle, { size: 24, color: P.subtitleColor })],
    }));
  }
  // 5. meta lines with accent border on the right (RTL mirror of R1 left bar)
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      bidirectional: true,
      indent: { right: padR + 200, left: padL },
      spacing: { after: 80, line: 300, lineRule: "atLeast" },
      border: { right: accentRight },
      children: [faRun(line, { size: 24, color: P.metaColor })],
    }));
  }
  // 6. bottom whitespace (dynamic)
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  // 7. footer with top accent separator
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
    children: [faRun("گزارش وضعیت و پیشنهادها — پروژهٔ رادار جهان", { size: 18, color: P.gray })],
  })],
});

/* =========================================================
   CONTENT
   ========================================================= */
const cover = buildCoverR1RTL({
  englishLabel: "RADAR JAHAN — PROJECT REPORT",
  title: "گزارش وضعیت و پیشنهادهای رادار جهان",
  subtitle: "وضعیت فنی، ایرادهای باز، پیشنهادهای رابط کاربری و توانایی‌های پلاگین‌های Figma و Canva",
  metaLines: [
    "مخزن: ramin00542/radar-jahan — شاخهٔ main",
    "آخرین کامیت: a04e234 (۴۷ کامیت) — ۲۳ دسامبر ۲۰۲۶",
    "کیفیت: ۷۹ آزمون واحد سبز — CI فعال — tsc/eslint پاک",
    "تاریخ گزارش: ۲۴ دسامبر ۲۰۲۶ (۳ دی ۱۴۰۵)",
  ],
  footerLeft: "رادار جهان — سیستم طراحی v3 «شفق رادار»",
  footerRight: "تهیه‌شده با Z.ai",
});

/* ---- front matter: TOC (roman) ---- */
const frontMatter = [
  new Paragraph({
    bidirectional: true, alignment: AlignmentType.CENTER,
    spacing: { before: 160, after: 160, line: 360, lineRule: "atLeast" },
    children: [faRun("فهرست مطالب", { bold: true, size: 32, color: P.heading })],
  }),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-1" }),
  hint("توجه: فهرست با کد فیلد ساخته شده است؛ برای شمارهٔ دقیق صفحات، راست‌کلیک روی فهرست و «به‌روزرسانی فیلد» را بزنید."),
];

/* ---- body ---- */
const B = [];

/* 1 — خلاصهٔ مدیریتی */
B.push(h1("۱. خلاصهٔ مدیریتی"));
B.push(body("پروژهٔ «رادار جهان» در پایان ۲۳ دسامبر ۲۰۲۶ به نقطهٔ پایداری رسیده است: ۴۷ کامیت روی شاخهٔ main، بازطراحی کامل ظاهر با سیستم طراحی v3 «شفق رادار» (توکن‌محور، سازگار با Tokens Studio)، هرس وابستگی‌ها از حدود ۶۰ به ۱۰ بستهٔ runtime، پاک‌سازی تاریخ گیت (از ۴۳۸ مگابایت به حدود ۱۹ مگابایت)، رفع ۱۲ باگ ثبت‌شدهٔ رابط کاربری، CI سه‌مرحله‌ای روی GitHub و ۷۹ آزمون واحد سبز. ایرادهای P0 مستند پیشین — کلید پیش‌فرض ادمین، شکست Promise.all در upsert، رشد بی‌رویهٔ لاگ و وابستگی node:crypto در Edge — در کد بسته شده‌اند و شواهد آن‌ها در کامیت‌ها موجود است."));
B.push(body([
  { t: "با این حال، راستی‌آزمایی مستقیم امروز (۲۴ دسامبر) نشان می‌دهد یک مورد بحرانی در عمل باز است: " },
  { t: "پروسهٔ زندهٔ سرور روی پورت ۳۰۰۰ در حالت dev است", b: true },
  { t: " و آرتیفکت production یعنی next-service-dist/server.js روی دیسک موجود نیست؛ یعنی PLAT-B09-001/002 پس از ری‌استارت پلتفرم دوباره به حالت قبل برگشته است. انتشار به گیت‌هاب هم انجام نشده (شاخهٔ origin/main در مخزن محلی ثبت نشده است) و اعمال رمز جدید ADMIN_PASSWORD نیازمند همان ری‌استارت است." },
]));
B.push(body("هر دو پلاگین خواسته‌شده متصل و آمادهٔ کار هستند: Figma با حساب ramin00542@gmail.com و Canva با تیم فعال شما؛ در حساب Canva ارائهٔ «رادار جهان — Design System v3 (شفق رادار)» از قبل ساخته و در ۲۳ دسامبر به‌روزرسانی شده است. محدودیت اصلی دو پلاگین شفاف است: در Figma ساخت فایل از صفر ممکن نیست و ابزارها برای خواندن، تحلیل، کامنت‌گذاری و خروجی‌گیری‌اند؛ در Canva آپلود مستقیم فایل جدید از این محیط انجام نمی‌شود و ساخت طراحی بر پایهٔ قالب/ابعاد سفارشی است. با این حال کل چرخهٔ «توکن → طراحی → دارایی بصری → بازبینی» پوشش‌داده می‌شود."));
B.push(body("پیشنهاد ترتیب اجرای این گزارش: نخست بازسازی آرتیفکت production و ری‌استارت سرویس (که هم PLAT-B09 را می‌بندد و هم رمز جدید را فعال می‌کند)، سپس push به main، هم‌راستاسازی مستندات وضعیت با شواهد، و پس از آن ورود به فاز دارایی‌های بصری با Canva و راستی‌آزمایی توکن‌های طراحی در Figma.", { after: 200 }));

/* 2 — وضعیت فعلی */
B.push(h1("۲. وضعیت فعلی پروژه — راستی‌آزمایی ۲۴ دسامبر ۲۰۲۶"));
B.push(h2("۲-۱. مخزن، آزمون و CI"));
B.push(body("داده‌های این بخش به‌صورت مستقیم از مخزن محلی در همان روز تهیهٔ گزارش استخراج شده و مبنای داوری بخش‌های بعدی است."));
B.push(caption("جدول ۱ — فکت‌های مخزن در ۲۴ دسامبر ۲۰۲۶"));
B.push(dataTable({
  headers: ["مورد", "وضعیت مشاهده‌شده"],
  widths: [30, 70],
  rows: [
    ["مخزن مبدأ", "origin = github.com/ramin00542/radar-jahan.git"],
    ["شاخه‌ها", "فقط main محلی؛ شاخهٔ origin/main ثبت نشده — انتشار انجام نشده"],
    ["تعداد کامیت", "۴۷ (آخرین: a04e234 — CI، hash.ts، هم‌راستاسازی roadmap)"],
    ["تغییرات کارگاه", "فقط فایل‌های ابزار تولید همین گزارش (package.json/bun.lock)"],
    ["آزمون واحد", "۷۹ مورد — سبز در آخرین راستی‌آزمایی مستند"],
    ["CI", "lint + typecheck + test در هر PR (.github/workflows/ci.yml)"],
    ["مستندات", "۱۴ سند فارسی در docs/ (معماری، API، پایگاه داده، استقرار، طراحی و…)"],
  ],
}));
B.push(h2("۲-۲. سرور زنده و فضای دیسک"));
B.push(body([
  { t: "خروجی ps امروز نشان می‌دهد سرویس روی :3000 با «bun run dev → next dev» و next-server اجرا می‌شود و پوشهٔ next-service-dist خالی است؛ یعنی سرویس production مستند در changelog در حال حاضر برقرار نیست. " },
  { t: "خبر خوب:", b: true },
  { t: " فایل dev.log دیگر وجود ندارد (دستور tee از اسکریپت dev حذف شده و لاگ کوئری پریسما به فلگ DB_DEBUG وصل است)، پس ریشهٔ رشد لاگ واقعاً بسته است. برای بازگشت به production، فقط یک بار بیلد و کپی آرتیفکت لازم است (بخش ۳-۲)." },
]));
B.push(caption("جدول ۲ — تفکیک فضای دیسک پروژه (۱٫۲ گیگابایت)"));
B.push(dataTable({
  headers: ["مسیر", "حجم", "نقش و حکم"],
  widths: [22, 14, 64],
  rows: [
    ["node_modules/", "821MB", "وابستگی‌ها — برای اجرا و توسعه لازم است؛ حذف نمی‌شود"],
    [".next/", "292MB", "کش dev/بیلد — پس از استقرار production قابل پاک‌سازی (~۲۵۰MB)"],
    [".git/", "36MB", "تاریخچه — پس از پاک‌سازی قبلی بلاب‌ها سالم و کم‌حجم است"],
    ["upload/", "9.2MB", "ورودی کاربر — خارج از مخزن"],
    ["db/", "4.0MB", "SQLite اجرایی — با gitignore از انتشار مستثناست (قبلاً ۸۳MB بود)"],
    ["src/ + docs/", "~1.4MB", "سورس و مستندات — هستهٔ ارزشی پروژه"],
  ],
}));
B.push(h2("۲-۳. وضعیت اتصال دو پلاگین"));
B.push(body("Figma متصل است؛ هویت تأییدشده: ramin00542@gmail.com. تا امروز هیچ فایل فیگمای مرتبط با پروژه به این محیط معرفی نشده، اما فایل design/tokens.json دقیقاً در قالب افزونهٔ Tokens Studio آمادهٔ import است. Canva نیز متصل است و بررسی زندهٔ حساب نشان می‌دهد سه طراحی موجود است که یکی از آن‌ها ارائهٔ یک‌صفحه‌ای با عنوان «رادار جهان — Design System v3 (شفق رادار)» است و در ۲۳ دسامبر به‌روزرسانی شده؛ دو طراحی دیگر بدون عنوان و قدیمی‌ترند. جزئیات توانایی‌ها در بخش‌های ۵ و ۶ آمده است."));

/* 3 — ایرادهای باز */
B.push(h1("۳. ایرادهای باز و اقدام‌های اصلاحی"));
B.push(h2("۳-۱. جدول ایرادهای باز"));
B.push(body("جدول زیر وضعیت واقعی امروز است؛ دو مورد نخست با شواهد زندهٔ سرور تأیید شده و بقیه از مستندات known-issues و بررسی مستقیم کد و مخزن به‌دست آمده است."));
B.push(caption("جدول ۳ — ایرادهای باز به ترتیب اولویت (راستی‌آزمایی ۲۴ دسامبر)"));
B.push(dataTable({
  headers: ["کد", "شدت", "موضوع", "شواهد و اقدام"],
  widths: [16, 10, 26, 48],
  rows: [
    ["PLAT-B09-001", "بحرانی", "سرو dev روی :3000", "ps: bun run dev → next dev — اقدام: بیلد production و ری‌استارت (بند ۳-۲)"],
    ["PLAT-B09-002", "بحرانی", "نبود آرتیفکت production", "ls: next-service-dist/server.js موجود نیست — اقدام: اجرای scripts build و کپی standalone + static + public"],
    ["OPS-ENV-01", "متوسط", "ADMIN_PASSWORD جدید فعال نشده", "تغییر .env فقط با ری‌استارت اعمال می‌شود — در همان ری‌استارت بند ۳-۲ بسته می‌شود"],
    ["SEC-P7-01", "متوسط", "محدودساز نرخ حافظه‌ای + x-forwarded-for جعل‌پذیر", "rate limit 1/min/IP در حافظه؛ پس از ری‌استارت صفر می‌شود — اقدام: انتقال به Caddy و ذخیرهٔ پایدار"],
    ["GIT-PUSH-01", "بالا", "انتشار به گیت‌هاب انجام نشده", "git branch -a فقط main محلی — اقدام: git push -u origin main با اعتبارنامه"],
    ["DOC-SYNC-01", "کم", "جدول وضعیت known-issues.md کهنه است", "roadmap فیکس PLAT را اعلام می‌کند اما سرور زنده dev است — اقدام: به‌روزرسانی جدول با شواهد امروز"],
  ],
}));
B.push(body("موارد بسته‌شده که امروز دوباره راستی‌آزمایی شد: LOGIC-B09-001 (Promise.allSettled در upsert.ts)، HIDDEN-B09-001 (فایل dev.log دیگر وجود ندارد)، HIDDEN-B09-003 (day.ts و translate.ts به هش خالص FNV-1a در src/lib/hash.ts منتقل شده‌اند)، کلید پیش‌فرض ادمین (حذف fallback و اجبار به ADMIN_PASSWORD) و پوشهٔ قدیمی scripts/pkg (امروز اصلاً وجود ندارد). این پنج مورد را می‌توان در جدول registry با وضعیت VERIFIED ثبت کرد."));
B.push(h2("۳-۲. برنامهٔ بازگشت به production (پنج گام)"));
B.push(body("۱) اجرای بیلد تولیدی طبق package.json: «next build» و کپی .next/static و public داخل .next/standalone. ۲) کپی نتیجه به next-service-dist/ مطابق قرارداد start.sh تا fallback به dev غیرفعال شود. ۳) هم‌راستاسازی post-commit hook با همان مسیر. ۴) ری‌استارت سرویس — با همین یک ری‌استارت، ADMIN_PASSWORD جدید هم فعال می‌شود. ۵) راستی‌آزمایی: ps باید standalone را نشان دهد، هش assetها تولیدی باشد و curl به مسیر health پاسخ دهد. نکتهٔ حفاظتی مستند را هم رعایت کنید: تا پیش از استقرار، بیلد موجود را پاک نکنید."));
B.push(h2("۳-۳. پیشنهادهای تازهٔ عملیاتی و امنیتی"));
B.push(body([
  { t: "هدرهای امنیتی در Caddy: ", b: true },
  { t: "در Caddyfile موجود، ستون فقرات CSP (block-all منابع ثالث جز self و تصاویر پوسترها)، X-Content-Type-Options: nosniff، Referrer-Policy: strict-origin-when-cross-origin و X-Frame-Options: DENY اضافه شود؛ هزینهٔ چند دقیقه است و سطح امنیت انتشار عمومی را واقعاً بالا می‌برد." },
]));
B.push(body([
  { t: "پشتیبان‌گیری خودکار SQLite: ", b: true },
  { t: "یک تایمر روزانه با دستور sqlite3 .backup و نگهداشت هفت‌روزی کافی است؛ پایگاه دادهٔ کناری فایل است و پس از خرابی دیسک یا جابجایی سرور تنها راه بازگشت دادهٔ اخبار و مناسبت‌ها همین پشتیبان است. مسیر /api/health از قبل در src/app/api/health وجود دارد؛ افزودن متریک ساده (تعداد مقالات، آخرین کراول) به آن، مانیتورینگ را کامل می‌کند." },
]));
B.push(body([
  { t: "تست E2E و دسترس‌پذیری: ", b: true },
  { t: "پیشنهاد مستندِ Playwright (پنج سناریوی داشبورد، تقویم، مناسبت‌ها، گیم و موبایل ۳۷۵px) هنوز اجرا نشده و پس از استقرار production ارزش بیشتری دارد، چون رگرسیون بصری v3 را قفل می‌کند. در همان نوبت، اجرای axe و بازبینی ناوبری کیبورد در CalendarView و MonthOccasions، موارد a11y باقی‌مانده را مشخص می‌کند." },
]));

/* 4 — UI suggestions */
B.push(h1("۴. پیشنهادهای بهبود رابط کاربری و تجربهٔ کاربری"));
B.push(body("سیستم طراحی v3 «شفق رادار» پایهٔ مناسبی ساخته است: توکن‌های رنگ (مشکی رصدخانه‌ای #04060B، سبز رادار #34D399، فیروزه‌ای شفق #2DD4BF، طلایی، آبی زنده)، مقیاس شعاع ۱۲ تا ۲۴، سه سطح سایه + هالهٔ برند، تایپوگرافی وزیرمتن با ارتفاع خط ۱۷۰٪ برای متن و شبکهٔ فاصلهٔ ۸pt با منحنی حرکت Swift-Out. پیشنهادهای این بخش روی همین پایه سوار می‌شوند و هیچ‌کدام نیازمند شکستن توکن‌ها نیست."));
B.push(body([
  { t: "تم روشن اختیاری: ", b: true },
  { t: "v3 تاریک‌محور است و برای شب‌خوانی عالی؛ اما برای استفادهٔ روز و کاربرانی با حساسیت بصری، نسخهٔ روشن با همان توکن‌ها (وارونگی سطوح ink/surface) به‌صورت گزینهٔ تنظیمات ارزش دارد. چون کل رنگ‌ها توکن‌محور شده‌اند، هزینهٔ پیاده‌سازی پایین و ریسک ناهماهنگی کم است." },
]));
B.push(body([
  { t: "حالت‌های بارگذاری اسکلتونی: ", b: true },
  { t: "تیکر اخبار، RatesTicker و کارت خبر هنگام فیدهای کند «جای خالی» می‌سازند؛ اسکلتون با همان شعاع card و ارتفاع معادل محتوا، حس سرعت را به‌محض ورود کاربر تثبیت می‌کند و پرش چیدمان (CLS) را هم کم می‌کند." },
]));
B.push(body([
  { t: "نشان تازگی داده: ", b: true },
  { t: "پیشنهاد شمارهٔ ۸ مستندات (بج «آخرین کراول: X» در MonthOccasions و SourcesPanel و پیام صادقانهٔ «دادهٔ کهنه» با زمان دقیق در خطا) هنوز پیاده نشده و ارزان‌ترین اقدام برای اعتمادسازی است؛ برای کاربرِ تقویم، دانستن «چقدر داده تازه است» هم‌ارز دقت خود تقویم است." },
]));
B.push(body([
  { t: "احترام به prefers-reduced-motion: ", b: true },
  { t: "انیمیشن شفق و رادار Hero و حرکت تیکرها باید برای کاربرانی که کاهش حرکت را در سیستم‌عامل تنظیم کرده‌اند متوقف یا آهسته شود؛ همین یک رسانه‌کوئری، دسترس‌پذیری را بدون حذف هویت بصری برآورده می‌کند." },
]));
B.push(body([
  { t: "مبدل تاریخ یک‌ضربه‌ای: ", b: true },
  { t: "در پنل مبدل، دکمهٔ «کپی» کنار نتیجهٔ هر تقویم و حالت «چسبان» نتایج چهار تقویم کنار هم، پرکاربردترین قابلیت ابزاری پروژه را به رفتار مصرفی نزدیک می‌کند؛ کاربر امروز مجبور است تاریخ را دستی انتخاب و بازنویسی کند." },
]));
B.push(body([
  { t: "کنترل اندازهٔ قلم: ", b: true },
  { t: "کف فعلی ۱۱px خوب است اما برای کاربران مسن‌تر سه پلهٔ «کوچک/متوسط/بزرگ» با متغیر CSS ریشه‌ای در تنظیمات کافی است؛ چون همهٔ مقیاس‌ها توکن‌اند، این قابلیت با یک متغیر و یک سلکتور ساده به همهٔ صفحات اعمال می‌شود." },
]));
B.push(body([
  { t: "روند نرخ ارز و کارت «امروز»: ", b: true },
  { t: "یک sparkline کوچک ۲۴ساعته در RatesTicker جهت حرکت را بدون عدد اضافه می‌گوید؛ و کارت «امروز» در داشبورد که مناسبت‌های همان روز + فاصلهٔ تا رویداد بعدی گیم را نشان دهد، رفتار بازدید روزانه را شکل می‌دهد. هر دو فقط از داده‌های موجود مصرف می‌کنند و نیازی به منبع جدید ندارند." },
]));
B.push(body([
  { t: "خروجی تصویری تقویم: ", b: true },
  { t: "دکمهٔ «اشتراک تصویر ماه» که نمای ماه انتخابی را به‌صورت PNG با برند تولید کند، رشد ارگانیک پروژه را برای شبکه‌های اجتماعی فعال می‌کند و دقیقاً به سناریوی دارایی‌های Canva در بخش ۶ وصل می‌شود." },
]));

/* 5 — Figma */
B.push(h1("۵. گزارش پلاگین Figma — چه کارهایی ممکن است"));
B.push(h2("۵-۱. وضعیت اتصال"));
B.push(body("پلاگین متصل است و هویت حساب به ramin00542@gmail.com تأیید شد. چون هنوز فایل فیگمایی برای پروژه ساخته یا معرفی نشده، فهرست فایل‌های شما از این محیط قابل مرور نیست؛ به‌محض آنکه لینک یک فایل یا صفحهٔ تیم فیگما را بدهید، تمام توانایی‌های جدول زیر روی همان فایل فعال می‌شود. برای شروع، فایل design/tokens.json مخزن از قبل در قالب استاندارد Tokens Studio نوشته شده و با import در افزونهٔ Tokens Studio، همهٔ رنگ/شعاع/سایه/تایپ/فاصله/حرکت v3 به فیگما منتقل می‌شود."));
B.push(h2("۵-۲. توانایی‌ها به تفکیک"));
B.push(caption("جدول ۴ — توانایی‌های پلاگین Figma و کاربرد مستقیم در رادار جهان"));
B.push(dataTable({
  headers: ["گروه", "چه کارهایی", "کاربرد در پروژه"],
  widths: [20, 44, 36],
  rows: [
    ["کشف و مرور", "استخراج file_key و node_id از هر لینک فیگما؛ فهرست پروژه‌های تیم و فایل‌های پروژه", "یافتن سریع فایل طراحی بدون جستجوی دستی"],
    ["خواندن فایل", "متادیتا، JSON کامل یا عمق‌محدود نودها، تاریخچهٔ نسخه‌ها", "بررسی دقیق لایه‌ها و مقایسهٔ نسخه‌ها برای راستی‌آزمایی طراحی"],
    ["توکن و متغیر", "استخراج Design Tokens از فایل، تبدیل مستقیم توکن‌ها به پیکربندی Tailwind، خواندن متغیرهای محلی/منتشرشده و استایل‌های کتابخانه", "هم‌سنجی توکن‌های فیگما با design/tokens.json و تولید خودکار تم Tailwind پس از هر تغییر طراحی"],
    ["رندر و خروجی", "PNG/JPG/SVG/PDF از هر نود تا مقیاس ۴x؛ دانلود گروهی", "تصاویر مرجع پیاده‌سازی و اسناد docs بدون اسکرین‌شات دستی"],
    ["پروتوتایپ", "استخراج تعامل‌ها، ترنزیشن‌ها و حالت‌های واریانت", "دقیق‌کردن رفتار BottomSheet و تب‌ها در پیاده‌سازی"],
    ["همکاری", "خواندن و افزودن کامنت + ری‌اکشن روی فایل", "بازبینی طراحی مستقیم داخل فیگما با پیوند به این گزارش"],
    ["تحویل کد", "ساخت و به‌روزرسانی Dev Resources (پیوند Jira/GitHub به نود)", "اتصال هر نود طراحی به کامپوننت متناظر در src/components"],
    ["تحلیل سازمانی", "لاگ فعالیت سازمان Enterprise و آمار استفادهٔ کتابخانه (نیازمند پلن Enterprise)", "برای تیم تک‌نفره فعلاً کاربرد عملی ندارد"],
  ],
}));
B.push(h2("۵-۳. محدودیت‌ها"));
B.push(body("این پلاگین «خواننده و داور» است، نه «سازنده»: ساخت فایل، فریم یا ویرایش لایه‌ها از طریق ابزارهای موجود ممکن نیست؛ هر تغییر طراحی باید در خود فیگما (یا با import توکن‌ها در Tokens Studio) انجام شود و من پس از آن می‌توانم استخراج، راستی‌آزمایی، رندر و کامنت‌گذاری کنم. همچنین دسترسی به فایل‌های شما بدون ارائهٔ لینک فایل یا شناسهٔ تیم ممکن نیست و بخش تحلیل کتابخانه به پلن Enterprise نیاز دارد."));
B.push(h2("۵-۴. سناریوی پیشنهادی برای رادار جهان"));
B.push(body("سناریوی اجرایی چهار قدم دارد: (۱) شما tokens.json را در افزونهٔ Tokens Studio یک فایل فیگمای خالی import می‌کنید — چند دقیقه بیشتر نمی‌برد؛ (۲) لینک همان فایل را می‌دهید و من با خواندن JSON و استخراج توکن‌ها، تطابق فیگما با v3 را راستی‌آزمایی و تفاوت‌ها را گزارش می‌کنم؛ (۳) در همان فایل صفحات داشبورد/تقویم/اخبار را با کامپوننت‌ها می‌چینید و من از هر صفحه خروجی PNG/SVG برای docs می‌گیرم و Dev Resource هر بخش را به کامپوننت متناظر وصل می‌کنم؛ (۴) از آن پس هر تغییر طراحی، با تبدیل توکن به Tailwind مستقیم به کد می‌رسد و چرخهٔ طراحی↔کد بسته می‌شود."));

/* 6 — Canva */
B.push(h1("۶. گزارش پلاگین Canva — چه کارهایی ممکن است"));
B.push(h2("۶-۱. وضعیت اتصال و موجودی حساب"));
B.push(body("پلاگین متصل است و با فهرست‌گیری زنده، سه طراحی در حساب شما یافت شد: ارائهٔ «رادار جهان — Design System v3 (شفق رادار)» (یک صفحه، آخرین به‌روزرسانی ۲۳ دسامبر) و دو طراحی بی‌عنوان قدیمی‌تر. یعنی پایهٔ برند در Canva از قبل ساخته شده و می‌توان همین ارائه را به مجموعهٔ کامل دارایی‌های برند تبدیل کرد."));
B.push(h2("۶-۲. توانایی‌ها به تفکیک"));
B.push(caption("جدول ۵ — توانایی‌های پلاگین Canva"));
B.push(dataTable({
  headers: ["گروه", "چه کارهایی"],
  widths: [24, 76],
  rows: [
    ["ساخت طراحی", "از پیش‌تنظیم (سند، ایمیل، وایت‌بورد، ارائه)، با ابعاد سفارشی تا ۸۰۰۰px، با درج یک asset تصویری موجود، کپی یک طراحی موجود یا از قالب برند"],
    ["مدیریت", "فهرست و جستجوی طراحی‌ها، مرور پوشه‌ها، متادیتا و لینک ویرایش/نمایش، شمارش و فهرست صفحات، متادیتای asset"],
    ["خروجی گرفتن", "PDF (A4/A3/Letter/Legal)، JPG و PNG (با پس‌زمینهٔ شفاف و ترکیب تک‌تصویری)، GIF، PPTX، MP4 تا کیفیت 4K، CSV و HTML برای اسناد"],
    ["داده و قالب", "خواندن dataset فیلدهای autofill طراحی برای پرکردن قالبی خودکار؛ کپی صفحه‌های مشخص از یک طراحی"],
    ["همکاری", "خواندن پاسخ‌های کامنت (API پیش‌نمایش)"],
  ],
}));
B.push(h2("۶-۳. محدودیت‌ها"));
B.push(body("آپلود مستقیم فایل جدید (مثلاً لوگوی SVG پروژه) از این محیط در ابزارهای فعلی وجود ندارد؛ asset فقط از شناسهٔ تصاویر موجود کتابخانهٔ Canva شما درج می‌شود — البته راه‌حل ساده این است که لوگو را یک بار در خود Canva آپلود کنید تا به asset تبدیل شود. شروع import از URL هم در ابزارها نیست و فقط پیگیری وضعیت jobهای موجود ممکن است. محتوای داخل طراحی نیز به قالب/پیش‌تنظیم وابسته است؛ برای ترکیب کامل آزاد، طراحی پایه در خود Canva ساخته می‌شود و خروجی‌گیری و نسخه‌سازی خودکار با پلاگین انجام می‌گیرد. کیفیت pro خروجی هم به عناصر premium و پلن حساب وابسته است."));
B.push(h2("۶-۴. سناریوی پیشنهادی برای رادار جهان"));
B.push(body("بستهٔ دارایی‌های انتشار را با ابعاد استاندارد می‌توان همین‌جا تولید کرد: آیکون برنامهٔ ۵۱۲×۵۱۲ و نسخهٔ maskable، گرافیک معرفی Google Play در ۱۰۲۴×۵۰۰، بنر شبکه‌های اجتماعی ۱۵۰۰×۵۰۰، اسکرین‌شات‌های تبلیغاتی ۱۰۸۰×۱۹۲۰ برای پلی‌استور و ارائهٔ کوتاه معرفی برای اشتراک‌گذاری. جریان پیشنهادی: نسخهٔ PNG لوگو (download/radar-jahan-assets/icon-512.png موجود است) را یک بار در Canva آپلود کنید؛ من ارائهٔ جدید با قالب/ابعاد مشخص می‌سازم، asset را درج می‌کنم، برای هر اندازه یک صفحه می‌سازم و کل مجموعه را هم‌زمان به PNG و PPTX خروجی می‌گیرم؛ فایل‌ها مستقیم به پوشهٔ download پروژه برمی‌گردند."));

/* 7 — roadmap */
B.push(h1("۷. نقشهٔ گام‌های بعدی"));
B.push(body("ترتیب زیر هم‌راستا با ترتیب قفل‌شدهٔ پروژه است و هر گام به شواهد همین گزارش وصل شده؛ هزینه‌ها مقیاس نسبی‌اند (کم = زیر یک ساعت، متوسط = یک نشست کاری)."));
B.push(caption("جدول ۶ — گام‌های پیشنهادی به ترتیب اجرا"));
B.push(dataTable({
  headers: ["اولویت", "اقدام", "خروجی", "هزینه"],
  widths: [12, 44, 30, 14],
  rows: [
    ["۱", "بیلد production، کپی به next-service-dist، هم‌راستاسازی hook، ری‌استارت", "بسته‌شدن PLAT-B09-001/002 و فعال‌شدن ADMIN_PASSWORD", "کم"],
    ["۲", "git push -u origin main", "انتشار ۴۷ کامیت + فعال‌شدن CI روی گیت‌هاب", "کم"],
    ["۳", "به‌روزرسانی known-issues.md با شواهد امروز", "مستند وضعیت دقیق؛ ثبت VERIFIED موارد بسته‌شده", "کم"],
    ["۴", "آپلود لوگو در Canva و ساخت بستهٔ دارایی‌ها (جدول سناریو ۶-۴)", "آیکون/بنر/اسکرین‌شات استور + خروجی PNG و PPTX", "کم"],
    ["۵", "import توکن‌ها در فیگما و راستی‌آزمایی با پلاگین", "چرخهٔ طراحی↔کد بسته می‌شود (سناریو ۵-۴)", "کم"],
    ["۶", "E2E Playwright پنج سناریو + audit دسترس‌پذیری", "قفل‌شدن رگرسیون بصری v3", "متوسط"],
    ["۷", "rate limit در Caddy + ذخیرهٔ پایدار", "بسته‌شدن SEC-P7-01", "متوسط"],
    ["۸", "پشتیبان‌گیری روزانهٔ SQLite + متریک /api/health", "بازیابی‌پذیری داده و مانیتورینگ", "کم"],
    ["۹", "LICENSE و CONTRIBUTING و docs انگلیسی", "آمادگی مخزن عمومی", "کم"],
  ],
}));

/* 8 — جمع‌بندی */
B.push(h1("۸. جمع‌بندی"));
B.push(body("پروژه از نظر کد، تست، مستندات و سیستم طراحی در وضعیت خوبی است و اکثر P0های مستند واقعاً بسته‌اند؛ تنها شکاف عملی، بازگشت سرویس به حالت production پس از ری‌استارت پلتفرم و عدم انتشار به گیت‌هاب است که هر دو با کمترین هزینه در یک نشست بسته می‌شوند. پس از آن، دو پلاگین متصل Figma و Canva دقیقاً حلقه‌های میانی نقشهٔ راه‌اند: فیگما برای بستن چرخهٔ توکن↔کد و بازبینی طراحی، و Canva برای تولید سریع دارایی‌های برند و استور. پیشنهادهای رابط کاربری بخش ۴ نیز همگی روی توکن‌های v3 سوارند و به‌ترتیب هزینه/اثر قابل اجرا هستند."));

/* ---------- document ---------- */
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
  const out = "/home/z/my-project/download/radar-jahan-report-fa.docx";
  fs.writeFileSync(out, buf);
  console.log("WROTE", out, buf.length, "bytes");
});
