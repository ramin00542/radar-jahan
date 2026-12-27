/**
 * محاسبهٔ فاز ماه — با کتابخانهٔ astronomy-engine (محاسبهٔ محلی، بدون API — بخش ۱ مشخصات).
 * دقت نجومی واقعی (برخلاف میانگین سینودی سادهٔ قبلی با دقت ±۰٫۵ روز).
 * رابط MoonInfo تغییر نکرده تا مصرف‌کننده‌ها دست‌نخورده بمانند.
 */
import * as Astronomy from "astronomy-engine";

export interface MoonInfo {
  /** فاز ۰ تا ۱ — صفر = ماه نو، ۰٫۵ = بدر کامل */
  phase: number;
  emoji: string;
  fa: string;
  /** درصد روشنایی قرص ماه */
  illumination: number;
  /** سن ماه بر حسب روز از ماه نو */
  ageDays: number;
}

const PHASES: { fa: string; emoji: string }[] = [
  { fa: "ماه نو", emoji: "🌑" }, // 0
  { fa: "هلال نو (فزاینده)", emoji: "🌒" }, // 1
  { fa: "تربیع اول", emoji: "🌓" }, // 2
  { fa: "کوژ فزاینده", emoji: "🌔" }, // 3
  { fa: "بدر کامل", emoji: "🌕" }, // 4
  { fa: "کوژ کاهنده", emoji: "🌖" }, // 5
  { fa: "تربیع آخر", emoji: "🌗" }, // 6
  { fa: "هلال کاهنده", emoji: "🌘" }, // 7
];

export function moonOf(iso: string): MoonInfo | null {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return null;
  // ظهر تهرانِ همان روز (ایران مبنای سایت است؛ تهران بدون DST)
  const date = new Date(Date.UTC(y, m - 1, d, 8, 30, 0)); // ۱۲:۰۰ تهران ≈ ۰۸:۳۰ UTC
  try {
    const phaseAngle = Astronomy.MoonPhase(date); // ۰..۳۶۰ درجه (۰=ماه نو، ۱۸۰=بدر)
    const phase = phaseAngle / 360;
    const illum = Astronomy.Illumination(Astronomy.Body.Moon, date).phase_fraction;
    // سن ماه: فاز×طول ماه سینودی (میانگین ۲۹٫۵۳) — برای نمایش کافی است
    const ageDays = (phaseAngle / 360) * 29.530588853;
    // ۸ پهره — نزدیک‌ترین نام به فاز
    const idx = Math.round(phase * 8) % 8;
    return {
      phase,
      ...PHASES[idx],
      illumination: Math.round(illum * 100),
      ageDays: Math.round(ageDays * 10) / 10,
    };
  } catch {
    return null;
  }
}
