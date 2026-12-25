import { expect, test, type Page } from "@playwright/test";
import { CAMPAIGN } from "../game/v3/campaign";
import { fastAndRepeatable, press, watchErrors, withSave } from "./helpers";

// The battlefield is a table seen by one camera (components/battle-v3/battlefield.css): these tests keep it one.
// Playwright's WebKit does not paint perspective in its pictures, but it does say where everything is.

/** Goes to battle with Goliath with so many characters; the recommended party is three of the six. */
async function battle(page: Page, size: number) {
  const patient = 45_000; // WebKit on CI paints this page of cards without a graphics card
  await withSave(page, { cleared: Object.fromEntries(CAMPAIGN.map((s) => [s.id, 1])), collection: {}, history: [], points: 0 });
  await fastAndRepeatable(page);
  await page.goto("/campaign/goliath");
  for (let n = 3; n < size; n++) await press(page.getByRole("button", { name: "留守", exact: true }).first(), patient);
  for (let n = 3; n > size; n--) await press(page.getByRole("button", { name: "✓ 出戰", exact: true }).last(), patient);
  await press(page.getByRole("button", { name: /^(出戰|單挑出戰)$/ }), patient);
  await expect(page.getByRole("button", { name: "結束回合" })).toBeVisible();
}

/** Everything that lies on the table, by its four corners on the screen (from the middle of the battlefield). */
const look = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector("main")!;
    const m = main.getBoundingClientRect();
    const corners = (el: HTMLElement) => {
      const at = (left: string, top: string) => {
        const dot = document.createElement("i");
        dot.style.cssText = `position:absolute;width:0;height:0;left:${left};top:${top}`;
        el.append(dot);
        const { x, y } = dot.getBoundingClientRect();
        dot.remove();
        return { x: x - m.x - m.width / 2, y: y - m.y - m.height / 2 };
      };
      return { tl: at("0", "0"), tr: at("100%", "0"), bl: at("0", "100%"), br: at("100%", "100%") };
    };
    const all = (selector: string) => [...main.querySelectorAll<HTMLElement>(selector)].map(corners);
    return {
      rows: ["enemy-back", "enemy-front", "front", "back"].map((row) => all(`.bq-row-${row} .bq-lying:not(.bq-row-mat)`)),
      // The strips of table under the rows, and the deck.
      table: all(".bq-row-mat, .bq-pile"),
    };
  });

const LEAN = (15 * Math.PI) / 180;

/** One camera, V2.1's sizes, and no card over another. `cut`: how much smaller the enemy's back row is. */
async function expectOneTable(page: Page, cut: number) {
  const { rows, table } = await look(page);
  const width = (c: (typeof rows)[0][0]) => c.br.x - c.bl.x;
  const [enemyBack, enemyFront, front, back] = rows;
  expect(front).toHaveLength(3);
  expect(back).toHaveLength(3);
  const near = width(front[0]);
  const camera = near * 10;
  for (const c of [...front, ...back]) expect(width(c) / near).toBeCloseTo(1, 2);
  for (const c of enemyBack) expect(width(c) / near).toBeCloseTo(1 - cut, 2);
  for (const c of enemyFront) expect(width(c) / near).toBeCloseTo(1 - cut * 0.75, 2);
  const up = -camera / Math.tan(LEAN);
  expect(table).toHaveLength(rows.filter((row) => row.length).length + 1);
  for (const c of [...rows.flat(), ...table])
    for (const [a, b] of [[c.bl, c.tl], [c.br, c.tr]]) expect(Math.abs(a.x + ((b.x - a.x) * (up - a.y)) / (b.y - a.y)), "every side runs to the same point, straight ahead").toBeLessThan(camera * 0.02);
  for (const row of rows)
    for (const [i, c] of row.entries()) {
      const far = (c.tr.x - c.tl.x) / width(c);
      expect(far, "the far edge is a little shorter").toBeLessThan(0.99);
      expect(far, "and only a little").toBeGreaterThan(0.94);
      if (row[i + 1]) for (const [a, b] of [[c.tr, row[i + 1].tl], [c.br, row[i + 1].bl]]) expect(b.x, "neighbours do not touch").toBeGreaterThan(a.x);
    }
  // The middle of each card belongs to that card, and nothing makes the page wider.
  const covered = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main button > .bq-print")].filter((print) => {
      print.scrollIntoView({ block: "center", behavior: "instant" });
      const r = print.getBoundingClientRect();
      return !print.parentElement!.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }).length,
  );
  expect(covered).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

