import type { NextConfig } from "next";

// Plain files for a static host such as Cloudflare (scripts/build-static.mjs). Next.js cannot export with Cache Components
// or Partial Prefetching on; the game has no server data, so its pages are the same either way.
const staticExport = process.env.STATIC_EXPORT === "1";

// The Lab: experiments that are not part of the game (docs/alpha/battlefield-perspective.md). Its pages are called
// page.lab.tsx, so without the switch they are not pages at all: no route, and none of their code in the build.
const lab = process.env.NEXT_PUBLIC_LAB === "1";

const nextConfig: NextConfig = {
  ...(lab ? { pageExtensions: ["tsx", "ts", "jsx", "js", "lab.tsx"] } : {}),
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
