"use client";

import { useCallback, useEffect, useState } from "react";
import Icon from "@/components/common/Icon";

/**
 * بخش مدیر — مدیریت کانال‌های تلگرام سایت.
 * ورود با کلید مدیر (ADMIN_PASSWORD در .env)؛ کلید فقط در localStorage همین مرورگر می‌ماند
 * و هر درخواست با هدر x-admin-key چک می‌شود (stateless).
 * افزودن کانال ۴ فرمت را می‌پذیرد: لینک s/ | لینک t.me | @username | یوزرنیم
 */

const KEY_STORAGE = "radar-admin-key-v1";

interface ChannelRow {
  id: string;
  name: string;
  category: string;
  language: string;
  country: string;
  enabled: boolean;
  addedBy: string;
  subs: string | null;
  lastStatus: string | null;
  lastCount: number | null;
  lastFetchedAt: string | null;
}

interface CategoryOpt {
  id: string;
  label: string;
  emoji: string;
}

export default function AdminDialog({ onClose }: { onClose: () => void }) {
  const [adminKey, setAdminKey] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);

  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [categories, setCategories] = useState<CategoryOpt[]>([]);
  const [maxChannels, setMaxChannels] = useState(80);

  const [input, setInput] = useState("");
  const [category, setCategory] = useState("gaming");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // ---------- ورود ----------
  const tryLogin = useCallback(async (key: string, rateLimited = false) => {
    setChecking(true);
    try {
      const res = await fetch("/api/admin/channels", { headers: { "x-admin-key": key }, cache: "no-store" });
      if (res.status === 401) {
        if (rateLimited) {
          setLoginError("تلاش‌های زیاد — یک دقیقه صبر کنید و دوباره امتحان کنید.");
        } else {
          setLoginError("کلید مدیر درست نیست. کلید در فایل .env (ADMIN_PASSWORD) تعریف شده.");
          localStorage.removeItem(KEY_STORAGE);
        }
        setAdminKey(null);
        return false;
      }
      const json = await res.json();
      setChannels(json.channels ?? []);
      setCategories(json.categories ?? []);
      setMaxChannels(json.max ?? 80);
      setAdminKey(key);
      localStorage.setItem(KEY_STORAGE, key);
      setLoginError(null);
      return true;
    } catch {
      setLoginError("ارتباط با سرور برقرار نشد.");
      setAdminKey(null);
      return false;
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem(KEY_STORAGE) : null;
    if (saved) {
      void tryLogin(saved);
    } else {
      setChecking(false);
    }
  }, [tryLogin]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  // ---------- عملیات ----------
  const refreshList = useCallback(
    async (key: string) => {
      const res = await fetch("/api/admin/channels", { headers: { "x-admin-key": key }, cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setChannels(json.channels ?? []);
        setMaxChannels(json.max ?? 80);
      }
    },
    [],
  );

  const addChannel = useCallback(async () => {
    if (!adminKey || !input.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ input: input.trim(), category }),
      });
      const json = await res.json();
      setMessage({ kind: json.ok ? "ok" : "err", text: json.message ?? "پاسخ نامشخص" });
      if (json.ok) {
        setInput("");
        await refreshList(adminKey);
      }
    } catch {
      setMessage({ kind: "err", text: "ارتباط با سرور برقرار نشد." });
    } finally {
      setBusy(false);
    }
  }, [adminKey, input, category, refreshList]);

  const toggleChannel = useCallback(
    async (id: string, enabled: boolean) => {
      if (!adminKey) return;
      setChannels((prev) => prev.map((c) => (c.id === id ? { ...c, enabled } : c)));
      try {
        const res = await fetch("/api/admin/channels", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
          body: JSON.stringify({ id, enabled }),
        });
        const json = await res.json();
        setMessage({ kind: json.ok ? "ok" : "err", text: json.message ?? "" });
        if (!json.ok) await refreshList(adminKey);
      } catch {
        setMessage({ kind: "err", text: "ارتباط با سرور برقرار نشد." });
      }
    },
    [adminKey, refreshList],
  );

  const deleteChannel = useCallback(
    async (id: string) => {
      if (!adminKey) return;
      setChannels((prev) => prev.filter((c) => c.id !== id));
      try {
        const res = await fetch("/api/admin/channels", {
          method: "DELETE",
          headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
          body: JSON.stringify({ id }),
        });
        const json = await res.json();
        setMessage({ kind: json.ok ? "ok" : "err", text: json.message ?? "" });
      } catch {
        setMessage({ kind: "err", text: "ارتباط با سرور برقرار نشد." });
      }
    },
    [adminKey],
  );

  const enabledCount = channels.filter((c) => c.enabled).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="بخش مدیر — مدیریت کانال‌های تلگرام"
        className="modal-surface max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl p-5 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <Icon name="shield" className="h-5 w-5" />
            بخش مدیر — کانال‌های تلگرام
          </h2>
          <button onClick={onClose} aria-label="بستن بخش مدیر" className="modal-close">
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        {/* ---------- ورود ---------- */}
        {checking && <p className="py-8 text-center text-sm text-ink2" role="status">در حال بررسی دسترسی…</p>}

        {!checking && !adminKey && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void tryLogin(keyInput.trim());
            }}
            className="space-y-3"
          >
            <p className="text-sm leading-6 text-ink">
              این بخش فقط برای مدیر سایت است. کلید مدیر در فایل <code dir="ltr" className="rounded bg-panel2 px-1.5 py-0.5 text-xs text-emerald-300">.env</code> روی مقدار{" "}
              <code dir="ltr" className="rounded bg-panel2 px-1.5 py-0.5 text-xs text-emerald-300">ADMIN_PASSWORD</code> تعریف شده است.
            </p>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="کلید مدیر"
              aria-label="کلید مدیر"
              autoComplete="off"
              className="input w-full"
            />
            {loginError && <p className="text-xs text-rose-400">{loginError}</p>}
            <button
              type="submit"
              className="btn btn-primary w-full"
            >
              ورود به بخش مدیر
            </button>
          </form>
        )}

        {/* ---------- پنل ---------- */}
        {!checking && adminKey && (
          <div className="space-y-5">
            {/* افزودن کانال */}
            <section className="rounded-xl border border-line bg-panel2/60 p-4" aria-label="افزودن کانال جدید">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-300">
                <Icon name="link" className="h-4 w-4" />
                افزودن کانال عمومی تلگرام
              </h3>
              <p className="mb-3 text-xs leading-5 text-ink2">
                هر ۴ فرمت پذیرفته می‌شود — سایت خودش بررسی می‌کند کانال عمومی و قابل خواندن است، بعد اضافه می‌شود و{" "}
                <b className="text-ink">همان لحظه</b> آخرین خبرهایش وارد سایت می‌شود:
                <br />
                <span dir="ltr" className="mt-1 inline-block rounded bg-panel px-2 py-1 font-mono text-[11px] text-ink">
                  https://telegram.me/s/user · https://t.me/user · @user · user
                </span>
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void addChannel();
                  }}
                  placeholder="مثلاً https://t.me/s/mychannel یا @mychannel"
                  aria-label="آدرس یا یوزرنیم کانال تلگرام"
                  dir="ltr"
                  className="input min-w-0 flex-1 text-left"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label="دستهٔ خبری کانال"
                  className="input max-w-full"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.emoji} {c.label}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => void addChannel()}
                  disabled={busy || !input.trim()}
                  className="btn btn-primary shrink-0"
                >
                  {busy ? "در حال بررسی…" : "بررسی و افزودن"}
                </button>
              </div>
              {message && (
                <p
                  role="status"
                  className={`mt-2 rounded-lg px-3 py-2 text-xs leading-5 ${
                    message.kind === "ok" ? "bg-emerald-500/10 text-emerald-300" : "bg-rose-500/10 text-rose-300"
                  }`}
                >
                  {message.text}
                </p>
              )}
            </section>

            {/* جدول کانال‌ها */}
            <section aria-label="کانال‌های تلگرام سایت">
              <div className="mb-2 flex items-center justify-between text-xs text-ink2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Icon name="broadcast" className="h-4 w-4" />
                  کانال‌های سایت
                  <span className="font-normal text-ink3">({enabledCount} فعال از {channels.length} · سقف {maxChannels})</span>
                </h3>
              </div>
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-right text-xs">
                  <thead className="bg-panel2/70 text-ink">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-semibold">کانال</th>
                      <th scope="col" className="px-2 py-2 font-semibold">دسته</th>
                      <th scope="col" className="px-2 py-2 font-semibold">وضعیت آخرین fetch</th>
                      <th scope="col" className="px-2 py-2 font-semibold">فعال</th>
                      <th scope="col" className="px-2 py-2 font-semibold">حذف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/70">
                    {channels.map((c) => {
                      const cat = categories.find((x) => x.id === c.category);
                      return (
                        <tr key={c.id} className={c.enabled ? "text-ink" : "text-ink3"}>
                          <td className="max-w-[220px] px-3 py-2">
                            <div className="truncate font-semibold" title={c.name}>
                              {c.addedBy === "admin" && (
                                <span className="me-1 inline-flex items-center text-amber-400" title="افزودهٔ ادمین">
                                  <Icon name="star" className="h-3.5 w-3.5" />
                                </span>
                              )}
                              {c.name}
                            </div>
                            <div dir="ltr" className="truncate text-left text-[11px] text-ink3">
                              @{c.id}
                              {c.subs ? ` · ${c.subs}` : ""}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-2 py-2">
                            {cat ? `${cat.emoji} ${cat.label}` : c.category}
                          </td>
                          <td className="whitespace-nowrap px-2 py-2">
                            {c.lastStatus === "ok" ? (
                              <span className="inline-flex items-center gap-1 text-emerald-400">
                                <Icon name="check" className="h-3.5 w-3.5" />
                                {c.lastCount ?? 0} خبر
                              </span>
                            ) : c.lastStatus ? (
                              <span className="inline-flex items-center gap-1 text-rose-400" title={c.lastStatus}>
                                <Icon name="close" className="h-3.5 w-3.5" />
                                خطا
                              </span>
                            ) : (
                              <span className="text-ink3">— هنوز</span>
                            )}
                          </td>
                          <td className="px-2 py-2">
                            <button
                              onClick={() => void toggleChannel(c.id, !c.enabled)}
                              role="switch"
                              aria-checked={c.enabled}
                              aria-label={`${c.enabled ? "غیرفعال‌سازی" : "فعال‌سازی"} کانال ${c.name}`}
                              className={`relative h-5 w-9 rounded-full transition ${c.enabled ? "bg-emerald-600" : "bg-ink3/50"}`}
                            >
                              <span
                                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${c.enabled ? "end-0.5" : "start-0.5"}`}
                              />
                            </button>
                          </td>
                          <td className="px-2 py-2">
                            <button
                              onClick={() => void deleteChannel(c.id)}
                              aria-label={`حذف کانال ${c.name}`}
                              className="inline-flex items-center rounded px-1.5 py-1 text-rose-400 transition hover:bg-rose-500/10 hover:text-red-300"
                            >
                              <Icon name="trash" className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[11px] leading-5 text-ink3">
                کانال‌های <span className="inline-flex items-center align-middle text-amber-400"><Icon name="star" className="h-3 w-3" /></span> را شما (ادمین) اضافه کرده‌اید؛ بقیه بذر اولیهٔ سایت‌اند.
                کانال غیرفعال از چرخهٔ ۱۰ دقیقهٔ خبر حذف می‌شود ولی در دیتابیس می‌ماند. تغییرات برای همهٔ بازدیدکننده‌ها اعمال می‌شود.
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
