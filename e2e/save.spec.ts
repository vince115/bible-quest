import { readFileSync } from "node:fs";
import { expect, test, type Page, type Request } from "@playwright/test";
import { readSave, withSave } from "./helpers";

const SAVE = { cleared: { eden: 2, ark: 1 }, collection: { adam: 2, noah: 1 }, history: [{ card: "adam", stage: "eden", at: 1760000000000 }], points: 1250 };
const pick = (page: Page, text: string) => page.getByLabel("選擇備份檔").setInputFiles({ name: "save.json", mimeType: "application/json", buffer: Buffer.from(text) });
const replaceButton = (page: Page) => page.getByRole("button", { name: "取代我的存檔" });

/** The file the download button gives. */
async function download(page: Page) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "下載備份" }).click()]);
  expect(file.suggestedFilename()).toMatch(/^bible-quest-save-\d{4}-\d\d-\d\d\.json$/);
  return readFileSync((await file.path())!, "utf8");
}

test("a save moves to another browser through a file, and nothing is sent anywhere", async ({ page, browser }) => {
  await withSave(page, SAVE);
  await page.goto("/save");
  await expect(page.getByText("都可能遺失進度")).toBeVisible();
  await expect(page.getByRole("banner").getByText("1250")).toBeVisible();
  // Anything that carries content, or goes to another site. (Next.js asks the game's own site for its pages.)
  const sent: string[] = [];
  const home = new URL(page.url()).origin;
  const note = (r: Request) => {
    if (r.url().startsWith("http") && (r.postData() !== null || new URL(r.url()).origin !== home)) sent.push(`${r.method()} ${r.url()}`);
  };
  page.on("request", note);
  const text = await download(page);
  expect(JSON.parse(text)).toMatchObject({ format: "bible-quest-save", schema: 1, data: { progress: SAVE } });

  const context = await browser.newContext({ locale: "zh-TW" });
  const other = await context.newPage();
  other.on("request", note);
  await other.goto("/save");
  await expect(other.getByRole("banner").getByText("500")).toBeVisible();
  await pick(other, text);
  await expect(other.getByRole("row", { name: /祝福點/ })).toHaveText(/500\s*1250/);
  await expect(other.getByRole("row", { name: /已通過關卡/ })).toHaveText(/0 \/ 9\s*2 \/ 9/);
  expect((await readSave(other))?.points ?? 500).toBe(500); // looking changes nothing
  if (process.env.SHOTS) await other.screenshot({ path: `${process.env.SHOTS}/save-${test.info().project.name}.png`, fullPage: true });
  await replaceButton(other).click();
  await expect(other.getByText("備份已還原。")).toBeVisible();
  await expect(other.getByRole("banner").getByText("1250")).toBeVisible();
  expect(await readSave(other)).toMatchObject(SAVE);
  await other.goto("/campaign");
  await expect(other.getByText("已通關 ×2")).toBeVisible();
  await context.close();
  expect(sent).toEqual([]);
});

test("a wrong file or a change of mind leaves the save as it was", async ({ page }) => {
  await withSave(page, SAVE);
  await page.goto("/save");
  const good = JSON.parse(await download(page));
  const before = await readSave(page);
  const spoiled = structuredClone(good);
  spoiled.data.progress.collection.nobody = 1;
  for (const [text, words] of [
    ["not a save", "讀不懂這個檔案"],
    ["{}", "不是 Bible Quest 的備份檔"],
    [JSON.stringify({ ...good, schema: 99 }), "較新的遊戲版本"],
    [JSON.stringify(spoiled), "collection.nobody"],
  ]) {
    await pick(page, text);
    await expect(page.getByRole("main").getByRole("alert")).toContainText(words);
    await expect(replaceButton(page)).toHaveCount(0);
  }
  good.data.progress.points = 3;
  await pick(page, JSON.stringify(good));
  await expect(replaceButton(page)).toBeVisible();
  await page.getByRole("button", { name: "取消", exact: true }).click();
  await expect(replaceButton(page)).toHaveCount(0);
  expect(await readSave(page)).toEqual(before);
});

test("a save that changes in another tab is shown again before it is replaced, and the other tab follows", async ({ page, context }) => {
  await withSave(page, SAVE);
  await page.goto("/save");
  const file = JSON.parse(await download(page));
  file.data.progress.points = 77;
  await pick(page, JSON.stringify(file));
  await expect(replaceButton(page)).toBeVisible();

  const other = await context.newPage();
  await other.goto("/gacha");
  await other.evaluate(() => {
    const save = JSON.parse(localStorage.getItem("bible-quest-campaign")!);
    save.state.points = 1550;
    localStorage.setItem("bible-quest-campaign", JSON.stringify(save));
  });
  await replaceButton(page).click();
  await expect(page.getByText("另一個分頁有變動")).toBeVisible();
  await expect(page.getByRole("row", { name: /祝福點/ })).toHaveText(/1550\s*77/);
  expect((await readSave(page))!.points).toBe(1550);
  await replaceButton(page).click();
  await expect(page.getByText("備份已還原。")).toBeVisible();
  await expect(other.getByRole("banner").getByText("77", { exact: true })).toBeVisible();
});

test("the page is there in English, and the title screen warns about lost progress", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByText("may lose it")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Save backup" }).click();
  await expect(page).toHaveURL(/\/save$/);
  await expect(page.getByRole("button", { name: "Download a backup" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
