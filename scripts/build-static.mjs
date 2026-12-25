// Builds the game as plain files in out/, for a static host such as Cloudflare Workers static assets (wrangler.jsonc).
//   pnpm build:static                                 a public build, as players get it
//   SITE=production pnpm build:static                 the same, but search engines may list it
//   NEXT_PUBLIC_ASSET_BASE=https://… pnpm build:static  original art and music from R2
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = "out";
/** Pages that are only in a build that asks for them. A static host answers 200 for any file it has, so a page that is
 * off must leave no file behind: Next.js writes its "not found" page under the page's own name. */
const SWITCHED = [
  { page: "free-pick", on: process.env.NEXT_PUBLIC_FREE_PICK === "1" },
  { page: "lab", on: false }, // experiments never go to a public site
];

const run = (cmd, args, env = {}) => {
  const { status } = spawnSync(cmd, args, { stdio: "inherit", env: { ...process.env, ...env } });
  if (status !== 0) process.exit(status ?? 1);
};

// Next.js also reads .env.local. Naming the switches here keeps a developer's own settings out of the build.
const given = (name) => ({ [name]: process.env[name] ?? "" });
run("node", ["scripts/images.mjs"]);
run("next", ["build"], { STATIC_EXPORT: "1", ...given("NEXT_PUBLIC_ASSET_BASE"), NEXT_PUBLIC_LAB: "", ...given("NEXT_PUBLIC_FREE_PICK"), ...given("NEXT_PUBLIC_DEBUG_FREE_PACKS") });

for (const { page, on } of SWITCHED) {
  if (on) continue;
  for (const name of [page, `${page}.html`, `${page}.txt`]) rmSync(join(OUT, name), { recursive: true, force: true });
  const left = readdirSync(OUT).filter((f) => f === page || f.startsWith(`${page}.`));
  if (left.length) throw new Error(`${page} is off but ${left.join(", ")} would be served`);
}
if (!existsSync(join(OUT, "404.html"))) throw new Error("out/404.html is missing");

writeFileSync(
  join(OUT, "_headers"),
  `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
${process.env.SITE === "production" ? "" : "  X-Robots-Tag: noindex\n"}
/_next/static/*
  Cache-Control: public, max-age=31536000, immutable
`,
);

// Cloudflare's limits: 25 MiB for one file, 20,000 files on the free plan.
const files = readdirSync(OUT, { recursive: true }).map((f) => join(OUT, f)).filter((f) => statSync(f).isFile());
const sizes = files.map((f) => statSync(f).size);
const largest = Math.max(...sizes);
const mb = (n) => (n / 1e6).toFixed(1);
console.log(`${files.length} files, ${mb(sizes.reduce((a, b) => a + b, 0))} MB, largest ${mb(largest)} MB`);
if (largest > 25 * 1024 ** 2 || files.length > 20_000) throw new Error("over Cloudflare's limits for static assets");
