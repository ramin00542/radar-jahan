"use client";

import { useState } from "react";
import Icon from "@/components/common/Icon";
import { useSettings } from "@/lib/settings";

export default function RefreshButton({ category, onDone }: { category?: string; onDone?: () => void }) {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const { settings } = useSettings();

  async function run() {
    setLoading(true);
    setMsg(null);
    try {
      // وقتی فیلتر سراسری «فقط فارسی» فعال است، رفرش هم فقط منابع فارسی را می‌گیرد
      const params = new URLSearchParams();
      if (category) params.set("category", category);
      if (settings.languageScope === "fa") params.set("lang", "fa");
      const qs = params.toString();
      const res = await fetch(`/api/news/refresh${qs ? `?${qs}` : ""}`, { method: "POST" });
      const json = (await res.json().catch(() => null)) as { message?: string; articles?: number; succeeded?: number } | null;
      if (!json) {
        setMsg("پاسخ نامعتبر از سرور");
        return;
      }
      if (res.status === 429) {
        setMsg(json.message ?? "تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.");
        return; // خطا → onDone صدا زده نمی‌شود
      }
      if (!res.ok) {
        setMsg(json.message ?? `به‌روزرسانی ناموفق (کد ${res.status})`);
        return;
      }
      setMsg(`${json.articles ?? 0} خبر از ${json.succeeded ?? 0} منبع`);
      onDone?.();
    } catch {
      setMsg("خطا در به‌روزرسانی");
    } finally {
      setLoading(false);
    }
  }

  return (
    <span className="flex items-center gap-2">
      <button onClick={run} disabled={loading} aria-busy={loading} className="btn btn-ghost px-3! py-1.5!">
        {loading ? (
          <>
            <Icon name="hourglass" className="h-4 w-4 animate-spin" />
            در حال دریافت از منابع…
          </>
        ) : (
          <>
            <Icon name="refresh" className="h-4 w-4" />
            به‌روزرسانی زنده
          </>
        )}
      </button>
      {msg && <span role="status" className="text-xs text-ink">{msg}</span>}
    </span>
  );
}
