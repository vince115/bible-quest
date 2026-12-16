import { expect, test, type Page } from "@playwright/test";
import { autoBattle, fastAndRepeatable, fight, readSave, withSave } from "./helpers";

const STAGES = ["eden", "ark", "redSea", "jericho", "goliath", "carmel", "lions", "temptation", "gerasa"];
const LOCKED = "尚未解鎖・先通過前一關";

/** Which stages the list lets the player enter, once it has read the save. */
async function openStages(page: Page) {
  await expect(page.locator('main a[href="/campaign/eden"]')).toBeVisible();
  const hrefs = await page.locator('main a[href^="/campaign/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!.split("/").pop()!));
  await expect(page.getByText(LOCKED)).toHaveCount(STAGES.length - hrefs.length);
  return hrefs;
}

test("a new player can only enter Eden, also by address", async ({ page }) => {
  await page.goto("/campaign");
  expect(await openStages(page)).toEqual(["eden"]);
  for (const id of STAGES.slice(1)) {
    await page.goto(`/campaign/${id}`);
    await expect(page.getByText(LOCKED)).toBeVisible();
    await expect(page.getByRole("button", { name: "出戰", exact: true })).toHaveCount(0);
  }
  await page.getByRole("link", { name: "關卡列表" }).click();
  await expect(page).toHaveURL(/\/campaign$/);
});

test("a returning player finds the line where it was left, also after a reload", async ({ page }) => {
  await withSave(page, { cleared: { eden: 1, ark: 2, redSea: 1 }, collection: { adam: 1 }, history: [], points: 700 });
  await page.goto("/campaign");
  expect(await openStages(page)).toEqual(STAGES.slice(0, 4));
  await page.reload();
  expect(await openStages(page)).toEqual(STAGES.slice(0, 4));
  await expect(page.getByText("已通關 ×2")).toBeVisible();
});

test("a save with gaps keeps its cleared stages open", async ({ page }) => {
  await withSave(page, { cleared: { goliath: 1 }, collection: {}, history: [], points: 500 });
  await page.goto("/campaign");
  expect(await openStages(page)).toEqual(["eden", "goliath"]);
  await page.goto("/campaign/goliath");
  await expect(page.getByRole("button", { name: "出戰", exact: true })).toBeVisible();
});

test("with every stage cleared, everything is open", async ({ page }) => {
  await withSave(page, { cleared: Object.fromEntries(STAGES.map((s) => [s, 1])), collection: {}, history: [], points: 0 });
  await page.goto("/campaign");
  expect(await openStages(page)).toEqual(STAGES);
});

test("an unreadable save starts a new game instead of a broken page", async ({ page }) => {
  await withSave(page, "{not json");
  await page.goto("/campaign");
  expect(await openStages(page)).toEqual(["eden"]);
});

test("leaving in the middle of a battle changes nothing in the save", async ({ page }) => {
  await withSave(page, { cleared: {}, collection: {}, history: [], points: 500 });
  await page.goto("/campaign/eden");
  await page.getByRole("button", { name: "出戰", exact: true }).click();
  await expect(page.getByRole("button", { name: "結束回合" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "出戰", exact: true })).toBeVisible();
  expect((await readSave(page))?.cleared).toEqual({});
});

test("clearing Eden's two rounds pays the reward, opens the ark, and the dropped card can be fielded", async ({ page }) => {
  await fastAndRepeatable(page);
  await page.goto("/campaign/eden");
  await fight(page, "第一輪結束");
  expect((await readSave(page))?.cleared.eden).toBeUndefined(); // the first round alone clears nothing
  await page.getByRole("button", { name: /進入第二輪/ }).click();
  await autoBattle(page);
  await expect(page.getByRole("heading", { name: "勝利", exact: true })).toBeVisible({ timeout: 60_000 });

  const save = (await readSave(page))!;
  expect(save.cleared).toEqual({ eden: 1 });
  expect(save.points).toBe(800); // 500 to start with, 300 for the first clear
  expect(save.history).toHaveLength(1);
  const card = save.history[0].card;
  expect(save.collection).toEqual({ [card]: 1 });

  await page.getByRole("link", { name: /下一關/ }).click();
  await expect(page).toHaveURL(/\/campaign\/ark$/);
  await expect(page.getByRole("button", { name: "出戰", exact: true })).toBeVisible();

  await page.goto("/campaign");
  expect(await openStages(page)).toEqual(["eden", "ark"]);

  await page.goto("/collection");
  await expect(page.getByText("已收集 1 / 220 種・共 1 張")).toBeVisible();

  await page.goto("/battle-v3");
  await expect(page.getByRole("button", { name: "留守" }).or(page.getByRole("button", { name: "✓ 出戰" }))).toHaveCount(1);
});

test("a repeat clear pays less and does not open anything twice", async ({ page }) => {
  await fastAndRepeatable(page, 7);
  await withSave(page, { cleared: { eden: 1, ark: 1 }, collection: {}, history: [], points: 0 });
  await page.goto("/campaign/ark");
  await fight(page, "勝利");
  const save = (await readSave(page))!;
  expect(save.cleared).toEqual({ eden: 1, ark: 2 });
  expect(save.points).toBe(100);
});

test("a defeat gives nothing and opens nothing", async ({ page }) => {
  await withSave(page, { cleared: { eden: 1 }, collection: {}, history: [], points: 500 });
  await fastAndRepeatable(page);
  await page.goto("/campaign/ark");
  await page.getByRole("button", { name: "出戰", exact: true }).click();
  // Never act: end every turn until the waters win.
  const lost = page.getByRole("heading", { name: "戰敗", exact: true });
  for (let i = 0; i < 60 && !(await lost.isVisible()); i++) {
    const end = page.getByRole("button", { name: /結束回合/ });
    if (await end.isEnabled().catch(() => false)) await end.click({ timeout: 1000 }).catch(() => {});
    await page.waitForTimeout(150);
  }
  await expect(lost).toBeVisible();
  const save = (await readSave(page))!;
  expect([save.cleared, save.points, save.history]).toEqual([{ eden: 1 }, 500, []]);
  await expect(page.getByRole("link", { name: /下一關/ })).toHaveCount(0);
});

// Upright tablets have the tightest board: the deck lies just above the hit points of the right-hand card.
for (const [name, viewport] of Object.entries({ tablet: { width: 810, height: 1080 }, laptop: { width: 1280, height: 720 }, phone: { width: 390, height: 664 } })) {
  test(`the whole hand can be drawn at once on a ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await withSave(page, { cleared: Object.fromEntries(STAGES.map((s) => [s, 1])), collection: {}, history: [], points: 0 });
    await page.goto("/campaign/goliath");
    await page.getByRole("button", { name: "出戰", exact: true }).click();
    const drawAll = page.getByRole("button", { name: "抽滿", exact: true });
    await drawAll.click({ timeout: 10_000 });
    await expect(drawAll).toHaveCount(0);
  });
}
