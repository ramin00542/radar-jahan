// رندر و بازبینی بصری فایل دموی طراحی (آینهٔ سایت اصلی) — ۷ تب + چک سرریز 375px
import { chromium } from "playwright";
import { mkdirSync } from "fs";

const OUT = "/tmp/demo-shots2";
const FILE = "file:///home/z/my-project/download/radar-jahan-demo-design.html";
mkdirSync(OUT, { recursive: true });

const tabs = ["dashboard", "news", "calendar", "converter", "bookmarks", "sources", "guide"];
const browser = await chromium.launch();

const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1.5 });
const page = await ctx.newPage();
page.on("pageerror", e => console.log("PAGE-ERROR:", e.message));
await page.goto(FILE, { waitUntil: "networkidle", timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1500);
for (const t of tabs) {
  await page.click(`[data-tab="${t}"]`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${t}-desktop.png`, fullPage: true });
  console.log("shot:", t, "desktop");
}

// موبایل — چک سرریز در ۳۹۰ و ۳۷۵ + دو شات نمونه
for (const [w, h, tag] of [[390, 844, "mobile"], [375, 812, "375"]]) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
  const p = await c.newPage();
  p.on("pageerror", e => console.log("PAGE-ERROR:", e.message));
  await p.goto(FILE, { waitUntil: "networkidle", timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(1000);
  for (const t of tabs) {
    const sel = t === "guide" ? `.demo-banner [data-goto="guide"]` : `.dock-btn[data-tab="${t}"]`;
    await p.click(sel, { timeout: 5000 });
    await p.waitForTimeout(350);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    console.log(`${w}px ${t}: scrollWidth=${sw} ${sw <= w ? "OK" : "!!! OVERFLOW"}`);
    if (w === 390 && (t === "dashboard" || t === "calendar")) await p.screenshot({ path: `${OUT}/${t}-mobile.png`, fullPage: true });
  }
  await c.close();
}
await browser.close();
console.log("done");
