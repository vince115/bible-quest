import { expect, type Locator, type Page } from "@playwright/test";

const SAVE_KEY = "bible-quest-campaign";

export interface Save {
  cleared: Record<string, number>;
  collection: Record<string, number>;
  history: { card: string; stage: string; at: number }[];
  points: number;
}

/** The save as it lies in the browser (null for a player who has none yet). */
export const readSave = (page: Page): Promise<Save | null> =>
  page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw).state : null;
  }, SAVE_KEY);

/** Starts as a returning player. Only the first page load gets the save, so a reload reads what the game wrote. */
export async function withSave(page: Page, save: Partial<Save> | string) {
  const raw = typeof save === "string" ? save : JSON.stringify({ state: save, version: 0 });
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("e2e-seeded")) return;
      sessionStorage.setItem("e2e-seeded", "1");
      localStorage.setItem(key, value);
    },
    [SAVE_KEY, raw],
  );
}

/** Makes chance repeatable and shortens the pauses of auto battle, so a battle plays the same way in seconds. */
export async function fastAndRepeatable(page: Page, seed = 1) {
  await page.addInitScript((start) => {
    let s = start;
    Math.random = () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const real = window.setTimeout.bind(window);
    window.setTimeout = ((fn: TimerHandler, ms = 0, ...args: unknown[]) => real(fn, ms >= 500 ? ms / 25 : ms, ...args)) as typeof window.setTimeout;
  }, seed);
}

/**
 * Clicks a button once it can be used, without waiting for it to hold still first. On CI, WebKit has no graphics card and
 * paints a screen full of foil cards about once a second: that wait alone took 11 s for one click.
 */
export async function press(button: Locator, timeout?: number) {
  await expect(button).toBeEnabled({ timeout });
  // A forced click does not check what it lands on: bring the button out from under the header, and check that here.
  await expect
    .poll(
      () =>
        button.evaluate((el) => {
          el.scrollIntoView({ block: "center", behavior: "instant" });
          const { x, y, width, height } = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
        }),
      { message: "nothing covers the button", timeout },
    )
    .toBe(true);
  await button.click({ force: true, timeout });
}

/** Lets auto battle play the battle on screen to its end. */
export async function autoBattle(page: Page) {
  await press(page.getByRole("button", { name: "自動戰鬥", exact: false }).first());
}

/** Sends the line-up on screen to battle and plays until the result panel shows `title`. */
export async function fight(page: Page, title: string) {
  await press(page.getByRole("button", { name: "出戰", exact: true }));
  await autoBattle(page);
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible({ timeout: 60_000 });
}

/** Fails the test on an uncaught error in the page. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}
