"use client";

import { useEffect, useState } from "react";
import type { NewsItemDTO } from "@/lib/types";
import { clearBookmarks, loadBookmarks, removeBookmark } from "@/lib/bookmarks";
import { faNum } from "@/lib/format";
import NewsCard from "@/components/news/NewsCard";
import Icon from "@/components/common/Icon";

export default function BookmarksPanel({ onOpenNews }: { onOpenNews: () => void }) {
  const [items, setItems] = useState<NewsItemDTO[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);

  // نشانک‌ها در مرورگر خود کاربر ذخیره می‌شوند، نه روی سرور
  useEffect(() => {
    setItems(loadBookmarks());
  }, []);

  return (
    <main className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[22px] font-black tracking-tight text-white sm:text-2xl">
            <Icon name="bookmark" className="h-6 w-6 text-brand" />
            نشان‌شده‌ها
            {items.length > 0 && (
              <span className="tnum rounded-full border border-line bg-panel2/70 px-2 py-0.5 text-[11px] font-semibold text-ink2">
                {faNum(items.length)} مورد
              </span>
            )}
          </h1>
          <p className="mt-1 text-xs text-ink3">
            {items.length > 0
              ? `${faNum(items.length)} خبر نشان‌شده · ذخیره در مرورگر شما`
              : "ذخیره در مرورگر شما — فقط خودتان می‌بینیدشان"}
          </p>
        </div>
        {items.length > 0 &&
          (confirmClear ? (
            <span className="flex items-center gap-2 text-xs">
              <span className="text-ink2">همهٔ نشانک‌ها پاک شود؟</span>
              <button
                onClick={() => {
                  clearBookmarks();
                  setItems([]);
                  setConfirmClear(false);
                }}
                className="btn btn-ghost border-red-400/40! text-red-300!"
              >
                بله، پاک کن
              </button>
              <button onClick={() => setConfirmClear(false)} className="btn btn-ghost">
                انصراف
              </button>
            </span>
          ) : (
            <button onClick={() => setConfirmClear(true)} className="btn btn-ghost">
              <Icon name="trash" className="h-4 w-4" />
              پاک‌کردن همه
            </button>
          ))}
      </div>
      {items.length === 0 ? (
        <div className="empty-box" role="status">
          <Icon name="bookmark" className="mb-2 h-7 w-7 text-ink3" />
          <p className="text-sm font-semibold text-ink2">خبر جدیدی نشان نکرده‌اید</p>
          <p className="mt-1 max-w-md text-xs leading-5 text-ink3">
            از تب اخبار، دکمهٔ «نشان کن» روی هر کارت را بزنید تا برای مطالعهٔ بعدی در این بخش ذخیره شود.
          </p>
          <button onClick={onOpenNews} className="btn btn-primary mt-3">
            <Icon name="news" className="h-4 w-4" />
            مرور اخبار
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((a) => (
            <NewsCard key={a.id} article={a} onBookmark={(id) => setItems(removeBookmark(id))} bookmarked />
          ))}
        </div>
      )}
    </main>
  );
}
