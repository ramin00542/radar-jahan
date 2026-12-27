import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { CATEGORIES } from "@/lib/feeds";
import {
  MAX_CHANNELS,
  addTelegramChannel,
  getAllTelegramChannels,
  normalizeChannelInput,
} from "@/lib/telegram";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * API بخش مدیر — همهٔ درخواست‌ها باید هدر x-admin-key با مقدار ADMIN_PASSWORD بفرستند.
 * هیچ نشست/کوکی‌ای وجود ندارد؛ کلید هر بار از هدر چک می‌شود (stateless).
 * تلاش‌های ورود محدود به ۵ در دقیقه برای هر IP تا brute-force نشود.
 * نکته: ADMIN_PASSWORD در .env لازم است؛ بدون آن پنل مدیر و کراول دستی با ۵۰۳ پاسخ می‌دهند.
 * هرگز کلید پیش‌فرض در کد نگه داشته نمی‌شود.
 */

const VALID_CATEGORIES = new Set(CATEGORIES.map((c) => c.id as string));

// ---------- Rate limit ورود: ۵ تلاش در دقیقه برای هر IP ----------
const WINDOW_MS = 60_000;
const loginHits = new Map<string, number[]>();

/** شمارش تلاش‌های هر IP — تلاش موفق شمرده نمی‌شود تا قفل کردن خود ادمین ممکن نباشد */
function isLoginRateLimited(ip: string, success: boolean): boolean {
  const now = Date.now();
  if (success) {
    loginHits.delete(ip);
    return false;
  }
  const arr = (loginHits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (arr.length >= 5) {
    loginHits.set(ip, arr);
    return true;
  }
  arr.push(now);
  loginHits.set(ip, arr);
  if (loginHits.size > 1_000) {
    for (const [k, v] of loginHits) if (v.every((t) => now - t > WINDOW_MS)) loginHits.delete(k);
  }
  return false;
}

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

function checkAdmin(req: NextRequest): Response | null {
  const ip = clientIp(req);
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < 6) {
    return Response.json(
      { ok: false, message: "کلید مدیر تنظیم نشده است — ADMIN_PASSWORD را در .env قرار دهید." },
      { status: 503 },
    );
  }
  // سقف تلاش: ۵ تلاش ناموفق در دقیقه → ۴۲۹ تا پایان پنجره.
  // ورود موفق شمارنده را پاک می‌کند تا ادمین واقعی هرگز قفل نشود (حمله‌کننده بدون کلید درست
  // فقط IP خودش را محدود می‌کند).
  if (isLoginRateLimited(ip, expected.length >= 6 && (req.headers.get("x-admin-key") ?? "") === expected)) {
    return Response.json(
      { ok: false, message: "تلاش‌های زیاد — یک دقیقه صبر کنید و دوباره امتحان کنید." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }
  if (!(expected.length >= 6 && (req.headers.get("x-admin-key") ?? "") === expected)) {
    return unauthorized();
  }
  return null;
}

function unauthorized() {
  return Response.json(
    { ok: false, message: "دسترسی مدیر نامعتبر است. کلید را دوباره وارد کنید." },
    { status: 401 },
  );
}

// ---------- GET: لیست کانال‌ها با وضعیت ----------
export async function GET(req: NextRequest) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  const channels = await getAllTelegramChannels();
  return Response.json({
    ok: true,
    max: MAX_CHANNELS,
    categories: CATEGORIES.map((c) => ({ id: c.id, label: c.label, emoji: c.emoji })),
    channels: channels.map((c) => ({
      id: c.id,
      name: c.name,
      category: c.category,
      language: c.language,
      country: c.country,
      enabled: c.enabled,
      addedBy: c.addedBy,
      subs: c.subs,
      lastStatus: c.lastStatus,
      lastCount: c.lastCount,
      lastFetchedAt: c.lastFetchedAt,
    })),
  });
}

// ---------- POST: افزودن کانال (۴ فرمت ورودی + پروب زنده + seed فوری) ----------
export async function POST(req: NextRequest) {
  const denied = checkAdmin(req);
  if (denied) return denied;

  let body: { input?: string; category?: string; name?: string; country?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, message: "بدنهٔ درخواست نامعتبر است." }, { status: 400 });
  }

  const input = typeof body.input === "string" ? body.input.trim().slice(0, 200) : "";
  if (!input) {
    return Response.json(
      { ok: false, message: "آدرس کانال را وارد کنید — هر ۴ فرمت پذیرفته می‌شود: لینک s/، لینک t.me، @username یا خود یوزرنیم." },
      { status: 400 },
    );
  }
  const username = normalizeChannelInput(input);
  if (!username) {
    return Response.json(
      { ok: false, message: "ورودی شبیه یوزرنیم تلگرام نیست. مثال‌های معتبر: https://t.me/xxx یا @xxx یا xxx" },
      { status: 400 },
    );
  }
  if (!VALID_CATEGORIES.has(body.category ?? "")) {
    return Response.json({ ok: false, message: "دستهٔ خبری نامعتبر است." }, { status: 400 });
  }

  // سقف تعداد کانال‌ها + جلوگیری از تکراری
  const existing = await getAllTelegramChannels();
  if (existing.length >= MAX_CHANNELS) {
    return Response.json(
      { ok: false, message: `سقف کانال‌ها (${MAX_CHANNELS}) پر شده؛ اول چند کانال کم‌مصرف را حذف کنید.` },
      { status: 409 },
    );
  }
  const duplicate = existing.find((c) => c.id === username);
  if (duplicate) {
    return Response.json(
      { ok: false, message: `این کانال از قبل در سایت هست (${duplicate.name})${duplicate.enabled ? "" : " — ولی غیرفعال است؛ از جدول فعالش کنید"}.` },
      { status: 409 },
    );
  }

  const result = await addTelegramChannel({
    username,
    category: body.category as never,
    name: typeof body.name === "string" ? body.name.slice(0, 120) : undefined,
    country: typeof body.country === "string" ? body.country.slice(0, 40) : undefined,
  });

  if (!result.ok) {
    return Response.json({ ok: false, message: `افزودن ناموفق: ${result.error}` }, { status: 422 });
  }
  return Response.json({
    ok: true,
    message: `کانال «${result.channel.name}» اضافه شد و ${result.channel.articles} خبر آخرش همین حالا در سایت آمد.`,
    channel: result.channel,
  });
}

