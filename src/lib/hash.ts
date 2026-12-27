/**
 * هش سبک و هم‌مرورگر (بدون node:crypto) — برای کلید کش و نسخهٔ seed.
 *
 * چرا نه SHA؟ این مقدارها صرفاً fingerprint/کلید کش‌اند نه رمزنگاری؛ FNV-1a
 * کافی و سریع است و وابستگی node:crypto را از باندل مرورگر/Edge حذف می‌کند
 * (رفع هشدارهای سازگاری Edge — roadmap P1).
 */

/** FNV-1a 32-bit — ورودی هر رشته، خروجی hex ۸ رقم با پسوند طول برای کاهش تصادم */
export function fnv1aHex(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    // ضرب در 16777619 به‌صورت Math.imul (32-bit بی‌علامت)
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0") + input.length.toString(16);
}

/** نسخهٔ بلندتر با دو بذر متفاوت — برای کلید کش ترجمه (خروجی hex ~۲۰ رقم) */
export function fnv1aLong(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 + c, 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0") +
    input.length.toString(16).padStart(4, "0")
  );
}
