/**
 * خواندن بدنه‌ی پاسخ خارجی با سقف حجم — جلوی پاسخ عظیم/بمب فشرده‌سازی را می‌گیرد.
 * حجم واقعیِ پس از decompression شمرده می‌شود، نه هدر Content-Length.
 */
export async function readTextLimited(res: Response, maxBytes = 5_000_000): Promise<string> {
  if (!res.body) {
    const t = await res.text();
    if (new TextEncoder().encode(t).length > maxBytes) throw new Error("response-too-large");
    return t;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new Error("response-too-large");
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
  return new TextDecoder().decode(buf);
}

export async function readJsonLimited<T>(res: Response, maxBytes = 2_000_000): Promise<T> {
  return JSON.parse(await readTextLimited(res, maxBytes)) as T;
}

/** فقط https برای URLهای خروجی/ذخیره‌شده از منابع خارجی. */
export function safeHttpsUrl(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const url = new URL(u);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}
