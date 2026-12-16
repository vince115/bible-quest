import type { NextConfig } from "next";

// Plain files for a static host such as Cloudflare (scripts/build-static.mjs). Next.js cannot export with Cache Components
// or Partial Prefetching on; the game has no server data, so its pages are the same either way.
const staticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(staticExport ? { output: "export" as const } : { cacheComponents: true, partialPrefetching: true }),
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
