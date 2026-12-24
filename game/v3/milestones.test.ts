import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CARD_RARITY } from "@/components/cards/rarity";
import type { CharacterId } from "../v2/types";
import { CAMPAIGN } from "./campaign";
import { COLLECTIBLE, COPY_LIMIT, OVERFLOW_POINTS } from "./gacha";
import { tooManyGR, usableLineup, useLineupStore } from "./lineups";
import { MILESTONES, kindsCollected } from "./milestones";
import { PROGRESS_KEY, useProgressStore } from "./progress";
import { useBattleV3Store } from "./store";

const PLAIN = COLLECTIBLE.filter((id) => CARD_RARITY[id] !== "GR");
/** A collection of `n` different cards, none of them GR. */
const own = (n: number, copies = 1) => Object.fromEntries(PLAIN.slice(0, n).map((id) => [id, copies])) as Partial<Record<CharacterId, number>>;

// A browser's storage, so that what is written and read back is tested too.
const disk = new Map<string, string>();
const store = () => useProgressStore.getState();
const onDisk = () => JSON.parse(disk.get(PROGRESS_KEY)!).state;
/** Opens the game with this save. */
const load = (state: object) => {
  disk.set(PROGRESS_KEY, JSON.stringify({ state, version: 0 }));
  void useProgressStore.persist.rehydrate();
};
const OLD = { cleared: { eden: 2 }, history: [{ card: "adam", stage: "eden", at: 1 }], points: 70 };
beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) });
  useProgressStore.setState({ cleared: {}, collection: {}, history: [], points: 0, milestones: [] });
  useLineupStore.setState({ saved: {} });
  disk.clear();
});
afterEach(() => vi.unstubAllGlobals());

describe("collection milestones", () => {
  it("give the three GR cards, in this order, which nothing else gives", () => {
    expect(MILESTONES.map((m) => [m.kinds, m.card])).toEqual([[40, "holySpirit"], [80, "jesus"], [120, "father"]]);
    expect(MILESTONES.every((m) => CARD_RARITY[m.card] === "GR")).toBe(true);
    expect(CAMPAIGN.flatMap((s) => [...(s.drops ?? s.pool), ...(s.hellDrop ? [s.hellDrop] : [])]).filter((id) => CARD_RARITY[id] === "GR")).toEqual([]);
    expect(PLAIN.length).toBeGreaterThanOrEqual(MILESTONES.at(-1)!.kinds);
  });

  it("count kinds: copies once, GR cards not at all, thrown-away cards no more", () => {
    expect(kindsCollected({})).toBe(0);
    expect(kindsCollected(own(40, 6))).toBe(40);
    expect(kindsCollected({ ...own(39), holySpirit: 1, jesus: 1, father: 1 })).toBe(39);
    expect(kindsCollected({ ...own(39), [PLAIN[50]]: 0, nobody: 3 } as never)).toBe(39);
  });

  it("are not given a kind too early, nor for a number that is no milestone", () => {
    load({ ...OLD, collection: own(39) });
    expect(store().claim(40)).toBeNull();
    load({ ...OLD, collection: own(100) });
    expect([store().claim(120), store().claim(50), store().claim(NaN)]).toEqual([null, null, null]);
    expect(onDisk().collection).toEqual(own(100));
  });

  it("are given once, card and record in one write, however often the button is pressed", () => {
    load({ ...OLD, collection: own(40) });
    const write = vi.spyOn(localStorage, "setItem");
    expect(store().claim(40)).toEqual({ card: "holySpirit", overflow: 0 });
    expect(write).toHaveBeenCalledTimes(1);
    expect(store().claim(40)).toBeNull();
    expect(onDisk()).toEqual({ ...OLD, collection: { ...own(40), holySpirit: 1 }, milestones: [40] });
  });

  it("can all be taken by an old save that is past them", () => {
    load({ ...OLD, collection: own(130, 2) });
    expect(store().milestones).toEqual([]);
    expect(MILESTONES.map((m) => store().claim(m.kinds)?.card)).toEqual(["holySpirit", "jesus", "father"]);
    expect(onDisk()).toEqual({ ...OLD, collection: { ...own(130, 2), holySpirit: 1, jesus: 1, father: 1 }, milestones: [40, 80, 120] });
  });

  it("stay given when cards are thrown away, and are not given again when the number is reached again", () => {
    load({ ...OLD, collection: own(40) });
    store().claim(40);
    store().discard(PLAIN[0]);
    expect(kindsCollected(store().collection)).toBe(39);
    expect(store().collection.holySpirit).toBe(1);
    store().grant(PLAIN[0], "eden");
    expect(store().claim(40)).toBeNull();
  });

  it("obey the copy limit: a sixth copy is added, a seventh is paid in points, and the card is owned either way", () => {
    load({ ...OLD, collection: { ...own(40), holySpirit: COPY_LIMIT - 1 } });
    expect(store().claim(40)).toEqual({ card: "holySpirit", overflow: 0 });
    expect(store().collection.holySpirit).toBe(COPY_LIMIT);
    load({ ...OLD, collection: { ...own(40), holySpirit: COPY_LIMIT } });
    expect(store().claim(40)).toEqual({ card: "holySpirit", overflow: OVERFLOW_POINTS.GR });
    expect(onDisk()).toMatchObject({ points: OLD.points + OVERFLOW_POINTS.GR, milestones: [40] });
    expect(store().collection.holySpirit).toBe(COPY_LIMIT);
  });

  it("read a save whose record is damaged as one without a record", () => {
    for (const milestones of [null, "40", 40, {}]) {
      load({ ...OLD, collection: own(40), milestones });
      expect(store().milestones).toEqual([]);
    }
  });
});

