// ساخت public/favicon.ico (ICO چندسایزی با PNG داخلش) + public/site.webmanifest
// دلیل: Android Chrome از SVG favicon پشتیبانی نمی‌کند و /favicon.ico را هم می‌خواهد؛
// در نبود آن‌ها کروم آیکن حرف اول دامنه (space-z.ai → «Z») نشان می‌دهد.
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const svgPath = resolve(process.cwd(), "public/logo.svg");
const svg = readFileSync(svgPath);

// پس‌زمینهٔ مات تیره — تا روی تم روشن مرورگر هم لوگو دیده شود
const bg = `<rect width="96" height="96" fill="#070b14"/>`;
const opaqueSvg = Buffer.from(
  svg
    .toString()
    .replace(
      `role="img" aria-label="لوگوی رادار جهان">`,
      `role="img" aria-label="لوگوی رادار جهان">${bg}`
    )
);

// ---- 1) رستر سایزهای موردنیاز ICO ----
const sizes = [16, 32, 48];
const pngs = [];
for (const s of sizes) {
  const buf = await sharp(opaqueSvg).resize(s, s).png({ compressionLevel: 9 }).toBuffer();
  pngs.push({ size: s, buf });
  console.log("raster", s, "->", buf.length, "bytes");
}

// ---- 2) بسته‌بندی ICO (PNG-in-ICO؛ پشتیبانی همهٔ مرورگرهای مدرن) ----
const headerSize = 6 + 16 * pngs.length;
let offset = headerSize;
const dirEntries = [];
for (const p of pngs) {
  const e = Buffer.alloc(16);
  e[0] = p.size === 256 ? 0 : p.size; // width
  e[1] = p.size === 256 ? 0 : p.size; // height
  e[2] = 0; // palette
  e[3] = 0; // reserved
  e.writeUInt16LE(1, 4); // planes
  e.writeUInt16LE(32, 6); // bpp
  e.writeUInt32LE(p.buf.length, 8);
  e.writeUInt32LE(offset, 12);
  dirEntries.push(e);
  offset += p.buf.length;
}
const ico = Buffer.concat([
  (() => {
    const h = Buffer.alloc(6);
    h.writeUInt16LE(0, 0); // reserved
    h.writeUInt16LE(1, 2); // type: icon
    h.writeUInt16LE(pngs.length, 4);
    return h;
  })(),
  ...dirEntries,
  ...pngs.map((p) => p.buf),
]);
writeFileSync(resolve(process.cwd(), "public/favicon.ico"), ico);
console.log("OK public/favicon.ico", ico.length, "bytes");

// ---- 3) وب‌مانیفست برای اندروید/PWA ----
const manifest = {
  name: "رادار جهان",
  short_name: "رادار جهان",
  description: "رادار خبری زنده از سراسر جهان به همراه تقویم چندسیستمی",
  lang: "fa",
  dir: "rtl",
  start_url: "/",
  display: "standalone",
  background_color: "#070b14",
  theme_color: "#070b14",
  icons: [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/logo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
  ],
};
writeFileSync(
  resolve(process.cwd(), "public/site.webmanifest"),
  JSON.stringify(manifest, null, 2)
);
console.log("OK public/site.webmanifest");
