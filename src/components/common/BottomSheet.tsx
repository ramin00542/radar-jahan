"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/common/Icon";

/**
 * شیت پایین‌صفحه (Bottom Sheet) — جایگزین سبک کتابخانهٔ vaul.
 * انیمیشن کنترل‌شدهٔ transform + قفل اسکرول بدنه + بستن با Escape و لمس پشت‌زمینه.
 * تحت prefers-reduced-motion حرکت خنثی می‌شود (قانون全局 در globals.css).
 */
export default function BottomSheet({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** نام دسترس‌پذیری دیالوگ */
  label: string;
  children: ReactNode;
}) {
  // mounted برای انیمیشن ورود: اول رندر (translate-y-full) بعد فریم بعد انتقال به 0
  const [shown, setShown] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      const raf = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(raf);
    }
    setShown(false);
  }, [open]);

  // قفل اسکرول بدنه هنگام باز بودن + بستن با Escape
  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    contentRef.current?.querySelector<HTMLElement>("button, [href], input, select, textarea, [tabindex]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key === "Tab" && contentRef.current) {
        const els = [...contentRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex='-1'])")];
        if (!els.length) return;
        const first = els[0]!, last = els[els.length - 1]!;
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  // پورتال به body — تا transform/filter/animation هیچ والدی موقعیت fixed را خراب نکند
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={label}>
      {/* پشت‌زمینه — محو تدریجی */}
      <div
        onClick={onClose}
        role="presentation"
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${shown ? "opacity-100" : "opacity-0"}`}
      />
      {/* بدنهٔ شیت — لغزش از پایین با منحنی Swift-Out */}
      <div
        ref={contentRef}
        className={`absolute inset-x-0 bottom-0 max-h-[86vh] overflow-hidden rounded-t-2xl border-t border-line-2 bg-panel shadow-e3 transition-transform duration-300 [transition-timing-function:var(--ease-swift)] ${
          shown ? "translate-y-0" : "translate-y-full"
        }`}
      >
        {/* دستگیره */}
        <div className="flex justify-center pt-2.5" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-white/20" />
        </div>
        <div className="max-h-[calc(86vh-1.5rem)] overflow-y-auto px-2 pb-6">{children}</div>
        {/* دکمهٔ بستن شناور */}
        <button
          onClick={onClose}
          aria-label="بستن"
          className="modal-close absolute end-3 top-2.5 h-8 w-8"
        >
          <Icon name="close" className="h-4 w-4" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
