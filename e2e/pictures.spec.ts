import { expect, test, type Page } from "@playwright/test";
import { withSave } from "./helpers";

/** Every picture the page asks for: its path and its size in bytes. */
function pictures(page: Page) {
  const seen: { path: string; status: number; bytes: number }[] = [];
  page.on("response", async (res) => {
    if (res.request().resourceType() !== "image") return;
    const bytes = (await res.body().catch(() => Buffer.alloc(0))).length;
    seen.push({ path: new URL(res.url()).pathname, status: res.status(), bytes });
  });
  return seen;
}
const original = /^\/(cards|backs)\/.*\.jpg$/;

test("the card gallery opens on less than 1 MB of pictures and loads the rest on the way down", async ({ page, browserName }) => {
  test.slow(); // it scrolls past every card
  await page.setViewportSize({ width: 1440, height: 900 });
  const seen = pictures(page);
  await page.goto("/card-demo");
  await expect(page.locator('img[src*="/img/cards/adam"]').first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(seen.reduce((n, p) => n + p.bytes, 0)).toBeLessThan(1_000_000);

  const first = seen.length;
  // WebKit on a machine without a graphics card (CI) takes seconds for a frame of this page: there, only the first screens.
  const whole = browserName !== "webkit";
  await page.evaluate(async (all) => {
    const end = all ? Infinity : 5600;
    for (let y = 0; y < Math.min(end, document.documentElement.scrollHeight); y += 700) {
      scrollTo(0, y);
      // Two drawn frames, however slow: cards that never come on screen are not loaded.
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 80))));
    }
  }, whole);
  await page.waitForLoadState("networkidle");
  expect(seen.length).toBeGreaterThan(first + (whole ? 150 : 15));
  expect(seen.filter((p) => p.status >= 400 || original.test(p.path))).toEqual([]); // every light copy exists
  // The cards that were passed are gone again: only those near the screen are kept.
  const kept = await page.locator('img[src*="-thumb.webp"]').evaluateAll((all) => new Set(all.map((img) => img.getAttribute("src"))).size); // a starter card draws its picture more than once
  expect(kept).toBeLessThan(40);
});

test("a card looked at up close is the original picture", async ({ page }) => {
  const seen = pictures(page);
  await withSave(page, { cleared: {}, collection: { adam: 1 }, history: [], points: 0 });
  await page.goto("/collection");
  await page.locator('button:has(img[src*="/img/cards/adam-thumb"])').click();
  await expect(page.locator('img[src$="/cards/adam.jpg"]').first()).toBeVisible();
  // Its back is the original too: a tap turns the card over.
  await expect.poll(() => seen.filter((p) => original.test(p.path)).map((p) => p.path).sort()).toEqual(["/backs/bible.jpg", "/cards/adam.jpg"]);
});

test("a battle shows the standard pictures, and the original if one is missing", async ({ page }) => {
  await page.route("**/img/cards/david-standard.webp", (route) => route.fulfill({ status: 404 }));
  const seen = pictures(page);
  await withSave(page, { cleared: { eden: 1, ark: 1, redSea: 1, jericho: 1 }, collection: {}, history: [], points: 0 });
  await page.goto("/campaign/goliath");
  await expect(page.locator('img[src*="/img/cards/jonathan-standard"]').first()).toBeVisible();
  await expect(page.locator('img[src$="/cards/david.jpg"]').first()).toBeVisible();
  await expect.poll(() => seen.filter((p) => original.test(p.path)).map((p) => p.path)).toEqual(["/cards/david.jpg"]);
});
