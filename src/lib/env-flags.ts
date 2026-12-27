/**
 * پرچم‌های رفتاری از .env — در یک نقطه جمع می‌شوند تا مقدارها جای پراکنده نخوانده شوند.
 */

function envBool(v: string | undefined, fallback: boolean): boolean {
  if (v === undefined || v === "") return fallback;
  return v === "1" || v.toLowerCase() === "true";
}

/** ترجمهٔ ماشینی اخبار خارجی — پیش‌فرض false (نیازمند کلید API ترجمه؛ پولی/ثبت‌نام) */
export const ENABLE_TRANSLATION = envBool(process.env.ENABLE_TRANSLATION, false);
