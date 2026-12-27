/**
 * اسکولر پس‌زمینه رادار جهان
 * این فایل فقط «یک‌بار» در startup سرور توسط Next.js اجرا می‌شود (register)
 * و مستقل از بازدید کاربر، هر ۱۰ دقیقه refreshAllFeeds را صدا می‌زند.
 */
export async function register() {
  // فقط در runtime نود (نه edge)
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // محافظ در برابر ثبت مجدد (HMR در dev یا فراخوانی دوباره)
  const g = globalThis as unknown as { __worldRadarSchedulerStarted?: boolean };
  if (g.__worldRadarSchedulerStarted) return;
  g.__worldRadarSchedulerStarted = true;

  const INTERVAL_MS = 10 * 60_000; // هر ۱۰ دقیقه
  let running = false;

  async function tick(reason: string) {
    if (running) return; // همپوشانی نداشته باشد
    running = true;
    const started = Date.now();
    try {
      const { refreshAllFeeds } = await import("@/lib/news");
      const results = await refreshAllFeeds();
      const ok = results.filter((r) => r.status === "ok");
      const articles = ok.reduce((s, r) => s + r.count, 0);
      console.log(
        `[radar-scheduler] ${reason}: refresh OK in ${Date.now() - started}ms — feeds=${results.length} ok=${ok.length} failed=${results.length - ok.length} articles=${articles}`,
      );
      const failed = results.filter((r) => r.status === "error");
      if (failed.length > 0) {
        console.warn(
          `[radar-scheduler] ${reason}: failed feeds -> ${failed.map((f) => `${f.feedId}(${f.error ?? "?"})`).join(", ").slice(0, 500)}`,
        );
      }
    } catch (err) {
      console.error(
        `[radar-scheduler] ${reason}: refresh FAILED in ${Date.now() - started}ms —`,
        err instanceof Error ? err.message : err,
      );
    } finally {
      running = false;
    }
  }

  // اولین دریافت ۱۵ ثانیه پس از بالاآمدن سرور؛ سپس هر ۱۰ دقیقه برای همیشه
  const first = setTimeout(() => void tick("startup"), 15_000);
  first.unref();
  const timer = setInterval(() => void tick("scheduled"), INTERVAL_MS);
  timer.unref();

  console.log("[radar-scheduler] background news refresh scheduled: first in 15s, then every 10 minutes");

  // ---- کرون روزانهٔ مناسبت‌ها — «متخصص تقویم همه‌تمدن‌ها» ----
  // هر روز ساعت ۰۰:۳۰ تهران (۲۱:۰۰ UTC — تهران از ۱۴۰۱ ساعت تابستانی ندارد)
  // تاریخ «فردا» گرفته می‌شود، از ۸ منبع کراول و در جدول calendar_events upsert می‌شود.
  // علاوه بر آن، ۲۰ ثانیه پس از بوت، مناسبت‌های «امروز» هم یک‌بار پر می‌شوند.
  const g2 = globalThis as unknown as { __worldRadarOccasionSchedulerStarted?: boolean };
  if (g2.__worldRadarOccasionSchedulerStarted) return;
  g2.__worldRadarOccasionSchedulerStarted = true;

  let occRunning = false;

  async function occasionTick(reason: string) {
    if (occRunning) return;
    occRunning = true;
    const started = Date.now();
    try {
      const { crawlOccasionsForDate, tehranIsoDate } = await import("@/lib/occasion-crawler");
      // کرون روزانه: فردای تهران · بوت: امروزِ تهران
      const target = reason === "daily-0030-tehran" ? tehranIsoDate(1) : tehranIsoDate(0);
      const summaries = await crawlOccasionsForDate(target);
      const added = summaries.reduce((s, r) => s + r.added, 0);
      const updated = summaries.reduce((s, r) => s + r.updated, 0);
      console.log(
        `[occasion-scheduler] ${reason}: crawled ${target} in ${Date.now() - started}ms — added=${added} updated=${updated}`,
      );
    } catch (err) {
      console.error(
        `[occasion-scheduler] ${reason}: crawl FAILED in ${Date.now() - started}ms —`,
        err instanceof Error ? err.message : err,
      );
    } finally {
      occRunning = false;
    }
  }

  function msUntilNextUtc(hour: number, minute: number): number {
    const now = new Date();
    const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hour, minute, 0, 0));
    if (target.getTime() <= now.getTime()) target.setUTCDate(target.getUTCDate() + 1);
    return target.getTime() - now.getTime();
  }

  const occStartup = setTimeout(() => void occasionTick("startup"), 20_000);
  occStartup.unref();
  // ۰۰:۳۰ تهران = ۲۱:۰۰ UTC
  const occFirst = setTimeout(() => {
    void occasionTick("daily-0030-tehran");
    const occTimer = setInterval(() => void occasionTick("daily-0030-tehran"), 24 * 3600_000);
    occTimer.unref();
  }, msUntilNextUtc(21, 0));
  occFirst.unref();

  console.log("[occasion-scheduler] daily occasions crawl scheduled: startup(+20s) then every day at 00:30 Tehran (21:00 UTC) for tomorrow");
}
