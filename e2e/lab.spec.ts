import { expect, test, type Locator, type Page } from "@playwright/test";
import { autoBattle, fastAndRepeatable, press, watchErrors, withSave } from "./helpers";

// The perspective Lab changes how the battle looks and nothing else. Only in a build with the Lab:
//   E2E_LAB=1 pnpm e2e
test.skip(process.env.E2E_LAB !== "1", "needs a build with the Lab");

const VERSIONS = ["V0", "V1", "V2", "V3"];
const board = (page: Page) => page.getByRole("main");
const card = (page: Page, name: string) => board(page).getByRole("button", { name, exact: true }).first();
const hp = async (c: Locator) => Number(/\d+/.exec(await c.locator(".-right-2.-top-4").first().innerText())?.[0]);
const open = async (page: Page, v: string, scene: string, state: string) => {
  await page.goto(`/lab/battlefield-perspective?v=${v}&scene=${scene}&state=${state}`);
  await expect(page.getByRole("button", { name: "結束回合", exact: true })).toBeVisible();
};
/** Notes where on the page each element.animate() with a movement was, compared with the element that moves. */
const watchLunges = (page: Page) =>
  page.addInitScript(() => {
    const lunges = ((window as unknown as { lunges: string[] }).lunges = []) as string[];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const frames = args[0] as Keyframe[];
      if (Array.isArray(frames) && frames.some((f) => String(f.transform).includes("translateY(22px)"))) lunges.push(this.querySelector("button")?.getAttribute("aria-label") ?? "?");
      return animate.apply(this, args);
    };
  });

for (const v of VERSIONS) {
  test(`${v}: energy, a skill, its target and the damage number`, async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, v, "lions", "open");
    // Draw, look at the card, give it to someone who can use it.
    await card(page, "能量牌庫").click();
    const given = board(page).getByText("本回合已貼 1/2").or(page.getByText("本回合已貼 1/2"));
    const hand = board(page).locator("section").nth(1).getByRole("button").filter({ has: page.locator("img") });
    await hand.first().click();
    const takers = page.locator(".fixed").getByRole("button").filter({ hasText: /\d\/\d/ });
    await takers.filter({ visible: true }).and(page.locator(":enabled")).first().click();
    await expect(given.first()).toBeAttached();

    // A basic attack: of three lions alike, the one tapped is the one hit, and the number floats up from its card.
    const lions = board(page).getByRole("button", { name: "臥著的公獅", exact: true });
    await expect(lions).toHaveCount(3);
    const all = async () => Promise.all([0, 1, 2].map((i) => hp(lions.nth(i))));
    const before = await all();
    await card(page, "但以理").click();
    await press(page.getByRole("button", { name: /基本攻擊/ }));
    const lion = lions.nth(2);
    await expect(lion).toContainText("🎯");
    await lion.click();
    const number = lion.locator("xpath=..").locator("span[aria-hidden]").filter({ hasText: /^[-−–]\d+/ });
    await expect(number).toBeAttached();
    const [n, c] = [await number.boundingBox(), await lion.boundingBox()];
    if (n && c) expect(Math.abs(n.x + n.width / 2 - (c.x + c.width / 2))).toBeLessThan(c.width * 0.25);
    await expect.poll(async () => (await hp(lion)) < before[2]).toBe(true);
    expect((await all()).slice(0, 2)).toEqual(before.slice(0, 2));
    expect(errors).toEqual([]);
  });

  test(`${v}: the enemy's turn, auto battle and the result, with nothing saved`, async ({ page }) => {
    await withSave(page, { cleared: {}, collection: {}, history: [], points: 0 });
    await fastAndRepeatable(page);
    await watchLunges(page);
    await open(page, v, "goliath", "mid");
    const saved = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    const before = await saved();
    await press(page.getByRole("button", { name: "結束回合", exact: true }));
    await expect.poll(() => page.evaluate(() => (window as unknown as { lunges: string[] }).lunges.length)).toBeGreaterThan(0);
    await expect(page.getByRole("button", { name: "結束回合", exact: true })).toBeEnabled();
    await autoBattle(page);
    await expect(page.getByRole("button", { name: "再玩一次" }).first()).toBeVisible({ timeout: 60_000 });
    expect(await saved()).toBe(before);
  });
}

test("the card seen up close is the same in every version", async ({ page }) => {
  const seen: string[] = [];
  for (const v of VERSIONS) {
    await open(page, v, "temptation", "mid");
    await card(page, "彼得").click();
    const close = page.locator(".fixed").getByRole("button", { name: "關閉" }).first();
    await expect(close).toBeVisible();
    const size = () => page.locator(".fixed [class*=shrink-0]").first().evaluate((el) => { const r = el.getBoundingClientRect(); return [r.width, r.height].map(Math.round).join("x"); });
    await expect.poll(async () => { const a = await size(); await page.waitForTimeout(300); return a === (await size()); }).toBe(true);
    seen.push(await size());
  }
  expect(new Set(seen).size, seen.join(" ")).toBe(1);
});

test("less motion: the enemy does not lunge", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fastAndRepeatable(page);
  await watchLunges(page);
  await open(page, "V3", "goliath", "mid");
  await press(page.getByRole("button", { name: "結束回合", exact: true }));
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as unknown as { lunges: string[] }).lunges)).toEqual([]);
});

test("the controls are the Lab's own, and switching off gives today's screen", async ({ page }) => {
  await open(page, "V3", "lions", "mid");
  const boss = card(page, "領頭的公獅");
  const width = async () => Math.round((await boss.boundingBox())!.width);
  const small = await width();
  await page.getByRole("button", { name: "實驗控制項" }).click();
  for (const name of ["透視強度", "地面俯視角度", "遠近卡牌間距", "戰場中央留白", "卡牌陰影強度"]) await expect(page.getByRole("slider", { name })).toBeVisible();
  await page.getByRole("checkbox", { name: "透視效果" }).uncheck();
  await expect.poll(width).toBeGreaterThan(small);
  const off = await width();
  await page.getByRole("button", { name: "V0", exact: true }).click();
  expect(await width()).toBe(off);
});

test("a phone on its side: only the far cards change, nothing around them moves", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const places: Record<string, string[]> = {};
  for (const v of VERSIONS) {
    await open(page, v, "lions", "mid");
    places[v] = await page.evaluate(() => {
      const [enemy, table, ours] = document.querySelectorAll("main > section");
      const round = enemy.querySelector(":scope > .absolute")!;
      return [enemy, round, table, ...table.querySelectorAll("button"), ours, ...ours.querySelectorAll("button"), ...document.querySelectorAll("main ~ aside button, main aside button")].map((el) => {
        const r = el.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height].map(Math.round).join(" ");
      });
    });
  }
  for (const v of VERSIONS) expect(places[v], v).toEqual(places.V0);
});
