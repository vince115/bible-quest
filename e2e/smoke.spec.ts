import { expect, test } from "@playwright/test";
import { watchErrors } from "./helpers";

for (const [path, heading] of [
  ["/", "Bible Quest"],
  ["/campaign", "主線闖關"],
  ["/campaign/eden", "伊甸園"],
  ["/collection", "我的卡池"],
  ["/gacha", "抽卡"],
  ["/battle-v3", "選擇出戰角色"],
  ["/card-demo", "卡片效果 Demo"],
  ["/save", "存檔備份"],
] as const) {
  test(`${path} opens without errors or sideways scrolling`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading, exact: true }).first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}

test("free pick is not in a public build", async ({ page }) => {
  // Not the page, and not the data Next.js fetches for a link to it.
  for (const path of ["/free-pick", "/free-pick/", "/free-pick.txt", "/free-pick.html"]) expect((await page.request.get(path)).status(), path).toBe(404);
  expect((await page.goto("/free-pick"))?.status()).toBe(404);
  await page.goto("/");
  await expect(page.locator('a[href="/free-pick"]')).toHaveCount(0);
});

test("the Lab is not in a public build", async ({ page }) => {
  for (const path of ["/lab/battlefield-perspective", "/lab/battlefield-perspective.txt", "/lab/battlefield-perspective.html"]) expect((await page.request.get(path)).status(), path).toBe(404);
  await page.goto("/");
  await expect(page.locator('a[href^="/lab"]')).toHaveCount(0);
});

test("the language choice survives a reload", async ({ page }) => {
  await page.goto("/campaign");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Campaign", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Campaign", exact: true })).toBeVisible();
});
