import type { NextConfig } from "next";

// NEXT_PUBLIC_BASE_PATH="/demo_erp_ai" builds the LCS demo served at limitcode.shop/demo_erp_ai
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  basePath,
};
export default nextConfig;
