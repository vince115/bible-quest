import { expect, test, type Locator, type Page } from "@playwright/test";
import { fastAndRepeatable, withSave } from "./helpers";

test.describe.configure({ mode: "parallel" });

// The screens people play on, with the browser's own bars already taken off.
const SCREENS = {
  desktop: { width: 1440, height: 900 },
  laptop: { width: 1280, height: 720 },
  "tablet upright": { width: 810, height: 1080 },
  "tablet on its side": { width: 1080, height: 810 },
  "phone upright": { width: 390, height: 664 },
  "phone on its side": { width: 750, height: 342 },
  "small phone upright": { width: 320, height: 568 },
  "small phone on its side": { width: 667, height: 331 },
};
const isPhone = (name: string) => name.includes("phone");

/** The element can be brought on screen, is whole within its width, and nothing lies over its middle. */
async function reachable(page: Page, target: Locator, what: string) {
  await target.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const result = await target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return { inside: r.left >= -1 && r.right <= innerWidth + 1, clear: !!hit && (el.contains(hit) || hit.contains(el)), over: hit?.outerHTML.slice(0, 120), width: r.width, height: r.height };
  });
  expect(result, what).toMatchObject({ inside: true, clear: true });
  return result;
}

async function startBattle(page: Page, everyone: boolean) {
  await withSave(page, { cleared: { eden: 1, ark: 1, redSea: 1, jericho: 1 }, collection: {}, history: [], points: 0 });
  await page.goto("/campaign/goliath");
  if (everyone) for (let left = 3; left > 0; left--) await page.getByRole("button", { name: "留守", exact: true }).first().click();
  await page.getByRole("button", { name: "出戰", exact: true }).click();
}

for (const [name, viewport] of Object.entries(SCREENS)) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: !name.includes("top") });

    test("everything on the board can be seen and reached", async ({ page }) => {
      await startBattle(page, true);
      const board = page.getByRole("main");
      const drawAll = page.getByRole("button", { name: "抽滿", exact: true });
      await reachable(page, drawAll, "draw all");
      await drawAll.click();
      await expect(drawAll).toHaveCount(0);

      const hand = page.getByTitle("查看卡片");
      await expect(hand).toHaveCount(5);
      await expect(async () => {
        const size = await reachable(page, page.getByRole("button", { name: "能量牌庫" }), "deck");
        expect(size.width).toBeGreaterThan(40);
      }).toPass();
      for (const who of ["大衛", "約拿單", "撒母耳", "掃羅", "亞比該", "米甲", "歌利亞", "拿盾牌的"]) {
        const card = board.getByRole("button", { name: new RegExp(who) }).first();
        const size = await reachable(page, card, who);
        expect(size.width, `${who} is large enough to make out and tap`).toBeGreaterThanOrEqual(44);
      }
      for (const button of [/自動戰鬥/, /自動戰鬥速度|1x/, /結束回合/, /戰鬥紀錄/, /離開戰鬥/]) await reachable(page, page.getByRole("button", { name: button }).first(), String(button));
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

      // On a phone the enemy's next action and the end-turn button stay on screen while the board scrolls.
      if (!isPhone(name)) return;
      const plans = page.getByRole("status", { name: "下一個行動" }).filter({ visible: true });
      for (const y of [0, 10_000]) {
        await page.evaluate((to) => scrollTo(0, to), y);
        for (const el of [plans, page.getByRole("button", { name: "結束回合" })]) await expect(el).toBeInViewport({ ratio: 0.99 });
      }
    });

    test("a turn can be played by hand", async ({ page }) => {
      await fastAndRepeatable(page); // the same hand every time
      await startBattle(page, false);
      await page.getByRole("button", { name: "能量牌庫" }).click();
      await page.getByRole("button", { name: "抽滿", exact: true }).click();
      await page.getByTitle("查看卡片").filter({ hasText: "+1" }).first().click(); // a +1 card has no condition
      const give = page.getByRole("button", { name: /🔴0 🟢0 🔵0/ }).and(page.locator(":enabled")).first();
      await reachable(page, give, "who gets the card");
      await give.click();
      await page.getByRole("main").getByRole("button", { name: "大衛", exact: true }).click();
      const strike = page.getByRole("button", { name: /基本攻擊/ });
      await reachable(page, strike, "basic attack");
      if (isPhone(name)) await expect(strike).toBeInViewport();
      await strike.click();
      // Only the shield-bearer can be struck, so the blow needs no target.
      await page.getByRole("button", { name: "結束回合" }).click();
      await expect(page.getByRole("button", { name: "抽滿", exact: true }).or(page.getByRole("heading", { name: "戰敗" }))).toBeVisible({ timeout: 20_000 });
    });
  });
}

test("the enemy's plan and the cards are not under the bars of a phone with a notch", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      // Chromium has no notch: stand in for env(safe-area-inset-*).
      for (const side of ["l", "r"]) document.documentElement.style.setProperty(`--safe-${side}`, "47px");
      document.documentElement.style.setProperty("--safe-b", "21px");
    }),
  );
  await startBattle(page, true);
  for (const el of await page.getByRole("button").all()) {
    const box = await el.boundingBox();
    if (box) expect(box.x >= 46 && box.x + box.width <= 844 - 46, (await el.getAttribute("aria-label")) ?? (await el.textContent()) ?? "").toBe(true);
  }
});
