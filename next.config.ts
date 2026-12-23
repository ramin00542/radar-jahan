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
};

export default nextConfig;
