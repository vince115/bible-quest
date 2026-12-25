import { describe, expect, it } from "vitest";
import { CARD_RARITY } from "@/components/cards/rarity";
import { isAlive } from "@/game/v2/engine";
import { campaignStage } from "@/game/v3/campaign";
import { COLLECTIBLE } from "@/game/v3/gacha";
import { MAX_LINEUP } from "@/game/v3/engine";
import { tooManyGR } from "@/game/v3/lineups";
import { makeBoard, SCENARIOS, STATES, type StateId } from "./scenarios";

describe.each(SCENARIOS)("$id", (s) => {
  it("is a party a player can bring", () => {
    expect(new Set(s.lineup).size).toBe(s.lineup.length);
    expect(s.lineup.length).toBeLessThanOrEqual(MAX_LINEUP);
    if (s.campaign) for (const id of s.lineup) expect(campaignStage(s.campaign).pool).toContain(id);
    else {
      for (const id of s.lineup) expect(COLLECTIBLE).toContain(id);
      expect(tooManyGR(s.lineup)).toBe(false);
    }
  });

  it.each(Object.keys(STATES) as StateId[])("gives the same unfinished battle every time: %s", (state) => {
    const board = makeBoard(s, state);
    expect(board.battle.result).toBe("ongoing");
    expect(makeBoard(s, state)).toEqual(board);
  });
});

it("shows what the comparison is about", () => {
  const rarities = (id: string) => SCENARIOS.find((s) => s.id === id)!.lineup.map((c) => CARD_RARITY[c]);
  expect(new Set(rarities("starters"))).toEqual(new Set(["N", "R"]));
  expect(rarities("temptation")).toContain("GR");
  expect(rarities("ownGr")).toContain("GR");
  expect(SCENARIOS.map((s) => s.lineup.length)).toEqual(expect.arrayContaining([1, 2, 3, 6]));
});

it("someone has fallen in some of the battles where that can happen", () => {
  const fallen = SCENARIOS.filter((s) => {
    const b = makeBoard(s, "fallen");
    return b.lineup.some((id) => !isAlive(b.battle, id));
  }).map((s) => s.id);
  console.log(fallen);
  expect(fallen).toEqual(expect.arrayContaining(["lions", "starters"]));
});
