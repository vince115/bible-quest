import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3210);
/** E2E_STATIC=1 plays the static export on Cloudflare's local simulator instead of `next start`. */
const STATIC = process.env.E2E_STATIC === "1";
/** With E2E_BUILT=1 as well, it plays the files already in out/ instead of building them again. */
const BUILT = process.env.E2E_BUILT === "1";
/** E2E_LAB=1 builds with the Lab (next.config.ts) and plays only its tests. */
const LAB = process.env.E2E_LAB === "1";

// End-to-end tests play the production build, with the settings a player gets (no debug switches, art from /public).
export default defineConfig({
  testDir: "e2e",
  ...(LAB ? { testMatch: /lab\.spec\.ts/ } : {}),
  timeout: 90_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: "zh-TW",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: LAB ? /lab\.spec\.ts/ : /(smoke|guide|save|interruption|motion)\.spec\.ts/ },
    // WebKit is the engine of Safari, but this is not Safari: an iPhone still has to be checked by hand (docs/alpha/browsers.md).
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "iphone", use: { ...devices["iPhone 15"] }, testMatch: LAB ? /lab\.spec\.ts/ : /(smoke|browser|guide|save|interruption|motion)\.spec\.ts/ },
  ],
  webServer: {
    command: STATIC
      ? `${BUILT ? "" : "pnpm build:static && "}pnpm exec wrangler dev --ip 127.0.0.1 --port ${PORT}`
      : `pnpm build && pnpm start --hostname 127.0.0.1 --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: { NEXT_PUBLIC_ASSET_BASE: "", NEXT_PUBLIC_DEBUG_FREE_PACKS: "", NEXT_PUBLIC_FREE_PICK: "", NEXT_PUBLIC_LAB: LAB ? "1" : "", NEXT_TELEMETRY_DISABLED: "1" },
  },
});
