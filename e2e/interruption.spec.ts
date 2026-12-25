import { expect, test, type Page } from "@playwright/test";
import { autoBattle, fastAndRepeatable, fight, press, readSave, withSave } from "./helpers";

const begin = async (page: Page, path = "/campaign/eden") => {
  await page.goto(path);
  await press(page.getByRole("button", { name: "出戰", exact: true }));
  await expect(page.getByRole("button", { name: "結束回合" })).toBeVisible();
};
/** Reloads, and says whether the browser asked first (it is told to go ahead). */
const asked = async (page: Page) => {
  let n = 0;
  const count = (d: import("@playwright/test").Dialog) => {
    if (d.type() === "beforeunload") n++;
    void d.accept();
  };
  page.on("dialog", count);
  await page.reload();
  page.off("dialog", count);
  return n > 0;
};
const menu = async (page: Page, name: string) => {
  const open = page.getByRole("button", { name: "開啟選單" });
  if (await open.isVisible()) await open.click();
  await page.getByRole("navigation", { name: "主選單" }).filter({ visible: true }).getByRole("link", { name, exact: true }).click();
};

test("the browser asks before a reload only while a battle is unfinished", async ({ page }) => {
  await withSave(page, { cleared: { eden: 1 }, collection: {}, history: [], points: 500 });
  await page.goto("/campaign/eden");
  await page.getByRole("heading", { name: "伊甸園" }).click(); // a browser only asks someone who has used the page
  expect(await asked(page)).toBe(false); // choosing a party
  await begin(page);
  expect(await asked(page)).toBe(true);
  await expect(page.getByRole("button", { name: "出戰", exact: true })).toBeVisible();
  expect((await readSave(page))!.points).toBe(500);

  await begin(page);
  await page.getByRole("button", { name: "離開戰鬥" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "關卡列表" }).click();
  await expect(page).toHaveURL(/\/campaign$/);
  expect(await asked(page)).toBe(false); // given up on purpose
});

test("staying keeps the battle", async ({ page }) => {
  await begin(page);
  await press(page.getByRole("button", { name: "抽滿", exact: true }));
  const dialog = page.waitForEvent("dialog");
  await page.evaluate(() => void setTimeout(() => location.reload(), 0));
  await (await dialog).dismiss();
  await expect(page.getByTitle("查看卡片")).toHaveCount(5);
});

test("a reward is given once: after a win no question, and a reload gives nothing more", async ({ page }) => {
  await fastAndRepeatable(page);
  await page.goto("/campaign/eden");
  await fight(page, "第一輪結束");
  expect(await asked(page)).toBe(true); // between the rounds the stage is not cleared yet
  expect((await readSave(page))?.cleared.eden).toBeUndefined();

  await fight(page, "第一輪結束");
  await page.getByRole("button", { name: /進入第二輪/ }).click();
  await autoBattle(page);
  await expect(page.getByRole("heading", { name: "勝利", exact: true })).toBeVisible({ timeout: 60_000 });
  const save = await readSave(page);
  expect(save!.history).toHaveLength(1);
  expect(await asked(page)).toBe(false);
  await expect(page.getByRole("button", { name: "出戰", exact: true })).toBeVisible();
  expect(await readSave(page)).toEqual(save);
  await page.goBack();
  await page.goForward();
  expect(await readSave(page)).toEqual(save);
});

test("other pages open freely and the battle waits; another battle asks first", async ({ page }) => {
  await withSave(page, { cleared: { eden: 1 }, collection: { adam: 1 }, history: [], points: 500 });
  await begin(page);
  await press(page.getByRole("button", { name: "抽滿", exact: true }));
  await menu(page, "我的卡池");
  await expect(page.getByRole("heading", { name: "我的卡池" })).toBeVisible();
  await menu(page, "主線闖關");
  await page.locator('main a[href="/campaign/eden"]').click();
  await expect(page.getByTitle("查看卡片")).toHaveCount(5);

  const question = page.getByRole("region", { name: "你還有一場沒打完的戰鬥" });
  await menu(page, "自有卡牌闖關");
  await expect(question).toContainText("伊甸園");
  await question.getByRole("link", { name: "回到那場戰鬥" }).click();
  await expect(page.getByTitle("查看卡片")).toHaveCount(5);
  await menu(page, "自有卡牌闖關");
  await question.getByRole("button", { name: "放棄那一場" }).click();
  await expect(page.getByRole("heading", { name: "選擇出戰角色" })).toBeVisible();
  await menu(page, "主線闖關");
  await page.locator('main a[href="/campaign/eden"]').click();
  await expect(page.getByRole("button", { name: "出戰", exact: true })).toBeVisible();
});
