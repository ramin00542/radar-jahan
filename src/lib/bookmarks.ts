import type { NewsItemDTO } from "@/lib/types";

/**
 * نشانک‌ها فقط در مرورگر خود کاربر ذخیره می‌شوند (localStorage).
 * پیش از این روی سرور و بدون مالک ذخیره می‌شدند؛ یعنی نشانک همهٔ
 * بازدیدکننده‌ها مشترک بود. حالا هر کاربر فقط نشانک‌های خودش را می‌بیند
 * و «پاک‌کردن همه» هم فقط دادهٔ همان مرورگر را حذف می‌کند.
 */

const STORAGE_KEY = "radar-bookmarks-v1";
const MAX_BOOKMARKS = 200;

export function loadBookmarks(): NewsItemDTO[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (a): a is NewsItemDTO =>
        !!a &&
        typeof a === "object" &&
        typeof (a as NewsItemDTO).id === "number" &&
        typeof (a as NewsItemDTO).title === "string" &&
        typeof (a as NewsItemDTO).url === "string",
    );
  } catch {
    return [];
  }
}

function saveBookmarks(items: NewsItemDTO[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_BOOKMARKS)));
  } catch {
    // localStorage در دسترس نیست یا پر است — نشانک فقط در حافظهٔ همین صفحه می‌ماند
  }
}

/** نشان‌کردن/برداشتن نشانک؛ فهرست تازه را برمی‌گرداند (تازه‌ترین اول). */
export function toggleBookmark(article: NewsItemDTO): NewsItemDTO[] {
  const items = loadBookmarks();
  const exists = items.some((a) => a.id === article.id);
  const next = exists ? items.filter((a) => a.id !== article.id) : [article, ...items];
  saveBookmarks(next);
  return next;
}

export function removeBookmark(id: number): NewsItemDTO[] {
  const next = loadBookmarks().filter((a) => a.id !== id);
  saveBookmarks(next);
  return next;
}

export function clearBookmarks() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
