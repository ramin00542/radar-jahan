import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // ریشهٔ trace را به‌اجبار روی همین پروژه پین می‌کنیم تا اگر پروژه داخل
  // پوشه‌ای با lockfile والد (monorepo/دانلود داخل پوشهٔ دیگر) بیلد شود،
  // standalone در همان .next/standalone/server.js ساخته شود نه در مسیر نسبی.
  outputFileTracingRoot: process.cwd(),
  /* config options here */
  typescript: {
    ignoreBuildErrors: false,
  },
  reactStrictMode: true,
  // هدرهای امنیتی پایه (ممیزی ۲۷ دسامبر ۲۰۲۶) — در هر پاسخ و از هر مسیری که سرو شود.
  // CSP سخت‌گیرانه به nonce در SSR نیاز دارد و به سطح P2 نقشهٔ راه موکول شده است.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
