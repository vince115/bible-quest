import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dropOf, type Figure, figureOnFace, skyStretchOf } from "@/components/cards/framing";

/** Where the head really is in each picture, measured by scripts/card-heads/measure.mjs and not typed in by hand. */
const HEADS: Record<string, { picture: string; face?: number[]; crown?: number }> = JSON.parse(readFileSync("scripts/card-heads/heads.json", "utf8"));

const CARDS = [...readFileSync("components/cards/CharacterCardFace.tsx", "utf8").matchAll(/^ {2}(\w+): \{ src: "\/cards\/([^"?]+)[^"]*", figure: (\{.+\}) \},/gm)].map(([, id, file, figure]) => ({
  id,
  file,
  figure: JSON.parse(figure.replace(/(\w+):/g, '"$1":')) as Figure,
}));

/** The name ends at 11.5-12% of the face (e2e/cardHeads.spec.ts measures it on the page). */
const NAME_ENDS = 0.12;
/** Moved down because the head was beside or under the name and HP. */
const LOWERED = ["terah", "apollos", "jesusChild", "artaxerxes", "aaron", "augustus", "ahab", "naaman", "jezebel", "bathsheba", "haman", "malchus"];
/** Older cards whose head still begins beside the name, not yet reviewed. Take a card off when it is corrected; never add one. */
const STILL_HIGH = ["absalom", "ahasuerus", "amos", "belshazzar", "cain", "charioteer", "fourFriends", "gabriel", "herodAgrippa", "herodias", "hiramKing", "jamesJust", "joshua", "malachi", "noah", "rehoboam", "romanCenturion", "sanballat", "seth", "sheba", "shunammite", "templeTeachers", "zarephath"];
/** Older records of the head that are off by more than the test allows, on cards not yet reviewed (the infant's is the manger's edge). Never add one. */
const STILL_WRONG = ["adam", "ahasuerus", "eli", "jesusInfant", "loisEunice", "seth"];

/** Where the top of the head really lands on the card, whatever the card's own record of it says. */
const crownOnFace = (figure: Figure, crown: number) => {
  const { top, bottom } = figureOnFace(figure);
  return top + ((crown - figure.head) * (bottom - top)) / (figure.feet - figure.head);
};

describe("heads on the cards", () => {
  it("has a measurement of every picture as it is now", () => {
    expect(CARDS.length).toBeGreaterThan(240);
    for (const { id, file } of CARDS) {
      const now = createHash("sha256").update(readFileSync(`public/cards/${file}`)).digest("hex").slice(0, 12);
      expect(HEADS[file]?.picture, `${id}: run node scripts/card-heads/measure.mjs`).toBe(now);
    }
  });

  it("records the top of the head where the picture has it", () => {
    const wrong = CARDS.filter(({ file, figure }) => HEADS[file].crown !== undefined && Math.abs(HEADS[file].crown! - figure.head) > 0.015).map((c) => c.id);
    expect(wrong.sort()).toEqual(STILL_WRONG);
  });

  it("keeps every head below the card's name", () => {
    const high = CARDS.filter(({ file, figure }) => HEADS[file].crown !== undefined && crownOnFace(figure, HEADS[file].crown!) < NAME_ENDS).map((c) => c.id);
    expect(high.sort()).toEqual(STILL_HIGH);
  });

  it("gives the lowered cards clear room under the name, with no upside-down head in the added sky", () => {
    for (const id of LOWERED) {
      const { figure, file } = CARDS.find((c) => c.id === id)!;
      const top = crownOnFace(figure, HEADS[file].crown!);
      expect(top, id).toBeGreaterThan(NAME_ENDS + 0.03);
      expect(top, id).toBeLessThan(0.2);
      // The added sky is a mirror of what is above the head: it must end before the real top of the head.
      expect(dropOf(figure) / skyStretchOf(figure), id).toBeLessThan(top - dropOf(figure));
      expect(skyStretchOf(figure), id).toBeLessThan(3.3);
    }
  });
});
