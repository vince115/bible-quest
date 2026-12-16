import { defineConfig } from "vitest/config";

// `pnpm sim`: the balance and economy simulations (scripts/*.sim.ts). They print tables; they are not part of the tests.
export default defineConfig({
  resolve: { alias: { "@": process.cwd() } },
  test: { include: ["scripts/**/*.sim.ts"], testTimeout: 1_800_000, fileParallelism: false },
});
