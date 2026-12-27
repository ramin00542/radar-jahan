/**
 * اسکریپت ساخت دادهٔ «روزهای خاص و عجیب + ملی» از ویکی‌داده (بخش ۱۰ مشخصات)
 *
 * منبع: Wikidata SPARQL — property P837 («day in year for periodic occurrence»)
 * اعتبار: «مشارکتی» (CC0 / CC BY-SA) — طبق مشخصات این ردیف‌ها مشارکتی برچسب می‌خورند
 * خروجی: src/data/occasions-wikidata.json — با URL منبع واقعی هر آیتم (wikidata.org/wiki/QID)
 *
 * اجرا: bunx tsx scripts/build-occasions-wikidata.ts
 * (هفتگی قابل اجراست؛ خروجی در گیت ذخیره می‌شود و ران‌تایم نیازی به SPARQL ندارد)
 */
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const SPARQL = `
SELECT ?item ?itemLabel ?fa ?day ?dayLabel ?desc ?classLabel ?sl WHERE {
  ?item wdt:P837 ?day .
  ?item wikibase:sitelinks ?sl .
  FILTER(?sl >= 6)
  ?item wdt:P31 ?class .
  OPTIONAL { ?item rdfs:label ?fa . FILTER(LANG(?fa) = "fa") }
  OPTIONAL { ?item schema:description ?desc . FILTER(LANG(?desc) = "en") }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 1200
`;

const UA = "WorldRadar/1.0 (world radar calendar; contact@example.org)";

interface WdRow {
  qid: string;
  titleEn: string;
  titleFa: string | null;
  month: number;
  day: number;
  desc: string | null;
  classLabel: string;
  sitelinks: number;
  sourceUrl: string;
}

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};

function parseDayLabel(label: string): { month: number; day: number } | null {
  const s = label.trim();
  // "March 10" / "10 March"
  let m = s.match(/^([A-Za-z]+)\s+(\d{1,2})$/);
  if (m && MONTHS[m[1].toLowerCase()]) return { month: MONTHS[m[1].toLowerCase()], day: Number(m[2]) };
  m = s.match(/^(\d{1,2})\s+([A-Za-z]+)$/);
  if (m && MONTHS[m[2].toLowerCase()]) return { month: MONTHS[m[2].toLowerCase()], day: Number(m[1]) };
  return null;
}

/** فیلتر کیفیت: فقط ردیف‌هایی که واقعاً «روز/هفته/ماه خاص» هستند (نه شرکت/سیاره/…) */
function isObservanceLike(titleEn: string, desc: string | null, classLabel: string): boolean {
  const hay = `${titleEn} ${desc ?? ""} ${classLabel}`.toLowerCase();
  if (/\b(company|planet|asteroid|album|film|song|video game|band|ship|bridge|stadium|award)\b/.test(hay)) return false;
  return /\b(day|observance|holiday|week|month|anniversary|commemoration)\b/.test(hay);
}

async function main() {
  const url = `https://query.wikidata.org/sparql?query=${encodeURIComponent(SPARQL)}&format=json`;
  console.log("→ querying WDQS …");
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/sparql-results+json" } });
  if (!res.ok) {
    console.error(`WDQS HTTP ${res.status} — خروجی قبلی حفظ می‌شود`);
    process.exit(1);
  }
  const json = (await res.json()) as {
    results: { bindings: Record<string, { value: string }>[] };
  };
  const seen = new Set<string>();
  const rows: WdRow[] = [];
  for (const b of json.results.bindings) {
    const qid = b.item?.value?.split("/").pop() ?? "";
    const titleEn = b.itemLabel?.value ?? "";
    const dayLabel = b.dayLabel?.value ?? "";
    if (!qid || !titleEn || titleEn.startsWith("Q")) continue;
    const md = parseDayLabel(dayLabel);
    if (!md) continue;
    const key = `${titleEn.toLowerCase()}|${md.month}-${md.day}`;
    if (seen.has(key)) continue;
    const classLabel = b.classLabel?.value ?? "";
    const desc = b.desc?.value ?? null;
    if (!isObservanceLike(titleEn, desc, classLabel)) continue;
    seen.add(key);
    rows.push({
      qid,
      titleEn,
      titleFa: b.fa?.value ?? null,
      month: md.month,
      day: md.day,
      desc: desc ? desc.slice(0, 240) : null,
      classLabel,
      sitelinks: Number(b.sl?.value ?? 0),
      sourceUrl: `https://www.wikidata.org/wiki/${qid}`,
    });
  }
  rows.sort((a, b) => a.month - b.month || a.day - b.day || b.sitelinks - a.sitelinks);

  const outPath = join(process.cwd(), "src/data/occasions-wikidata.json");
  const prev = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8")) : null;
  if (rows.length < 20 && prev) {
    console.error(`فقط ${rows.length} ردیف — کمتر از آستانه؛ خروجی قبلی (${prev.items?.length ?? 0}) حفظ شد`);
    process.exit(1);
  }
  const out = {
    meta: {
      source: "Wikidata — P837 (day in year for periodic occurrence)",
      sourceUrl: "https://www.wikidata.org/wiki/Property:P837",
      license: "CC0 (Wikidata)",
      reliability: "community",
      extractedAt: new Date().toISOString(),
      count: rows.length,
      note: "دستهٔ «روزهای خاص و عجیب / ملی» — مشارکتی؛ تکراری‌های عنوان در ران‌تایم ادغام می‌شوند",
    },
    items: rows,
  };
  writeFileSync(outPath, JSON.stringify(out, null, 1) + "\n");
  console.log(`✓ ${rows.length} مناسبت از ویکی‌داده → src/data/occasions-wikidata.json`);
  console.log("  نمونه:", rows.slice(0, 5).map((r) => `${r.month}/${r.day} ${r.titleFa ?? r.titleEn}`).join(" · "));
}

main().catch((e) => {
  console.error("FAILED:", e);
  process.exit(1);
});
