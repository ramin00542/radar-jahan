// رستر کردن لوگوی SVG به PNG برای apple-touch-icon و آیکن‌های ۱۹۲/۵۱۲
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const svgPath = resolve(process.cwd(), "public/logo.svg");
const svg = readFileSync(svgPath);

// پس‌زمینهٔ مات لازم است — آیکن iOS شفافیت را سیاه نشان می‌دهد
const bg = `<rect width="96" height="96" fill="#070b14"/>`;
const opaqueSvg = svg
  .toString()
  .replace(`role="img" aria-label="لوگوی رادار جهان">`, `role="img" aria-label="لوگوی رادار جهان">${bg}`);

const targets = [
  { file: "public/apple-touch-icon.png", size: 180 },
  { file: "public/icon-192.png", size: 192 },
  { file: "public/icon-512.png", size: 512 },
];

for (const t of targets) {
  await sharp(Buffer.from(opaqueSvg))
    .resize(t.size, t.size)
    .png({ compressionLevel: 9 })
    .toFile(resolve(process.cwd(), t.file));
  console.log("OK", t.file, t.size);
}