for (const [name, width, height, cut] of [
  ["desktop", 1440, 900, 0.12],
  ["tablet upright", 810, 1080, 0.12],
  ["phone upright", 390, 664, 0.06],
  ["phone on its side", 844, 390, 0.12],
] as const) {
  test.describe(name, () => {
    test.use({ viewport: { width, height } });
    test("the cards and the ground are one table", async ({ page }) => {
      await battle(page, 6);
      await expectOneTable(page, cut);
      // Safari's address bar comes and goes, and a window changes size: the camera follows without anything being played.
      await page.setViewportSize({ width, height: height + 60 });
      await expectOneTable(page, cut);
    });
  });
}

for (const size of [1, 2, 3, 4, 5]) {
  test(`a party of ${size} stands right`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await battle(page, size);
    await expect(page.getByRole("main").locator(".bq-row-front .bq-print, .bq-row-back .bq-print")).toHaveCount(size);
    await expectOneTable(page, 0.12);
  });
}

test("the enemy that is tapped is the one that is hit, with the number over its card", async ({ page }) => {
  const errors = watchErrors(page);
  await battle(page, 6);
  const board = page.getByRole("main");
  await board.getByRole("button", { name: "大衛", exact: true }).click();
  await press(page.getByRole("button", { name: /基本攻擊/ }));
  const targets = board.locator(".bq-row-enemy-front button");
  const count = await targets.count();
  expect(count).toBeGreaterThan(1); // the shield-bearers look alike
  const hp = async () => Promise.all(Array.from({ length: count }, async (_, i) => Number(/\d+/.exec(await targets.nth(i).locator(".bq-badge").first().innerText())![0])));
  const before = await hp();
  const target = targets.last();
  await expect(target).toContainText("🎯");
  // The number is up for less than a frame of a slow machine, so the page notes where it was the moment it is added.
  await target.evaluate((el) => {
    const card = el.parentElement!;
    (window as unknown as { offset: Promise<number> }).offset = new Promise((resolve) =>
      new MutationObserver((_, seen) => {
        const n = [...card.querySelectorAll(":scope > span[aria-hidden]")].find((x) => /^[-−–]\d+/.test(x.textContent!));
        if (!n) return;
        seen.disconnect();
        const [a, b] = [n.getBoundingClientRect(), el.getBoundingClientRect()];
        resolve(Math.abs(a.x + a.width / 2 - (b.x + b.width / 2)) / b.width);
      }).observe(card, { childList: true, subtree: true, characterData: true }),
    );
  });
  await target.click();
  expect(await page.evaluate(() => (window as unknown as { offset: Promise<number> }).offset)).toBeLessThan(0.25);
  await expect.poll(async () => (await hp()).at(-1)).toBeLessThan(before.at(-1)!);
  expect((await hp()).slice(0, -1)).toEqual(before.slice(0, -1));
  expect(errors).toEqual([]);
});

test("a card seen up close is upright and the same size, from the near and the far side", async ({ page }) => {
  await battle(page, 3);
  const sizes: string[] = [];
  for (const who of ["大衛", "迦特人歌利亞"]) {
    await page.getByRole("main").getByRole("button", { name: who, exact: true }).click();
    const close = page.locator(".fixed").getByRole("button", { name: "關閉" }).last(); // on a low screen the other one is under the header
    await expect(close).toBeVisible();
    const card = page.locator(".fixed [class*=shrink-0]").first();
    const size = () => card.evaluate((el) => { const r = el.getBoundingClientRect(); return [r.width, r.height].map(Math.round).join("x"); });
    await expect.poll(async () => { const a = await size(); await page.waitForTimeout(300); return a === (await size()); }).toBe(true);
    sizes.push(await size());
    expect(await page.locator(".fixed .bq-lying, .fixed .bq-print").count()).toBe(0);
    await press(close);
    await expect(close).toBeHidden();
  }
  const [w, h] = sizes[0].split("x").map(Number);
  expect(w / h).toBeCloseTo(63 / 88, 1);
  expect(sizes[1]).toBe(sizes[0]);
});

test("the deck is a pile of the cards left in it, and gets thinner as they are drawn", async ({ page }) => {
  await battle(page, 3);
  const deck = page.getByRole("button", { name: "能量牌庫", exact: true });
  const pile = deck.locator(".bq-pile-card");
  const left = async () => Number(await deck.innerText());
  const height = () => pile.evaluateAll((cards) => cards[0].getBoundingClientRect().bottom - cards.at(-1)!.getBoundingClientRect().bottom);
  const [cards, before] = [await left(), await height()];
  await expect(pile).toHaveCount(cards);
  expect(before).toBeGreaterThan(8);
  await press(page.getByRole("button", { name: "抽滿", exact: true }));
  await expect.poll(left).toBe(cards - 5);
  await expect(pile).toHaveCount(cards - 5);
  expect(await height()).toBeLessThan(before);
});
