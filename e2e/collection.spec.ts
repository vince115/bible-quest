import { expect, test, type Page } from "@playwright/test";
import { COPY_LIMIT, OVERFLOW_POINTS, PACKS, packCards } from "../game/v3/gacha";
import { translate } from "../game/i18n";
import { autoBattle, fastAndRepeatable, press, readSave, watchErrors, withSave } from "./helpers";

/** Tears open the pack on the stage and turns its five cards over. */
async function openPack(page: Page) {
  await page.getByRole("button", { name: "選這一包" }).click();
  await page.getByRole("button", { name: "撕開", exact: true }).click();
  await page.getByRole("button", { name: "全部翻開" }).click();
}

test("a pack is paid for, its five cards are kept, and they can be fielded", async ({ page }) => {
  await fastAndRepeatable(page);
  await page.goto("/gacha");
  await page.getByRole("button", { name: "選這一包" }).click();
  expect((await readSave(page))?.points ?? 500).toBe(500); // choosing costs nothing yet
  await page.getByRole("button", { name: "撕開", exact: true }).click();
  await page.getByRole("button", { name: "全部翻開" }).click();
  await page.getByRole("button", { name: "收進卡池" }).click();
  await expect(page.getByRole("button", { name: "再開一包" })).toBeVisible();

  const save = (await readSave(page))!;
  expect(save.points).toBe(200);
  expect(Object.values(save.collection).reduce((a, b) => a + b, 0)).toBe(5);

  await page.reload();
  await expect(page.getByText(/祝福點不夠/)).toBeVisible();
  await expect(page.getByRole("button", { name: "選這一包" })).toBeDisabled();

  await page.goto("/collection");
  await expect(page.getByText(new RegExp(`已收集 ${Object.keys(save.collection).length} / 248 種・共 5 張`))).toBeVisible();
});

test("cards past the sixth copy turn into blessing points", async ({ page }) => {
  await fastAndRepeatable(page);
  // Six of every card this pack can hold: all five are one too many.
  const full = Object.fromEntries(packCards(PACKS[0]).map((id) => [id, COPY_LIMIT]));
  await withSave(page, { cleared: {}, collection: full, history: [], points: 300 });
  await page.goto("/gacha");
  await openPack(page);
  const save = (await readSave(page))!;
  expect(save.collection).toEqual(full);
  // At least three N, an R and an SR; at most three R, an SR and a UR.
  expect(save.points).toBeGreaterThanOrEqual(3 * OVERFLOW_POINTS.N + OVERFLOW_POINTS.R + OVERFLOW_POINTS.SR);
  expect(save.points).toBeLessThanOrEqual(3 * OVERFLOW_POINTS.R + OVERFLOW_POINTS.SR + OVERFLOW_POINTS.UR);
});

test("without cards the own-cards challenge says where to get them", async ({ page }) => {
  await page.goto("/battle-v3");
  await expect(page.getByText("你還沒有卡牌")).toBeVisible();
  await expect(page.getByRole("button", { name: "至少選 1 位" })).toBeDisabled();
});

test("the own-cards challenge is fought with owned cards and pays no campaign reward", async ({ page }) => {
  await fastAndRepeatable(page);
  const save = { cleared: { eden: 1 }, collection: { david: 2, jonathan: 1, samuel: 1 }, history: [], points: 40 };
  await withSave(page, save);
  await page.goto("/battle-v3");
  const out = page.getByRole("button", { name: "留守", exact: true });
  while (await out.count()) await out.first().click();
  await page.getByRole("button", { name: "出戰", exact: true }).click();
  await autoBattle(page);
  await expect(page.getByRole("heading", { name: /^(勝利|戰敗)$/ })).toBeVisible({ timeout: 60_000 });
  expect(await readSave(page)).toEqual(save);
});

test("throwing a card away takes one copy, for good", async ({ page }) => {
  await withSave(page, { cleared: {}, collection: { adam: 2 }, history: [], points: 0 });
  await page.goto("/collection");
  await page.getByRole("button", { name: "放大檢視" }).click();
  await page.getByRole("button", { name: "丟棄", exact: true }).click();
  await page.getByRole("button", { name: "確定丟棄" }).click();
  await expect.poll(async () => (await readSave(page))!.collection).toEqual({ adam: 1 });
  await page.reload();
  await expect(page.getByText("已收集 1 / 248 種・共 1 張")).toBeVisible();
});

test("a second tab does not undo what the first one saved", async ({ page, context }) => {
  await withSave(page, { cleared: { eden: 1 }, collection: { adam: 2 }, history: [], points: 300 });
  await page.goto("/gacha");
  await expect(page.getByRole("button", { name: "選這一包" })).toBeEnabled();

  const other = await context.newPage();
  await other.goto("/collection");
  await other.getByRole("button", { name: "放大檢視" }).click();
  await other.getByRole("button", { name: "丟棄", exact: true }).click();
  await other.getByRole("button", { name: "確定丟棄" }).click();
  await expect.poll(async () => (await readSave(other))!.collection.adam).toBe(1);

  await openPack(page);
  const after = (await readSave(page))!;
  expect(Object.values(after.collection).reduce((a, b) => a + b, 0)).toBe(6); // the one left, and five new
});

test("the starter cards are collected, read in both languages and fielded", async ({ page }) => {
  await fastAndRepeatable(page);
  const errors = watchErrors(page);
  const starters = ["israelShepherd", "israelCraftsman", "israelWarrior", "mannaGatherer", "levite", "hornPriest", "gideonWarrior", "hebrewMidwife", "jerichoSpy"];
  await withSave(page, { cleared: { eden: 1 }, collection: Object.fromEntries(starters.map((id) => [id, 1])), history: [], points: 0 });
  await page.goto("/collection");
  await expect(page.getByText(/已收集 9 \/ 248 種・共 9 張/)).toBeVisible();
  await press(page.getByRole("switch", { name: "只看已擁有" })); // cards far off the screen are not drawn
  for (const id of starters) {
    const picture = page.locator(`img[alt="${translate("zh", `char.${id}.name`)}"]`).first();
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
  await page.getByRole("button", { name: "EN", exact: true }).first().click();
  await expect(page.locator('img[alt="Hebrew Midwife"]').first()).toBeAttached();
  await page.getByRole("button", { name: "中文", exact: true }).first().click();

  await page.goto("/battle-v3");
  const out = page.getByRole("button", { name: "留守", exact: true });
  for (let left = 9; left > 3; left--) {
    await expect(out).toHaveCount(left);
    await press(out.first());
  }
  await press(page.getByRole("button", { name: "出戰", exact: true }));
  await autoBattle(page);
  await expect(page.getByRole("heading", { name: /^(勝利|戰敗)$/ })).toBeVisible({ timeout: 60_000 });
  expect(errors).toEqual([]);
});
