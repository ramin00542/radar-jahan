"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/common/Icon";

/**
 * ویجت قیمت لحظه‌ای ارز/طلا/رمزارز — از /api/rates (کش ۵ دقیقه‌ای سمت سرور).
 * فقط پس از mount و دریافت داده رندر می‌شود (بدون خطر hydration mismatch).
 */

interface RateItem {
  id: string;
  name: string;
  emoji: string;
  value: number;
  unit: string;
  changePct: number | null;
}

interface RatesData {
  updatedAt: string | null;
  stale: boolean;
  items: RateItem[];
}

const faDigits = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 0 });
const faDigits2 = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });

function fmt(value: number): string {
  return value < 100 ? faDigits2.format(value) : faDigits.format(value);
}

function Change({ pct }: { pct: number }) {
  if (!Number.isFinite(pct) || pct === 0) return null;
  const up = pct > 0;
  return (
    <span
      className={`ltr tnum inline-flex items-center gap-0.5 text-[11px] font-bold ${up ? "text-emerald-400" : "text-red-400"}`}
      title="تغییر نسبت به روز/۲۴ ساعت گذشته"
    >
      <Icon name="trend" className={`h-3 w-3 ${up ? "" : "rotate-180"}`} />
      {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

export default function RatesTicker() {
  const [data, setData] = useState<RatesData | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/rates", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as RatesData;
        if (alive && json.items?.length) setData(json);
      } catch {
        // دادهٔ قبلی می‌ماند
      }
    };
    load();
    const t = setInterval(load, 5 * 60_000); // هم‌راستا با کش ۵ دقیقه‌ای سرور
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  if (!data || data.items.length === 0) return null;

  return (
    <div
      className="flex flex-wrap items-center justify-start gap-1.5"
      role="status"
      aria-label="قیمت لحظه‌ای ارز، طلا و رمزارز"
    >
      {data.items.map((it) => (
        <span key={it.id} className="chip tnum" title={`${it.name} — ${it.unit} · به‌روزرسانی ۵ دقیقه‌ای`}>
          <span aria-hidden="true">{it.emoji}</span>
          <span className="text-ink2">{it.name}</span>
          <span className="font-bold tnum text-white">{fmt(it.value)}</span>
          {it.changePct !== null && <Change pct={it.changePct} />}
        </span>
      ))}
      {data.stale && (
        <span className="text-[11px] text-amber-400" title="منابع قیمت موقتاً در دسترس نیستند">
          دادهٔ قبلی
        </span>
      )}
    </div>
  );
}
