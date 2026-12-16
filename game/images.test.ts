import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("picture sizes", () => {
  it("names the light copies made by scripts/images.mjs", async () => {
    const { picture } = await import("./images");
    expect(picture("/cards/adam.jpg", "thumb")).toBe("/img/cards/adam-thumb.webp");
    expect(picture("/cards/scripture/trains.jpg", "standard")).toBe("/img/cards/scripture/trains-standard.webp");
    expect(picture("/cards/adam.jpg?v=2", "thumb")).toBe("/img/cards/adam-thumb.webp?v=2");
  });

  it("serves only the originals from the bucket", async () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_BASE", "https://example.r2.dev");
    const { picture } = await import("./images");
    expect(picture("/cards/adam.jpg", "full")).toBe("https://example.r2.dev/cards/adam.jpg");
    expect(picture("/cards/adam.jpg", "thumb")).toBe("/img/cards/adam-thumb.webp");
  });
});
