import type { NextConfig } from "next";

// Static export so the demo can be hosted on GitHub Pages; PAGES_BASE is the repo path there.
const nextConfig: NextConfig = {
  output: "export",
  devIndicators: false,
  env: { NEXT_PUBLIC_BASE: process.env.PAGES_BASE || "" },
  basePath: process.env.PAGES_BASE || "",
};
export default nextConfig;
