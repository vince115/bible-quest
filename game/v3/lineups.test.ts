import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { simulate } from "@/scripts/simulate";
import { personOf } from "../v2/data";
import type { BaseCharacterId, CharacterId, StageId } from "../v2/types";
import { CAMPAIGN } from "./campaign";
import { LINEUPS_KEY, lineupPlace, usableLineup, useLineupStore } from "./lineups";
import { useBattleV3Store } from "./store";

describe("recommended parties", () => {
  it("come from the stage's pool, one card per person, no more than may go", () => {
    for (const s of CAMPAIGN) {
      expect(s.recommended.filter((id) => !s.pool.includes(id)), s.id).toEqual([]);
      expect(new Set(s.recommended.map((id) => personOf(id as BaseCharacterId))).size, s.id).toBe(s.recommended.length);
      expect(s.recommended.length, s.id).toBeGreaterThan(0);
      expect(s.recommended.length, s.id).toBeLessThanOrEqual(s.pick);
    }
  });

  it("bring the people of the story", () => {
    const of = Object.fromEntries(CAMPAIGN.map((s) => [s.id, s.recommended]));
    expect(of.ark).toContain("noah");
    expect(of.jericho).toEqual(["joshua", "rahab", "caleb"]);
    expect(of.goliath).toContain("david");
    expect(of.temptation).toEqual(["jesusUR", "holySpirit"]); // Peter had not been called yet
  });

  // Thirteen battles in all: nine stages, three of them with a first round, and one hell level.
  const roads = CAMPAIGN.map((s) => ({ id: s.id, party: s.recommended, battles: [s.before, s.battle].filter((b): b is StageId => !!b), hell: s.hell }));
  it("cover every battle of the campaign", () => expect(roads.flatMap((r) => [...r.battles, ...(r.hell ? [r.hell] : [])])).toHaveLength(13));
  it.each(roads)("win $id in auto battle", ({ party, battles }) => {
    expect(simulate(() => party, battles, 40, 1).won).toBeGreaterThanOrEqual(38);
  });
  it("mostly win the hell level too, which is optional and costs nothing to lose", () => {
    const { party, battles, hell } = roads.find((r) => r.hell)!;
    expect(simulate(() => party, [...battles, hell!], 100, 1).won).toBeGreaterThanOrEqual(70);
  });
});

describe("a remembered party", () => {
  const pool: CharacterId[] = ["noah", "enoch", "seth"];
  it("is kept with its formation", () => {
    expect(usableLineup({ lineup: ["noah", "seth"], slots: ["seth", null, "noah"] }, pool, 6)).toEqual({ lineup: ["noah", "seth"], slots: ["seth", null, "noah"] });
  });
  it("drops whoever is not on offer, repeated, or too many", () => {
    expect(usableLineup({ lineup: ["david", "noah", "noah", "seth"], slots: ["david", "noah"] }, pool, 6)).toEqual({ lineup: ["noah", "seth"], slots: [null, "noah"] });
    expect(usableLineup({ lineup: ["noah", "enoch", "seth"], slots: [] }, pool, 2)?.lineup).toEqual(["noah", "enoch"]);
  });
  it("brings no more copies than are owned", () => {
    const saved = { lineup: ["noah", "noah#2", "noah#3"] as CharacterId[], slots: [] };
    expect(usableLineup(saved, pool, 6)?.lineup).toEqual(["noah"]);
    expect(usableLineup(saved, pool, 6, () => 2)?.lineup).toEqual(["noah", "noah#2"]);
    expect(usableLineup({ lineup: ["noah#x"] as unknown as CharacterId[], slots: [] }, pool, 6, () => 6)).toBeNull();
  });
  it("is nobody when nothing usable is stored", () => {
    for (const bad of [undefined, null, 5, [], {}, { lineup: "noah" }, { lineup: [] }, { lineup: [null, 3, "nobody"] }]) expect(usableLineup(bad as never, pool, 6)).toBeNull();
  });
});

describe("where parties are remembered", () => {
  const disk = new Map<string, string>();
  beforeEach(() => {
    disk.clear();
    vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) });
    useLineupStore.setState({ saved: {} });
    disk.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("keeps stages and modes apart", () => {
    expect([lineupPlace("ark", false), lineupPlace(null, false), lineupPlace(null, true)]).toEqual(["ark", "own", "freePick"]);
    const battle = useBattleV3Store.getState();
    battle.enter("eden");
    battle.start(["adam"], ["adam"], "eden");
    battle.enter("ark");
    battle.start(["noah", "seth"], [], "ark");
    battle.enter(null);
    battle.start(["david"], [], "goliath");
    const { saved } = useLineupStore.getState();
    expect([saved.eden?.lineup, saved.ark?.lineup, saved.own?.lineup, saved.freePick]).toEqual([["adam"], ["noah", "seth"], ["david"], undefined]);
  });

  it("does not undo what another tab remembered", () => {
    useLineupStore.getState().remember("eden", ["adam"], []);
    const other = JSON.parse(disk.get(LINEUPS_KEY)!);
    other.state.saved.ark = { lineup: ["noah"], slots: [] };
    disk.set(LINEUPS_KEY, JSON.stringify(other));
    useLineupStore.getState().remember("goliath", ["david"], []);
    expect(Object.keys(JSON.parse(disk.get(LINEUPS_KEY)!).state.saved).sort()).toEqual(["ark", "eden", "goliath"]);
  });
});
