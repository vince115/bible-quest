import { expect, test, type Page } from "@playwright/test";
import { CARD_RARITY } from "../components/cards/rarity";
import { COLLECTIBLE } from "../game/v3/gacha";
import { autoBattle, fastAndRepeatable, press, readSave, withSave } from "./helpers";

const PLAIN = COLLECTIBLE.filter((id) => CARD_RARITY[id] !== "GR");
const own = (n: number) => Object.fromEntries(PLAIN.slice(0, n).map((id) => [id, 1]));
const base = { cleared: { eden: 1 }, history: [], points: 40 };

const row = (page: Page, kinds: number) => page.getByRole("region", { name: "收藏獎勵" }).getByRole("listitem").filter({ hasText: new RegExp(`^${kinds} 種`) });
const claimButton = (page: Page, kinds: number) => row(page, kinds).getByRole("button", { name: "領取", exact: true });
const milestones = async (page: Page) => ((await readSave(page)) as unknown as { milestones?: number[] }).milestones ?? [];

test("the panel says how far each reward is, not counting GR cards", async ({ page }) => {
  await withSave(page, { ...base, collection: { ...own(39), adam: 5, holySpirit: 1 } });
  await page.goto("/collection");
  await expect(page.getByText("已收集 39 種（不含 GR）")).toBeVisible();
  for (const [kinds, left] of [[40, 1], [80, 41], [120, 81]]) await expect(row(page, kinds)).toContainText(`還差 ${left} 種`);
  await expect(page.getByRole("button", { name: "領取", exact: true })).toHaveCount(0);
});

test("an old save past the milestones takes each GR card once, and a double click gives no second one", async ({ page }) => {
  const collection = own(125);
  await withSave(page, { ...base, collection }); // no record of milestones, as saves were before
  await page.goto("/collection");
  for (const kinds of [40, 80, 120]) {
    await claimButton(page, kinds).dblclick();
    await expect(row(page, kinds)).toContainText("已領取");
    await page.keyboard.press("Escape"); // the arrival, if the second click has not closed it already
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  const save = await readSave(page);
  expect(save).toEqual({ ...base, collection: { ...collection, holySpirit: 1, jesus: 1, father: 1 }, milestones: [40, 80, 120] });
  await page.reload();
  await expect(page.getByText("已領取")).toHaveCount(3);
  await expect(page.getByText("已收集 128 / 220 種")).toBeVisible();
  expect(await readSave(page)).toEqual(save);
});

test("the GR card arrives on screen and cannot be thrown away", async ({ page }) => {
  await withSave(page, { ...base, collection: own(40) });
  await page.goto("/collection");
  await press(claimButton(page, 40));
  const arrival = page.getByRole("dialog");
  await expect(arrival).toContainText("聖靈");
  await arrival.click();
  await expect(arrival).toHaveCount(0);

  await press(page.getByRole("tab", { name: /^GR/ }));
  await press(page.getByRole("button", { name: "放大檢視" }));
  await expect(page.getByText("GR 卡不能丟棄")).toBeVisible();
  await expect(page.getByRole("button", { name: "丟棄", exact: true })).toHaveCount(0);
});

test("two tabs cannot both take the same reward", async ({ page, context }) => {
  await withSave(page, { ...base, collection: own(40) });
  // This tab does not hear of the other one, as when a browser has put it to sleep.
  await page.addInitScript(() => window.addEventListener("storage", (e) => e.stopImmediatePropagation(), { capture: true }));
  await page.goto("/collection");
  await expect(claimButton(page, 40)).toBeVisible();
  const other = await context.newPage();
  await other.goto("/collection");
  await press(claimButton(other, 40));
  await expect.poll(() => milestones(other)).toEqual([40]);

  await press(claimButton(page, 40)); // still offered here, but the save says otherwise
  await expect(row(page, 40)).toContainText("已領取");
  expect((await readSave(page))!.collection.holySpirit).toBe(1);
  expect(await milestones(page)).toEqual([40]);
});

test("the own-cards challenge takes one GR card: another one is swapped in", async ({ page }) => {
  await fastAndRepeatable(page);
  await withSave(page, { ...base, collection: { david: 1, holySpirit: 2, jesus: 1, father: 1 } });
  await page.addInitScript(() => {
    if (!localStorage.getItem("bible-quest-lineups")) localStorage.setItem("bible-quest-lineups", JSON.stringify({ state: { saved: { own: { lineup: ["david", "jesus", "father"], slots: [] } } }, version: 0 }));
  });
  await page.goto("/battle-v3");
  await expect(page.getByText("GR 卡每隊最多 1 張")).toBeVisible();
  const places = () => page.locator("button[aria-label][aria-pressed]").evaluateAll((all) => all.map((p) => p.getAttribute("aria-label")!).filter((n) => n !== "空位").sort());
  await expect.poll(places).toEqual(["大衛", "耶穌"].sort()); // a remembered party from elsewhere is cut down too
  const cards = page.locator("div.grid.grid-cols-3 > div");
  for (const name of ["聖靈", "耶和華"]) {
    await press(cards.filter({ has: page.getByRole("img", { name, exact: true }) }).getByRole("button", { name: "留守", exact: true }));
    await expect.poll(places).toEqual(["大衛", name].sort());
  }
  await expect(page.getByRole("button", { name: "多帶一張" })).toHaveCount(0);
  await press(page.getByRole("button", { name: "出戰", exact: true }));
  await autoBattle(page);
  await expect(page.getByRole("heading", { name: /^(勝利|戰敗)$/ })).toBeVisible({ timeout: 60_000 });
});