describe("two tabs", () => {
  /** What the other tab does to the save while this one does not hear of it. */
  const elsewhere = (change: (s: ReturnType<typeof onDisk>) => object) => disk.set(PROGRESS_KEY, JSON.stringify({ state: change(onDisk()), version: 0 }));

  it("cannot both take a milestone", () => {
    load({ ...OLD, collection: own(40) });
    elsewhere((s) => ({ ...s, collection: { ...s.collection, holySpirit: 1 }, milestones: [40] }));
    expect(store().claim(40)).toBeNull();
    expect(onDisk().collection.holySpirit).toBe(1);
  });

  it("do not undo a milestone the other one took, whatever this one does next", () => {
    const acts: Record<string, () => unknown> = {
      clear: () => store().clear("eden", () => 0),
      grant: () => store().grant("satan", "temptation"),
      discard: () => store().discard(PLAIN[0]),
      buyPack: () => store().buyPack("ministry", () => 0.5),
    };
    for (const [name, act] of Object.entries(acts)) {
      load({ ...OLD, points: 500, collection: own(40), milestones: [] });
      elsewhere((s) => ({ ...s, collection: { ...s.collection, holySpirit: 1 }, milestones: [40] }));
      expect(act(), name).toBeTruthy();
      expect([onDisk().milestones, onDisk().collection.holySpirit], name).toEqual([[40], 1]);
    }
  });
});

describe("GR cards", () => {
  it("cannot be thrown away", () => {
    load({ ...OLD, collection: { holySpirit: 1, jesus: 2, father: 1, adam: 1 } });
    expect([store().discard("holySpirit"), store().discard("jesus"), store().discard("father"), store().discard("adam")]).toEqual([false, false, false, true]);
    expect(store().collection).toEqual({ holySpirit: 1, jesus: 2, father: 1 });
  });

  it("go to the own-cards challenge one at a time, copies included", () => {
    expect([tooManyGR(["david", "jesus"]), tooManyGR(["jesus", "father"]), tooManyGR(["father", "father#2"])]).toEqual([false, true, true]);
    const saved = { lineup: ["david", "jesus", "father", "holySpirit"] as CharacterId[], slots: [] };
    expect(usableLineup(saved, saved.lineup, 6, () => 6, 1)?.lineup).toEqual(["david", "jesus"]);
    expect(usableLineup(saved, saved.lineup, 6)?.lineup).toEqual(saved.lineup);
  });

  it("are held to that when the battle starts, but not in free pick or in a stage that lends them", () => {
    const battle = useBattleV3Store.getState();
    const board = () => useBattleV3Store.getState().board;
    battle.enter("eden");
    battle.enter(null);
    battle.start(["jesus", "holySpirit"], [], "goliath");
    expect(board()).toBeNull();
    expect(useLineupStore.getState().saved.own).toBeUndefined();
    battle.start(["david", "holySpirit"], [], "goliath");
    expect(board()?.lineup).toEqual(["david", "holySpirit"]);
    battle.enter(null, true);
    battle.start(["jesus", "father", "holySpirit"], [], "goliath");
    expect(board()?.lineup).toHaveLength(3);
    battle.enter("temptation");
    battle.start(["jesusUR", "holySpirit"], [], "temptation");
    expect(board()?.lineup).toHaveLength(2);
  });
});
