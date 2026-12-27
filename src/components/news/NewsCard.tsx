"use client";

import { useState } from "react";
import { CATEGORY_MAP, type CategoryId } from "@/lib/feeds";
import SmartImage from "@/components/common/SmartImage";
import TimeAgo from "@/components/common/TimeAgo";
import Icon, { CATEGORY_ICON } from "@/components/common/Icon";
import type { NewsItemDTO } from "@/lib/types";

export default function NewsCard({
  article,
  compact = false,
  bookmarked = false,
  onBookmark,
}: {
  article: NewsItemDTO;
  compact?: boolean;
  bookmarked?: boolean;
  onBookmark?: (id: number) => void;
}) {
  const [copied, setCopied] = useState(false);
  const cat = CATEGORY_MAP[article.category as CategoryId];
  const catIcon = (cat ? CATEGORY_ICON[cat.id] : undefined) ?? "news";
  const isFa = article.language === "fa";
  // خطای عکس داخل SmartImage مدیریت می‌شود (پلیس‌هولدر رنگی به‌جای آیکن عکس خراب)
  const showImg = article.imageUrl && !compact;
  // بعضی فیدها توضیحات را کپیِ همان تیتر می‌فرستند — تکراری نباشد بهتر است
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  const descDup =
    !!article.description &&
    norm(article.title).startsWith(norm(article.description).slice(0, 60));

  /** اشتراک‌گذاری بومی موبایل؛ در دسکتاپ کپی لینک با اعلان «کپی شد» */
  async function share() {
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: article.title, url: article.url });
      } else {
        await navigator.clipboard.writeText(`${article.title}\n${article.url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }
    } catch {
      /* کاربر دیالوگ اشتراک را بست — هیچ */
    }
  }

  return (
    <article
      className="panel panel-hover group flex flex-col overflow-hidden border-s-2"
      style={{ borderInlineStartColor: `${cat?.accent ?? "#475569"}55` }}
    >
      {showImg && (
        <a href={article.url} target="_blank" rel="noopener noreferrer" aria-label={article.title} className="block aspect-[16/9] overflow-hidden bg-panel2">
          <SmartImage
            src={article.imageUrl!}
            gradient={cat?.color}
            icon={catIcon}
            label={article.source}
            className="h-full w-full"
          />
        </a>
      )}
      <div className={`flex min-w-0 flex-1 flex-col gap-2 ${compact ? "p-3" : "p-4"}`}>
        {/* سربرگ متادیتا: نقطهٔ رنگ دسته + نام دسته + منبع + زمان */}
        <div className="flex min-w-0 items-center justify-between gap-2 text-[11px] text-ink2">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="flex min-w-0 shrink-0 items-center gap-1 font-semibold" style={{ color: cat?.accent ?? "#94a3b8" }}>
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: cat?.accent ?? "#94a3b8" }}
                aria-hidden="true"
              />
              <Icon name={catIcon} className="h-3 w-3 shrink-0 opacity-80" strokeWidth={1.8} />
              {cat?.label ?? article.category}
            </span>
            <span className="truncate font-medium" style={{ color: cat?.accent ?? "#94a3b8" }}>
              {article.source}
            </span>
            {article.sourceId?.startsWith("tg-") && (
              <span
                className="shrink-0 rounded bg-amber-400/12 px-1 py-0.5 text-[10px] font-bold text-amber-300"
                title="این مطلب از یک کانال عمومی تلگرام است — تأییدنشده"
              >
                تلگرام · تأییدنشده
              </span>
            )}
          </span>
          <TimeAgo date={article.publishedAt} className="shrink-0 text-ink3" />
        </div>
        <a href={article.url} target="_blank" rel="noopener noreferrer" className="block">
          <h3
            dir={isFa ? "rtl" : "ltr"}
            className={`break-words font-bold leading-snug text-ink [overflow-wrap:anywhere] group-hover:text-emerald-300 ${compact ? "line-clamp-2 text-[13px]" : "line-clamp-3 text-[15px]"}`}
          >
            {article.title}
          </h3>
        </a>
        {!compact && article.description && !descDup && (
          <p dir={isFa ? "rtl" : "ltr"} className="line-clamp-2 break-words text-xs leading-6 text-ink2 [overflow-wrap:anywhere]">
            {article.description}
          </p>
        )}
        <div className="divider-h mt-auto flex items-center justify-between pt-2">
          <button
            onClick={share}
            title="اشتراک‌گذاری"
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs transition ${copied ? "bg-emerald-400/15 text-emerald-300" : "text-ink3 hover:bg-white/[0.06] hover:text-ink"}`}
          >
            <Icon name={copied ? "check" : "link"} className="h-3.5 w-3.5" />
            {copied ? "لینک کپی شد" : "اشتراک"}
          </button>
          {onBookmark && (
            <button
              onClick={() => onBookmark(article.id)}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs transition ${bookmarked ? "bg-amber-400/15 text-amber-300" : "text-ink3 hover:bg-white/[0.06] hover:text-ink"}`}
            >
              <Icon name="bookmark" className="h-3.5 w-3.5" />
              {bookmarked ? "نشان شد" : "نشان کن"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
