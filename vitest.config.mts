import { defineConfig } from "vitest/config";

// The auto-battle tests play out a battle for every card, so they grow with the roster:
// give them room beyond the 5 s default when the whole suite runs in parallel.
export default defineConfig({
  // The same "@/..." import paths as tsconfig.json (tests run from the project root).
  resolve: { alias: { "@": process.cwd() } },
  // Playwright's tests (e2e/*.spec.ts) are run by `pnpm e2e`.
  test: { testTimeout: 30_000, include: ["{game,components,scripts}/**/*.test.ts"] },
});
