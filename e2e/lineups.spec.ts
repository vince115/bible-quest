import { expect, test, type Page } from "@playwright/test";
import { CAMPAIGN } from "../game/v3/campaign";
import { translate } from "../game/i18n";
import { autoBattle, fastAndRepeatable, fight, press, readSave, withSave } from "./helpers";

const LINEUPS_KEY = "bible-quest-lineups";
const ALL_CLEARED = Object.fromEntries(CAMPAIGN.map((s) => [s.id, 1]));
const EVERYTHING_OPEN = { cleared: ALL_CLEARED, collection: {}, history: [], points: 0 };
const nameOf = (id: string) => translate("zh", `char.${id}.name`);
const namesOf = (ids: string[]) => ids.map(nameOf).sort();

/** Who stands in the formation, which is who goes to battle. */
const party = (page: Page) =>
  page.locator("button[aria-label][aria-pressed]").evaluateAll((places) => places.map((p) => p.getAttribute("aria-label")!).filter((name) => name !== "空位").sort());
const expectParty = (page: Page, ids: string[]) => expect.poll(() => party(page)).toEqual(namesOf(ids));

/** The switch under a card of the pool. */
const cardSwitch = (page: Page, id: string) =>
  page
    .locator("div.grid.grid-cols-3 > div")
    .nth(CAMPAIGN.find((s) => s.pool.includes(id as never) && page.url().endsWith(`/${s.id}`))!.pool.indexOf(id as never))
    .getByRole("button", { name: /^(留守|✓ 出戰)$/ });

const toBattle = (page: Page) => press(page.getByRole("button", { name: /^(出戰|單挑出戰)$/ }));
const inBattle = (page: Page) => expect(page.getByRole("button", { name: /結束回合/ })).toBeVisible();

test("every stage first offers its own recommended party, whatever was played before", async ({ page }) => {
  test.slow(); // nine stages, one after another
  await withSave(page, EVERYTHING_OPEN);
  for (const stage of CAMPAIGN) {
    await page.goto(`/campaign/${stage.id}`);
    await expectParty(page, stage.recommended);
    await expect(page.getByRole("button", { name: "使用推薦隊伍" })).toBeDisabled(); // it already is
    await toBattle(page);
    await inBattle(page);
  }
});

test("Noah is in the party when the ark is reached straight from Eden", async ({ page }) => {
  await fastAndRepeatable(page);
  await page.goto("/campaign/eden");
  await fight(page, "第一輪結束");
  await press(page.getByRole("button", { name: /進入第二輪/ }));
  await autoBattle(page);
  await expect(page.getByRole("heading", { name: "勝利", exact: true })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("link", { name: /下一關/ }).click(); // no page load in between
  await expect(page).toHaveURL(/\/campaign\/ark$/);
  await expectParty(page, ["noah", "enoch", "seth"]);
});

test("each stage remembers its own party, also after a reload", async ({ page }) => {
  await withSave(page, EVERYTHING_OPEN);
  await page.goto("/campaign/eden");
  await press(cardSwitch(page, "seth"));
  await press(cardSwitch(page, "cain"));
  await expectParty(page, ["adam", "eve", "cain"]);
  await toBattle(page);
  await inBattle(page);

  await page.goto("/campaign/ark");
  await expectParty(page, ["noah", "enoch", "seth"]);
  await press(cardSwitch(page, "enoch"));
  await toBattle(page);
  await inBattle(page);

  await page.goto("/campaign/eden");
  await expectParty(page, ["adam", "eve", "cain"]);
  await page.reload();
  await expectParty(page, ["adam", "eve", "cain"]);
  await page.goto("/campaign/ark");
  await expectParty(page, ["noah", "seth"]);

  // One button brings the recommended party back; it counts once it goes to battle.
  await press(page.getByRole("button", { name: "使用推薦隊伍" }));
  await expectParty(page, ["noah", "enoch", "seth"]);
  await page.reload();
  await expectParty(page, ["noah", "seth"]);
  await press(page.getByRole("button", { name: "使用推薦隊伍" }));
  await toBattle(page);
  await inBattle(page);
  await page.reload();
  await expectParty(page, ["noah", "enoch", "seth"]);
});

test("any party of the pool may still go, down to David alone", async ({ page }) => {
  await withSave(page, EVERYTHING_OPEN);
  await page.goto("/campaign/goliath");
  for (const id of ["jonathan", "samuel"]) await press(cardSwitch(page, id));
  await expectParty(page, ["david"]);
  await press(page.getByRole("button", { name: "單挑出戰" }));
  await inBattle(page);
  await page.reload();
  await expectParty(page, ["david"]);
});

test("a stage says which cards it lends and which the player owns, and lending gives nothing", async ({ page }) => {
  await withSave(page, { cleared: { eden: 1 }, collection: { noah: 2 }, history: [], points: 0 });
  await page.goto("/campaign/ark");
  await expect(page.getByText("不會加入你的卡池")).toBeVisible();
  await expect(page.getByText("已收藏 ×2")).toHaveCount(1);
  await expect(page.getByText("本關借用", { exact: true })).toHaveCount(5);
  await toBattle(page);
  await inBattle(page);
  expect((await readSave(page))!.collection).toEqual({ noah: 2 });
});

test("the own-cards challenge and the campaign do not mix their parties", async ({ page }) => {
  await withSave(page, { ...EVERYTHING_OPEN, collection: { adam: 2, cain: 1, david: 1 } });
  await page.goto("/battle-v3");
  await expectParty(page, ["david"]);
  await press(page.getByRole("button", { name: "留守", exact: true }).first());
  const own = await party(page);
  expect(own).toHaveLength(2);
  await toBattle(page);
  await inBattle(page);
  await page.goto("/campaign/eden");
  await expectParty(page, ["adam", "eve", "seth"]);
  await toBattle(page);
  await inBattle(page);
  await page.goto("/battle-v3");
  await expect.poll(() => party(page)).toEqual(own);
});

test("a save from before the line-ups is played on unchanged, and a damaged memory is ignored", async ({ page }) => {
  const old = { cleared: { eden: 3, ark: 1 }, collection: { adam: 2, noah: 6 }, history: [{ card: "adam", stage: "eden", at: 1 }], points: 420 };
  await withSave(page, old);
  await page.goto("/campaign/ark");
  await expectParty(page, ["noah", "enoch", "seth"]);
  expect(await readSave(page)).toEqual(old);
  for (const bad of ["{not json", "null", '{"state":null,"version":0}', '{"state":{"saved":[]},"version":0}', '{"state":{"saved":{"ark":{"lineup":["nobody",7,null,"david"],"slots":"x"}}},"version":0}', '{"state":{"saved":{"ark":5}},"version":0}']) {
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [LINEUPS_KEY, bad]);
    await page.reload();
    await expectParty(page, ["noah", "enoch", "seth"]);
  }
  await toBattle(page);
  await inBattle(page);
  expect(await readSave(page)).toEqual(old);
});
