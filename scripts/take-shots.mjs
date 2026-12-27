/* اسکرین‌شات صفحه‌های سایت برای بازبینی بصری — با playwright نصب‌شده در سندباکس */
import { chromium } from "playwright";

const OUT = "/tmp/shots";
const BASE = "http://localhost:3000";

const targets = [
  { name: "dash-desktop", url: `${BASE}/`, w: 1440, h: 960 },
  { name: "dash-mobile", url: `${BASE}/`, w: 390, h: 844 },
  { name: "cal-desktop", url: `${BASE}/?tab=calendar`, w: 1440, h: 960 },
  { name: "cal-mobile", url: `${BASE}/?tab=calendar`, w: 390, h: 844 },
  { name: "news-desktop", url: `${BASE}/?tab=news`, w: 1440, h: 960 },
  { name: "conv-desktop", url: `${BASE}/?tab=converter`, w: 1440, h: 960 },
  { name: "sources-desktop", url: `${BASE}/?tab=sources`, w: 1440, h: 960 },
  { name: "settings-mobile", url: `${BASE}/`, w: 390, h: 844, openSettings: true },
];

const browser = await chromium.launch();
for (const t of targets) {
  const ctx = await browser.newContext({ viewport: { width: t.w, height: t.h }, deviceScaleFactor: 1.5 });
  const page = await ctx.newPage();
  await page.goto(t.url, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1800);
  if (t.openSettings) {
    await page.click('button[aria-label^="تنظیمات"]').catch(() => {});
    await page.waitForTimeout(700);
  }
  await page.screenshot({ path: `${OUT}/${t.name}.png`, fullPage: !t.openSettings });
  await ctx.close();
  console.log("shot:", t.name);
}
await browser.close();
