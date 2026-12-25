import { expect, test, type Page } from "@playwright/test";
import { autoBattle, fastAndRepeatable, press, withSave } from "./helpers";

test.describe.configure({ mode: "parallel" });

const tip = (page: Page) => page.getByRole("region", { name: "新手教學" });
const SHOTS = process.env.SHOTS;
const shot = async (page: Page, name: string) => void (SHOTS && (await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-${name}.png` })));

test("a new player is led from the first stage to a pack and the collection", async ({ page }) => {
  test.slow(); // two battles and six pages: on CI, WebKit has no graphics card and needs more than the usual 90 s
  await fastAndRepeatable(page);
  await page.goto("/");
  await expect(tip(page)).toContainText("主線闖關");
  await shot(page, "1-home");
  await page.getByRole("main").getByRole("link", { name: "主線闖關" }).click();
  await expect(tip(page)).toContainText("借你");
  await page.locator('main a[href="/campaign/eden"]').click();
  await expect(tip(page)).toContainText("推薦隊伍");
  await shot(page, "2-lineup");
  await press(page.getByRole("button", { name: "出戰", exact: true }));

  await expect(tip(page)).toContainText("抽滿");
  await shot(page, "3-draw");
  await press(page.getByRole("button", { name: "抽滿", exact: true }));
  await expect(tip(page)).toContainText("手牌");
  await page.getByTitle("查看卡片").filter({ hasText: "+1" }).first().click();
  await page.getByRole("button", { name: /🔴0 🟢0 🔵0/ }).and(page.locator(":enabled")).first().click();
  await expect(tip(page)).toContainText("基本攻擊");
  await shot(page, "4-act");
  await page.getByRole("main").getByRole("button", { name: "亞當", exact: true }).click();
  await page.getByRole("button", { name: /基本攻擊/ }).click();
  await expect(tip(page)).toContainText("結束回合");
  await page.getByRole("button", { name: "結束回合" }).click();
  await expect(tip(page)).toContainText("自動戰鬥", { timeout: 20_000 });
  await shot(page, "5-auto");
  await autoBattle(page);
  await expect(tip(page)).toHaveCount(0);
  const next = page.getByRole("button", { name: /→$/ });
  await expect(next).toBeVisible({ timeout: 60_000 });
  await press(next);
  await autoBattle(page);
  await expect(page.getByRole("heading", { name: "勝利", exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(tip(page)).toContainText("祝福點");
  await tip(page).scrollIntoViewIfNeeded();
  await shot(page, "6-reward");

  await page.goto("/gacha");
  await expect(tip(page)).toContainText("300 祝福點");
  await shot(page, "7-pack");
  await page.goto("/collection");
  await expect(tip(page)).toContainText("40 / 80 / 120");
  await shot(page, "8-collection");
  await tip(page).getByRole("button", { name: "知道了" }).click();
  await expect(tip(page)).toHaveCount(0);
  await page.goto("/battle-v3");
  await expect(tip(page)).toContainText("自己的卡");
  await shot(page, "9-own");
});

test("skipping ends the guide for good, and the menu starts it again", async ({ page }) => {
  await page.goto("/campaign");
  await tip(page).getByRole("button", { name: "跳過教學" }).click();
  await expect(tip(page)).toHaveCount(0);
  await page.reload();
  await expect(page.locator('main a[href="/campaign/eden"]')).toBeVisible();
  await expect(tip(page)).toHaveCount(0);
  await page.goto("/collection");
  const menu = page.getByRole("button", { name: "開啟選單" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "新手教學" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/campaign$/);
  await expect(tip(page)).toBeVisible();
});

test("a returning player is not taught again", async ({ page }) => {
  await withSave(page, { cleared: { eden: 1 }, collection: { adam: 1 }, history: [], points: 700 });
  for (const path of ["/", "/campaign", "/campaign/eden", "/collection", "/gacha", "/battle-v3"]) {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(tip(page)).toHaveCount(0);
  }
});

test("the guide speaks English too", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByRole("region", { name: "First steps" })).toContainText("Start with the campaign");
});

for (const [name, viewport] of Object.entries({ "tablet upright": { width: 810, height: 1080 }, "phone upright": { width: 390, height: 664 }, "small phone upright": { width: 320, height: 568 }, "phone on its side": { width: 750, height: 342 }, "small phone on its side": { width: 667, height: 331 } }))
  test(`the battle tips fit a ${name}`, async ({ page }) => {
    test.skip(["phone", "iphone"].includes(test.info().project.name), "the sizes are set here, once for each engine");
    await page.setViewportSize(viewport);
    await fastAndRepeatable(page);
    await page.goto("/campaign/eden");
    await press(page.getByRole("button", { name: "出戰", exact: true }));
    for (const words of ["抽滿", "手牌", "基本攻擊", "結束回合"]) {
      await expect(tip(page)).toContainText(words);
      await shot(page, `${name.replaceAll(" ", "-")}-${words}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      // Drawing is done for real; the others are only read.
      await press(words === "抽滿" ? page.getByRole("button", { name: "抽滿", exact: true }) : tip(page).getByRole("button", { name: "知道了" }));
    }
  });
