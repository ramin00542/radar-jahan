"use client";

import Icon, { type IconName } from "@/components/common/Icon";

/** اجزای ریز مشترک رابط — یک الگو برای حالت‌های خالی/خطا/بارگذاری و عنوان بخش‌ها */

export function Empty({
  icon = "info",
  title,
  hint,
}: {
  icon?: IconName;
  title: string;
  hint?: string;
}) {
  return (
    <div className="empty-box" role="status">
      <Icon name={icon} className="mb-2 h-7 w-7 text-ink3" />
      <p className="text-sm font-semibold text-ink2">{title}</p>
      {hint ? <p className="mt-1 text-xs leading-5 text-ink3">{hint}</p> : null}
    </div>
  );
}

export function ErrorBox({
  title,
  hint,
  onRetry,
}: {
  title: string;
  hint?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="error-box" role="alert">
      <div className="flex items-start gap-2">
        <Icon name="info" className="mt-0.5 h-4.5 w-4.5 shrink-0" />
        <div>
          <p className="text-sm font-semibold">{title}</p>
          {hint ? <p className="mt-1 text-xs leading-5 text-red-300/80">{hint}</p> : null}
        </div>
      </div>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="btn btn-ghost !text-red-200">
          <Icon name="refresh" className="h-4 w-4" />
          تلاش دوباره
        </button>
      ) : null}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

/** عنوان یکنواخت بخش‌ها: آیکون + عنوان + اسلات عملکرد سمت راست/چپ */
export function SectionTitle({
  icon,
  title,
  hint,
  action,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="section-title">
        <Icon name={icon} className="h-[18px] w-[18px] text-brand" />
        {title}
        {hint ? <span className="text-xs font-normal text-ink3">· {hint}</span> : null}
      </h2>
      {action}
    </div>
  );
}
