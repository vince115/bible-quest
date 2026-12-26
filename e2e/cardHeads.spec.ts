import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { withSave } from "./helpers";

type Head = { face?: number[]; crown?: number };
const HEADS: Record<string, Head> = JSON.parse(readFileSync("scripts/card-heads/heads.json", "utf8"));
/** The light copies are named after the picture: "terah" for /img/cards/terah-thumb.webp. */
const PICTURES: Record<string, Head & { id: string }> = Object.fromEntries(
  [...readFileSync("components/cards/CharacterCardFace.tsx", "utf8").matchAll(/^ {2}(\w+): \{ src: "\/cards\/([^"?]+)/gm)].map(([, id, file]) => [file.replace(/\.\w+$/, ""), { id, ...HEADS[file] }]),
);
const CORRECTED = ["hiramSmith", "terah", "apollos", "jesusChild", "artaxerxes", "aaron", "augustus", "ahab", "naaman", "jezebel", "bathsheba", "haman", "malchus"];
/** Older cards whose name touches the head in the gallery, not yet reviewed. Take a card off when it is corrected; never add one. */
const STILL_TOUCHING = ["absalom", "ahasuerus", "herodAgrippa", "malachi", "romanCenturion", "sanballat", "sheba", "shunammite", "templeTeachers", "zarephath"];

/**
 * For every card drawn on the page: how far the head (an oval from its top to the chin) is below the name and the HP,
 * in fractions of the face. Both are read from the page as drawn. Text that is not over the head counts as clear (1).
 */
const gaps = (page: Page) =>
  page.evaluate((pictures) => {
    const out: Record<string, { name: number; hp: number }> = {};
    for (const img of document.querySelectorAll<HTMLImageElement>('.overflow-clip img:not([alt=""])')) {
      const card = pictures[img.src.match(/\/img\/cards\/(.+)-(?:thumb|standard)\.webp/)?.[1] ?? ""];
      if (!card?.face || card.crown === undefined || !img.naturalWidth) continue;
      const box = img.closest(".overflow-clip")!;
      const face = box.getBoundingClientRect();
      const art = img.getBoundingClientRect();
      const wide = (art.height * img.naturalWidth) / img.naturalHeight; // object-fit: cover on a face taller than the picture
      const left = art.left + (parseFloat(getComputedStyle(img).objectPosition) / 100) * (art.width - wide);
      const [l, r, , chin] = card.face;
      const [cx, rx] = [left + ((l + r) / 2) * wide, (r - l) * 0.75 * wide]; // hair and hat are wider than the face
      const [cy, ry] = [art.top + ((card.crown + chin) / 2) * art.height, ((chin - card.crown) / 2) * art.height];
      const below = (line: Element) => {
        const range = document.createRange();
        range.selectNodeContents(line);
        const text = range.getBoundingClientRect();
        const aside = Math.max(text.left - cx, cx - text.right, 0) / rx;
        return aside >= 1 ? 1 : (cy - ry * Math.sqrt(1 - aside * aside) - line.getBoundingClientRect().bottom) / face.height;
      };
      const [names, hp] = box.querySelector(".flex.items-end.justify-between")!.children;
      out[card.id] = { name: below(names.children[1]), hp: below(hp.children[0]) };
    }
    return out;
  }, PICTURES);

test("no name or HP lies over a head in the card gallery", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "WebKit without a graphics card takes minutes to draw every card at once; the collection test covers it");
  test.slow();
  await page.setViewportSize({ width: 1280, height: 24000 }); // every card is on screen, so every picture is loaded
  await page.goto("/card-demo");
  await expect.poll(async () => Object.keys(await gaps(page)).length, { timeout: 60_000 }).toBeGreaterThan(230);
  const all = await gaps(page);
  const touching = Object.entries(all).filter(([id, g]) => !STILL_TOUCHING.includes(id) && Math.min(g.name, g.hp) < -0.004);
  expect(touching).toEqual([]);
  for (const id of CORRECTED) expect(Math.min(all[id].name, all[id].hp), id).toBeGreaterThan(0.03);
});

for (const [size, width] of [["desktop", 1280], ["phone", 390]] as const) {
  test(`the corrected cards keep the head clear of the name and HP in the collection, ${size} size`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await withSave(page, { cleared: { eden: 1 }, collection: Object.fromEntries(CORRECTED.map((id) => [id, 1])), history: [], points: 0 });
    await page.goto("/collection");
    await page.getByRole("switch", { name: "只看已擁有" }).click();
    const seen: Awaited<ReturnType<typeof gaps>> = {};
    await expect
      .poll(async () => {
        await page.evaluate(() => scrollTo(0, scrollY + 400 >= document.documentElement.scrollHeight - innerHeight + 400 ? 0 : scrollY + 400));
        Object.assign(seen, await gaps(page));
        return CORRECTED.filter((id) => !seen[id]);
      }, { timeout: 60_000 })
      .toEqual([]);
    for (const id of CORRECTED) expect(Math.min(seen[id].name, seen[id].hp), id).toBeGreaterThan(0.03);
  });
}