// ---------- PATCH: فعال/غیرفعال کردن کانال ----------
export async function PATCH(req: NextRequest) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  let body: { id?: string; enabled?: boolean };
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, message: "بدنهٔ درخواست نامعتبر است." }, { status: 400 });
  }
  const id = normalizeChannelInput(body.id ?? "");
  if (!id || typeof body.enabled !== "boolean") {
    return Response.json({ ok: false, message: "شناسهٔ کانال یا وضعیت نامعتبر است." }, { status: 400 });
  }
  try {
    const updated = await db.telegramChannel.update({ where: { id }, data: { enabled: body.enabled } });
    return Response.json({
      ok: true,
      message: body.enabled ? `«${updated.name}» فعال شد.` : `«${updated.name}» غیرفعال شد (از چرخهٔ خبر حذف می‌شود).`,
    });
  } catch {
    return Response.json({ ok: false, message: "کانالی با این شناسه پیدا نشد." }, { status: 404 });
  }
}

// ---------- DELETE: حذف کانال از دیتابیس ----------
export async function DELETE(req: NextRequest) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  let body: { id?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, message: "بدنهٔ درخواست نامعتبر است." }, { status: 400 });
  }
  const id = normalizeChannelInput(body.id ?? "");
  if (!id) return Response.json({ ok: false, message: "شناسهٔ کانال نامعتبر است." }, { status: 400 });
  try {
    const deleted = await db.telegramChannel.delete({ where: { id } });
    return Response.json({ ok: true, message: `کانال «${deleted.name}» از دیتابیس حذف شد.` });
  } catch {
    return Response.json({ ok: false, message: "کانالی با این شناسه پیدا نشد." }, { status: 404 });
  }
}
