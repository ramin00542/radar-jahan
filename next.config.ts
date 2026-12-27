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
  poweredByHeader: false,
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
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          { key: "Content-Security-Policy-Report-Only", value: "default-src 'self'; img-src 'self' https: data:; media-src 'self' https:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' https:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
