"use client";

import { useCallback, useEffect, useState } from "react";
import type { NewsItemDTO } from "@/lib/types";
import NewsCard from "@/components/news/NewsCard";
import Icon from "@/components/common/Icon";
import { Skeleton } from "@/components/common/Bits";

export default function BookmarksPanel({ onOpenNews }: { onOpenNews: () => void }) {
  const [items, setItems] = useState<NewsItemDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/bookmarks", { cache: "no-store" });
      const json = (await res.json()) as { items: { article: NewsItemDTO }[] };
      setItems(json.items.map((i) => i.article));
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function removeBookmark(id: number) {
    await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articleId: id }),
    });
    setItems((prev) => prev.filter((a) => a.id !== id));
  }

  return (
    <main className="space-y-5">
      <h1 className="flex items-center gap-2 text-[22px] font-black tracking-tight text-white sm:text-2xl">
        <Icon name="bookmark" className="h-6 w-6 text-brand" />
        خبرهای نشان‌شده
      </h1>
      {loading ? (
        <Skeleton className="h-64" />
      ) : items.length === 0 ? (
        <div className="empty-box" role="status">
          <Icon name="bookmark" className="mb-2 h-7 w-7 text-ink3" />
          <p className="text-sm font-semibold text-ink2">هنوز خبری نشان نکرده‌اید.</p>
          <p className="mt-1 text-xs leading-5 text-ink3">
            از{" "}
            <button onClick={onOpenNews} className="text-emerald-400 underline">
              تب اخبار
            </button>{" "}
            روی «نشان کن» بزنید.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((a) => (
            <NewsCard key={a.id} article={a} onBookmark={removeBookmark} bookmarked />
          ))}
        </div>
      )}
    </main>
  );
}
