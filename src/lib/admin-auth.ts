import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

/** احراز مدیر مشترک: مقایسه‌ی زمان‌ثابت، رد رمز نمونه/کوتاه، محدودیت تلاش ناموفق. */
const SAMPLE_PASSWORDS = new Set(["change-me-strong", "change-me", "admin", "password", "123456"]);
export const ADMIN_MIN_LENGTH = 12;

export function adminConfigured(): boolean {
  const p = process.env.ADMIN_PASSWORD;
  return !!p && p.length >= ADMIN_MIN_LENGTH && !SAMPLE_PASSWORDS.has(p);
}

export function isValidAdminKey(provided: string | null | undefined): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!adminConfigured() || !provided) return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected!).digest();
  return timingSafeEqual(a, b);
}

const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/** true یعنی تلاش ناموفق این IP از سقف گذشته است؛ ورود موفق شمارنده را پاک می‌کند. */
export function adminRateLimited(ip: string, success: boolean): boolean {
  const now = Date.now();
  if (success) { hits.delete(ip); return false; }
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (arr.length >= 5) { hits.set(ip, arr); return true; }
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 1_000) for (const [k, v] of hits) if (v.every((t) => now - t > WINDOW_MS)) hits.delete(k);
  return false;
}

const NO_STORE = { "Cache-Control": "no-store" };

/** null یعنی مجاز؛ وگرنه پاسخ خطای آماده (503/429/401) با no-store. */
export function checkAdmin(req: NextRequest): Response | null {
  if (!adminConfigured()) {
    return Response.json(
      { ok: false, message: "کلید مدیر تنظیم نشده یا کوتاه/نمونه است — ADMIN_PASSWORD قوی (دست‌کم ۱۲ نویسه) در .env بگذارید." },
      { status: 503, headers: NO_STORE },
    );
  }
  const ok = isValidAdminKey(req.headers.get("x-admin-key"));
  if (adminRateLimited(clientIp(req), ok)) {
    return Response.json(
      { ok: false, message: "تلاش‌های زیاد — یک دقیقه صبر کنید و دوباره امتحان کنید." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": "60" } },
    );
  }
  if (!ok) {
    return Response.json(
      { ok: false, message: "دسترسی مدیر نامعتبر است. کلید را دوباره وارد کنید." },
      { status: 401, headers: NO_STORE },
    );
  }
  return null;
}
