import { expect, test, type Page } from "@playwright/test";
import { CARD_RARITY } from "../components/cards/rarity";
import { COLLECTIBLE } from "../game/v3/gacha";
import { autoBattle, fastAndRepeatable, press, readSave, withSave } from "./helpers";

/**
 * Notes everything that moves by itself: CSS animations and transitions and element.animate() that change a place, size
 * or turn, and elements whose transform is rewritten frame after frame (framer-motion). Calls of element.animate() are
 * noted as they are made: WebKit on CI may paint one frame in several seconds, and would miss a short one.
 */
async function watchMovement(page: Page) {
  await page.addInitScript(() => {
    const moved = ((window as unknown as { moved: Set<string> }).moved = new Set<string>());
    const seen = new Map<Element, { last: string; changes: number }>();
    const name = (el: Element | null | undefined) => `${el?.tagName}.${String(el?.getAttribute("class")).slice(0, 60)}`;
    const MOVING = ["transform", "translate", "scale", "rotate", "width", "height", "left", "top", "bottom", "right"];
    const travels = (frames: ComputedKeyframe[]) => frames.some((k) => MOVING.some((p) => p in k && k[p] !== "none" && k[p] !== "auto"));
    const shown = ((window as unknown as { shown: string[] }).shown = []) as string[];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      const effect = animation.effect as KeyframeEffect;
      const frames = effect.getKeyframes();
      if (Number(effect.getComputedTiming().activeDuration) >= 50 && travels(frames)) moved.add(`animate ${name(this)}`);
      if (frames.some((k) => Number(k.opacity) === 1)) shown.push(this.textContent ?? "");
      return animation;
    };
    const look = () => {
      for (const a of document.getAnimations()) {
        const effect = a.effect as KeyframeEffect | null;
        if (!effect || Number(effect.getComputedTiming().activeDuration) < 50) continue;
        if (travels(effect.getKeyframes())) moved.add(`${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? "animate"} ${name(effect.target)}`);
      }
      for (const el of document.querySelectorAll<HTMLElement>("[style]")) {
        const now = el.style.transform;
        const was = seen.get(el);
        if (!was) seen.set(el, { last: now, changes: 0 });
        else if (was.last !== now) {
          was.last = now;
          if (++was.changes === 5) moved.add(`frames ${name(el)}`);
        }
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
}
const moved = (page: Page) => page.evaluate(() => [...(window as unknown as { moved: Set<string> }).moved]);

/** One basic attack by Adam, then the enemy's turn. */
async function strike(page: Page) {
  await page.goto("/campaign/eden");
  await press(page.getByRole("button", { name: "出戰", exact: true }));
  await page.getByRole("main").getByRole("button", { name: "亞當", exact: true }).click();
  await page.getByRole("button", { name: /基本攻擊/ }).click();
}

/** Opens a pack card by card, looks at one, and puts all five away. */
async function openPack(page: Page) {
  await page.goto("/gacha");
  await page.getByRole("button", { name: "選這一包" }).click();
  await page.getByRole("button", { name: "撕開", exact: true }).click();
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByText(`${i} / 5`, { exact: true })).toBeVisible();
    await press(page.getByRole("button", { name: "點卡片，從卡包抽出來" }));
  }
  const cards = page.getByRole("region", { name: "抽到的卡" }).getByRole("button", { name: "放大檢視" });
  await expect(page.getByRole("button", { name: "收進卡池" })).toBeVisible();
  await expect(cards).toHaveCount(5);
  await press(page.getByRole("button", { name: "收進卡池" }));
  await expect(page.getByRole("button", { name: "再開一包" })).toBeVisible();
}

const forty = Object.fromEntries(COLLECTIBLE.filter((id) => CARD_RARITY[id] !== "GR").slice(0, 40).map((id) => [id, 1]));
const rich = { cleared: { eden: 1 }, collection: forty, history: [], points: 900 };

test.describe("with less motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("a hit does not shake the card, but the number and the lost HP show", async ({ page }) => {
    // A number stays for one second, less than one frame of WebKit on CI: leave it there longer.
    await page.addInitScript(() => {
      const real = window.setTimeout.bind(window);
      window.setTimeout = ((fn: TimerHandler, ms = 0, ...args: unknown[]) => real(fn, ms === 1000 ? 30_000 : ms, ...args)) as typeof window.setTimeout;
    });
    await watchMovement(page);
    await strike(page);
    await expect(page.getByText(/^−\d+$/).first()).toBeAttached();
    // It fades in to full strength.
    await expect.poll(() => page.evaluate(() => (window as unknown as { shown: string[] }).shown.some((text) => /^−\d+$/.test(text)))).toBe(true);
    await page.getByRole("button", { name: "結束回合" }).click();
    await expect(page.getByRole("button", { name: "抽滿", exact: true })).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(500);
    expect(await moved(page)).toEqual([]);
  });

  test("a pack opens step by step and its cards are kept, with nothing flying", async ({ page }) => {
    await withSave(page, rich);
    await watchMovement(page);
    await openPack(page);
    expect(await moved(page)).toEqual([]);
    const save = (await readSave(page))!;
    expect(Object.values(save.collection).reduce((a, b) => a + b, 0)).toBe(45);
  });

  test("a GR card is there at once with its name, and turning a card over does not spin it", async ({ page }) => {
    await withSave(page, rich);
    await watchMovement(page);
    await page.goto("/collection");
    await press(page.getByRole("button", { name: "領取", exact: true }));
    const arrival = page.getByRole("dialog");
    await expect(arrival).toBeVisible();
    // How long the arrival is set to take, whatever the speed of this machine (it is 4 s with motion).
    const ends = await arrival.evaluate((el) => el.getAnimations({ subtree: true }).map((a) => Number(a.effect!.getComputedTiming().endTime)));
    expect(Math.max(0, ...ends)).toBeLessThanOrEqual(1000);
    const name = arrival.getByText("聖靈", { exact: true }).last();
    await expect.poll(() => name.evaluate((el) => Number(getComputedStyle(el.parentElement!).opacity))).toBe(1);
    await page.keyboard.press("Escape");
    expect((await readSave(page))!.collection.holySpirit).toBe(1);
    await press(page.getByRole("button", { name: "放大檢視" }).first());
    await page.locator(`[style*="--real"]`).click();
    await expect(page.locator(`[style*="rotateY(180deg)"]`).first()).toBeVisible();
    await page.waitForTimeout(300);
    expect(await moved(page)).toEqual([]);
  });
});

