import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  output: process.env.NOTEWISE_STANDALONE === "1" ? "standalone" : undefined,
  outputFileTracingRoot: process.cwd(),
};

export default nextConfig;
