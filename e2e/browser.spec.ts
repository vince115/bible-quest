import { expect, test, type Page } from "@playwright/test";
import { autoBattle, withSave } from "./helpers";

// What differs between browsers: when sound may start, taps, and the file formats of pictures and music.

/** Sound as a strict browser allows it: only once the player has really done something on the page. Records every try. */
async function strictSound(page: Page, muted: boolean) {
  await page.addInitScript((off) => {
    if (!sessionStorage.getItem("e2e-sound")) localStorage.setItem("bible-quest-audio", JSON.stringify({ state: { muted: off, volume: 0.45 }, version: 0 }));
    sessionStorage.setItem("e2e-sound", "1");
    let acted = false;
    // The events that count as the player acting (HTML standard, "activation triggering input event").
    for (const type of ["keydown", "mousedown", "pointerdown", "pointerup", "touchend", "click"])
      window.addEventListener(type, (e) => {
        if (!e.isTrusted) return;
        const touch = e instanceof PointerEvent && e.pointerType !== "mouse";
        if (type === "pointerdown" ? !touch : type === "pointerup" ? touch : true) acted = true;
      }, { capture: true });
    const log: string[] = ((window as unknown as { tries: string[] }).tries = []);
    const playing = new WeakSet<HTMLMediaElement>();
    Object.defineProperty(HTMLMediaElement.prototype, "paused", { get() { return !playing.has(this); } });
    HTMLMediaElement.prototype.pause = function () { playing.delete(this); log.push("pause"); };
    HTMLMediaElement.prototype.play = function () {
      if (!acted) { log.push("refused"); return Promise.reject(new DOMException("no user gesture", "NotAllowedError")); }
      playing.add(this); log.push("playing"); return Promise.resolve();
    };
  }, muted);
}
const lastTry = (page: Page) => page.evaluate(() => (window as unknown as { tries: string[] }).tries.at(-1));

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("music a browser refused starts with the first tap", async ({ page }) => {
    await strictSound(page, false);
    await page.goto("/campaign/eden");
    await page.getByRole("button", { name: "出戰", exact: true }).dispatchEvent("click"); // not a real act of the player
    await expect.poll(() => lastTry(page)).toBe("refused");
    await page.getByRole("button", { name: "能量牌庫" }).tap();
    await expect.poll(() => lastTry(page)).toBe("playing");
  });

  test("a battle can be played with taps", async ({ page }) => {
    await page.goto("/campaign/eden");
    await page.getByRole("button", { name: "出戰", exact: true }).tap();
    await page.getByRole("button", { name: "抽滿", exact: true }).tap();
    await expect(page.getByTitle("查看卡片")).toHaveCount(5);
    await page.getByRole("main").getByRole("button", { name: "亞當", exact: true }).tap();
    await page.getByRole("button", { name: /基本攻擊/ }).tap();
    await page.getByRole("button", { name: "結束回合" }).tap();
    await expect(page.getByRole("button", { name: "抽滿", exact: true })).toBeVisible({ timeout: 20_000 });
  });
});

test("music is not downloaded while the sound is off, and follows the switch", async ({ page }) => {
  const music: string[] = [];
  page.on("request", (r) => r.url().includes("/audio/") && music.push(r.url()));
  await strictSound(page, true);
  await page.goto("/campaign/eden");
  await page.getByRole("button", { name: "出戰", exact: true }).click();
  await autoBattle(page);
  await page.waitForTimeout(1500);
  expect(music).toEqual([]);
  expect(await lastTry(page)).not.toBe("playing");
  await page.getByRole("button", { name: "聲音關閉" }).click();
  await expect.poll(() => lastTry(page)).toBe("playing");
  await page.getByRole("button", { name: /^聲音/ }).click();
  await expect.poll(() => lastTry(page)).toBe("pause");
});

test("the browser can show every picture on the pages", async ({ page }) => {
  await withSave(page, { cleared: { eden: 1 }, collection: { david: 1, adam: 2 }, history: [], points: 900 });
  for (const path of ["/", "/campaign", "/campaign/eden", "/collection", "/gacha"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const broken = () => page.evaluate(() => [...document.images].filter((i) => i.complete && i.currentSrc && i.naturalWidth === 0).map((i) => i.currentSrc));
    expect(await page.evaluate(() => [...document.images].some((i) => i.naturalWidth > 0)), `${path} shows pictures`).toBe(true);
    expect(await broken(), path).toEqual([]);
  }
});
