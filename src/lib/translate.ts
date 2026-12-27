/**
 * ترجمهٔ ماشینی به فارسی — با z-ai-web-dev-sdk (فقط سمت سرور).
 *
 * کاربرد اصلی: بخش ۵ مشخصات — «در چنین روزی» وقتی ویکی‌پدیای فارسی داده نداشت،
 * متنِ انگلیسی با برچسب «ترجمه ماشینی» نمایش داده می‌شود.
 *
 * طراحی:
 *  - ترجمهٔ دسته‌ای: چند متن در یک فراخوانی LLM (سریع و ارزان)
 *  - کش دائمی در جدول TranslationCache (کلید = hash متن) — هر متن فقط یک‌بار
 *    ترجمه می‌شود؛ روزهای بعد/کاربران بعد از کش می‌خوانند.
 *  - خطا: هرگز کل درخواست را نمی‌شکند؛ متن‌های ترجمه‌نشده به همان شکل انگلیسی
 *    با برچسب «متن اصلی» نمایش داده می‌شوند.
 */
import { db } from "@/lib/db";
import { fnv1aLong } from "@/lib/hash";
import { ENABLE_TRANSLATION } from "@/lib/env-flags";

export interface TranslationResult {
  fa: string | null;
  error?: string;
}

function hashText(text: string): string {
  return fnv1aLong(text);
}

export async function translateToPersian(text: string): Promise<TranslationResult> {
  const out = await translateBatchToPersian([text]);
  return { fa: out[text] ?? null, error: out[text] ? undefined : "translation failed" };
}

/**
 * ترجمهٔ دسته‌ای چند متن به فارسی — خروجی: Map از متن اصلی → ترجمه.
 * متن‌های موجود در کش بدون فراخوانی LLM برمی‌گردند.
 */
export async function translateBatchToPersian(texts: string[]): Promise<Record<string, string>> {
  if (!ENABLE_TRANSLATION) return {};
  const unique = [...new Set(texts.map((t) => t.trim()).filter((t) => t.length >= 2))];
  if (unique.length === 0) return {};

  // ۱) کش
  const out: Record<string, string> = {};
  const missing: string[] = [];
  const hashToText = new Map<string, string>();
  for (const t of unique) hashToText.set(hashText(t), t);
  try {
    const rows = await db.translationCache.findMany({ where: { hash: { in: [...hashToText.keys()] } } });
    for (const row of rows) {
      const original = hashToText.get(row.hash);
      if (original) out[original] = row.fa;
    }
  } catch {
    // کش در دسترس نیست — همه را از LLM بگیر
  }
  for (const t of unique) if (!out[t]) missing.push(t);
  if (missing.length === 0) return out;

  // ۲) ترجمهٔ دسته‌ای با LLM (در گروه‌های ۲۰تایی)
  const BATCH = 20;
  for (let i = 0; i < missing.length; i += BATCH) {
    const group = missing.slice(i, i + BATCH);
    try {
      const translated = await llmTranslateBatch(group);
      for (const [src, fa] of Object.entries(translated)) {
        out[src] = fa;
        try {
          // upsert: در burst اولیهٔ کش دو فراخوانی موازی ممکن است هم‌زمان
          // برای یک متن create بزنند (P2002) — upsert نویز لاگ را صفر می‌کند
          await db.translationCache.upsert({
            where: { hash: hashText(src) },
            create: { hash: hashText(src), src: src.slice(0, 2000), fa: fa.slice(0, 4000) },
            update: { fa: fa.slice(0, 4000) },
          });
        } catch {
          // خطای DB — بی‌اهمیت؛ ترجمهٔ همین درخواست برگشته است
        }
      }
    } catch (err) {
      console.warn("[translate] batch failed:", err instanceof Error ? err.message : err);
    }
  }
  return out;
}

async function llmTranslateBatch(texts: string[]): Promise<Record<string, string>> {
  const { default: ZAI } = await import("z-ai-web-dev-sdk");
  const zai = await ZAI.create();
  const payload = texts.map((t, i) => `${i + 1}. ${t.replace(/\s+/g, " ").slice(0, 400)}`).join("\n");
  const completion = await zai.chat.completions.create({
    messages: [
      {
        role: "assistant",
        content:
          "You are a professional English-to-Persian translator. Translate each numbered line into natural, accurate Persian (Farsi). " +
          "Keep names, numbers and dates correct. Reply with ONLY the numbered list in the same order, format: «N. ترجمه». No extra commentary.",
      },
      { role: "user", content: payload },
    ],
    thinking: { type: "disabled" },
  });
  const content = String(completion.choices[0]?.message?.content ?? "");
  const out: Record<string, string> = {};
  const lines = content.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const m = /^\d+[.)]\s*([\s\S]+)$/.exec(line);
    if (!m) continue;
    const idx = Number(/^\d+/.exec(line)?.[0]) - 1;
    const src = texts[idx];
    const fa = m[1].trim();
    if (src && fa && fa.length > 1) out[src] = fa;
  }
  return out;
}