test("the watcher does see a hit move when less motion is not asked for", async ({ page }) => {
  await watchMovement(page);
  await strike(page);
  await expect.poll(async () => (await moved(page)).some((m) => m.startsWith("animate"))).toBe(true);
});

test("the watcher does see a pack move when less motion is not asked for", async ({ page }) => {
  await withSave(page, rich);
  await watchMovement(page);
  await openPack(page);
  expect((await moved(page)).some((m) => m.startsWith("frames") || m.startsWith("animate"))).toBe(true);
});

test("the same battle ends the same, with and without motion", async ({ browser }) => {
  const saves = [];
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    const context = await browser.newContext({ reducedMotion, locale: "zh-TW" });
    const page = await context.newPage();
    await fastAndRepeatable(page);
    await withSave(page, { cleared: { eden: 1 }, collection: {}, history: [], points: 0 });
    await page.goto("/campaign/ark");
    await press(page.getByRole("button", { name: "出戰", exact: true }));
    await autoBattle(page);
    await expect(page.getByRole("heading", { name: "勝利", exact: true })).toBeVisible({ timeout: 60_000 });
    const { history, ...save } = (await readSave(page))!;
    saves.push({ ...save, drops: history.map((d) => d.card) });
    await context.close();
  }
  expect(saves[1]).toEqual(saves[0]);
});
