import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAchievementStore } from "./achievements";
import { BACKUP_MAX_BYTES, BACKUP_SCHEMA, BackupError, SAVE_KEYS, currentSave, makeBackup, readBackup, replaceSave, rereadStores, saveStamp, summary } from "./backup";
import { useGuideStore } from "./guide";
import { useLineupStore } from "./lineups";
import { useProgressStore } from "./progress";

/** A localStorage that can run full: `room` counts the characters it takes. */
function fakeStorage(room = Infinity) {
  const map = new Map<string, string>();
  return {
    map,
    room,
    getItem: (k: string) => map.get(k) ?? null,
    removeItem: (k: string) => void map.delete(k),
    setItem(k: string, v: string) {
      const others = [...map].reduce((n, [key, value]) => (key === k ? n : n + key.length + value.length), 0);
      if (others + k.length + v.length > this.room) throw new Error("QuotaExceededError");
      map.set(k, v);
    },
  };
}
let disk: ReturnType<typeof fakeStorage>;
const kept = (state: unknown) => JSON.stringify({ state, version: 0 });

/** A save with something in every place the game writes to. */
function fullSave(to = disk) {
  to.setItem("bible-quest-campaign", kept({ cleared: { eden: 3, ark: 1 }, collection: { adam: 2, david: 6, holySpirit: 1 }, history: [{ card: "adam", stage: "eden", at: 1760000000000 }], points: 1250, milestones: [40] }));
  to.setItem("bible-quest-v3-achievements", kept({ unlocked: ["solo-david"] }));
  to.setItem("bible-quest-lineups", kept({ saved: { eden: { lineup: ["adam", "eve"], slots: ["adam", null, "eve"] }, own: { lineup: ["david", "david#2"], slots: ["david", "david#2"] } } }));
  to.setItem("bible-quest-guide", kept({ status: "active", seen: ["start", "lineup"] }));
  to.setItem("bible-quest-locale", kept({ locale: "en" }));
  to.setItem("bible-quest-audio", kept({ muted: false, volume: 0.3 }));
  for (const [k, v] of Object.entries({ "bible-quest-auto-speed": "2", "bible-quest-gacha-pack": "exodus", "bq-nav-collapsed": "open", "bq-card-demo-real": "1.5", "bq-card-demo-story": "off", "bq-battle-story": "on", "bq-card-demo-rarity": "SR", "bq-card-demo-layout": "timeline" })) to.setItem(k, v);
}
const file = () => JSON.parse(JSON.stringify(makeBackup(currentSave().data)));
const problem = (text: string) => {
  try {
    readBackup(text);
  } catch (e) {
    if (e instanceof BackupError) return e.problem;
    throw e;
  }
  return null;
};

beforeEach(() => {
  disk = fakeStorage();
  vi.stubGlobal("localStorage", disk);
  fullSave();
});
afterEach(() => vi.unstubAllGlobals());

describe("what is backed up", () => {
  it("covers every place the game writes to", () => {
    const sources = ["game", "components", "app"].flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test.")).map((f) => readFileSync(join(dir, f), "utf8")));
    const keys = sources.flatMap((s) => [...s.matchAll(/(?:_KEY = |name: )"((?:bible-quest|bq)-[a-z0-9-]+)"/g)].map((m) => m[1]));
    expect([...new Set(keys)].sort()).toEqual([...SAVE_KEYS].sort());
    expect([...disk.map.keys()].sort()).toEqual([...SAVE_KEYS].sort());
  });

  it("comes back exactly as it was, on another device", async () => {
    const before = new Map(disk.map);
    const text = JSON.stringify(makeBackup(currentSave().data));
    disk.map.clear();
    replaceSave(readBackup(text).data);
    expect(new Map([...disk.map].map(([k, v]) => [k, v[0] === "{" ? JSON.parse(v) : v]))).toEqual(new Map([...before].map(([k, v]) => [k, v[0] === "{" ? JSON.parse(v) : v])));
    await rereadStores();
    expect(useProgressStore.getState()).toMatchObject({ points: 1250, milestones: [40], collection: { adam: 2, david: 6, holySpirit: 1 } });
    expect(useAchievementStore.getState().unlocked).toEqual(["solo-david"]);
    expect(useLineupStore.getState().saved.eden!.lineup).toEqual(["adam", "eve"]);
    expect(useGuideStore.getState().seen).toEqual(["start", "lineup"]);
    // A reward taken before the backup cannot be taken again after it.
    expect(useProgressStore.getState().claim(40)).toBeNull();
  });

  it("replaces, not adds: a setting that is not in the file goes back to its default", () => {
    const f = file();
    delete f.data.settings.plain.autoSpeed;
    replaceSave(readBackup(JSON.stringify(f)).data);
    expect(disk.getItem("bible-quest-auto-speed")).toBeNull();
  });

  it("sums up a save", () => {
    expect(summary(currentSave().data)).toEqual({ stages: 2, kinds: 2, cards: 9, points: 1250, milestones: 1 });
  });
});

describe("saves of older versions", () => {
  const roundTrip = () => readBackup(JSON.stringify(makeBackup(currentSave().data))).data;

  it("a browser with nothing in it gives a starting save", () => {
    disk.map.clear();
    expect(currentSave().leftOut).toEqual([]);
    expect(roundTrip().progress).toEqual({ cleared: {}, collection: {}, history: [], points: 500, milestones: [] });
  });

  it("the first version had no points and no rewards", () => {
    disk.map.clear();
    disk.setItem("bible-quest-campaign", kept({ cleared: { eden: 1 }, collection: { adam: 1 }, history: [] }));
    expect(currentSave().leftOut).toEqual([]);
    expect(roundTrip().progress).toMatchObject({ cleared: { eden: 1 }, collection: { adam: 1 }, points: 500, milestones: [] });
  });

  it("too many copies become the most a player can own, and unknown cards are left out, both reported", () => {
    disk.setItem("bible-quest-campaign", kept({ cleared: { eden: 1 }, collection: { adam: 11, nobody: 2 }, history: [{ card: "nobody", stage: "eden", at: 1 }], points: 5 }));
    expect(currentSave().leftOut).toEqual(["collection.adam", "collection.nobody", "history[0]"]);
    expect(roundTrip().progress).toMatchObject({ collection: { adam: 6 }, history: [], points: 5 });
  });

  it("an unreadable save is not passed on", () => {
    disk.setItem("bible-quest-campaign", "{broken");
    expect(roundTrip().progress.points).toBe(500);
  });

  it("an older file is brought up to date step by step before it is checked", () => {
    const old = file();
    old.data = { ...old.data, coins: old.data.progress.points };
    delete old.data.progress.points;
    const steps = { 1: (d: unknown) => ({ ...(d as object), step: 1 }), 2: (d: unknown) => {
      const { coins, step, ...rest } = d as { coins: number; step: number; progress: object };
      expect(step).toBe(1);
      return { ...rest, progress: { ...rest.progress, points: coins } };
    } };
    expect(readBackup(JSON.stringify(old), steps, 3)).toMatchObject({ schema: 3, data: { progress: { points: 1250 } } });
    expect(() => readBackup(JSON.stringify(old), { 1: steps[1] }, 3)).toThrow(BackupError);
  });
});

describe("files that are refused", () => {
  it.each([
    ["", "notJson"],
    ["{", "notJson"],
    ["null", "notBackup"],
    ["[]", "notBackup"],
    ['{"state":{"points":1}}', "notBackup"],
    [`{"format":"bible-quest-save","schema":"1"}`, "notBackup"],
    [`{"format":"bible-quest-save","schema":${BACKUP_SCHEMA + 1}}`, "newer"],
    [" ".repeat(BACKUP_MAX_BYTES + 1), "tooBig"],
  ])("%#", (text, why) => expect(problem(text)).toBe(why));

  type File = ReturnType<typeof file>;
  it.each<[string, (f: File) => void]>([
    ["an unknown card", (f) => (f.data.progress.collection.nobody = 1)],
    ["a card named like a part of every object", (f) => (f.data.progress.collection.constructor = 1)],
    ["seven copies", (f) => (f.data.progress.collection.adam = 7)],
    ["no copies", (f) => (f.data.progress.collection.adam = 0)],
    ["half a copy", (f) => (f.data.progress.collection.adam = 1.5)],
    ["a number in words", (f) => (f.data.progress.collection.adam = "2")],
    ["an unknown stage", (f) => (f.data.progress.cleared.babel = 1)],
    ["negative clears", (f) => (f.data.progress.cleared.eden = -1)],
    ["negative points", (f) => (f.data.progress.points = -1)],
    ["endless points", (f) => (f.data.progress.points = 1e300)],
    ["no points", (f) => delete f.data.progress.points],
    ["an unknown reward", (f) => f.data.progress.milestones.push(10)],
    ["a reward twice", (f) => f.data.progress.milestones.push(40)],
    ["a reward without its card", (f) => delete f.data.progress.collection.holySpirit],
    ["a drop of an unknown card", (f) => (f.data.progress.history[0].card = "nobody")],
    ["a drop at no time", (f) => (f.data.progress.history[0].at = null)],
    ["an unknown achievement", (f) => f.data.achievements.push("rich")],
    ["a party with an unknown card", (f) => (f.data.lineups.eden.lineup = ["nobody"])],
    ["a party with a seventh copy", (f) => (f.data.lineups.own.lineup = ["david#7"])],
    ["a party with the same fighter twice", (f) => (f.data.lineups.eden.lineup = ["adam", "adam"])],
    ["a party of seven", (f) => (f.data.lineups.own.lineup = ["david", "david#2", "david#3", "david#4", "david#5", "david#6", "adam"])],
    ["two GR cards in an own party", (f) => (f.data.lineups.own = { lineup: ["holySpirit", "father"], slots: [] })],
    ["someone standing who is not in the party", (f) => (f.data.lineups.eden.slots = ["david"])],
    ["a party for an unknown place", (f) => (f.data.lineups.babel = f.data.lineups.eden)],
    ["an unknown guide step", (f) => f.data.guide.seen.push("cheat")],
    ["an unknown language", (f) => (f.data.settings.locale = "xx")],
    ["a volume past full", (f) => (f.data.settings.volume = 2)],
    ["an unknown setting", (f) => (f.data.settings.plain.vip = "1")],
    ["a setting out of range", (f) => (f.data.settings.plain.cardScale = "9")],
    ["an unknown part", (f) => (f.data.vip = true)],
    ["a missing part", (f) => delete f.data.lineups],
    ["no date", (f) => delete f.exportedAt],
  ])("%s", (_, spoil) => {
    const f = file();
    expect(problem(JSON.stringify(f))).toBeNull();
    spoil(f);
    expect(problem(JSON.stringify(f))).toBe("badData");
  });

  it("a __proto__ entry", () => expect(problem(JSON.stringify(file()).replace('"adam":2', '"adam":2,"__proto__":{"x":1}'))).toBe("badData"));
});

describe("replacing the save", () => {
  const other = () => {
    const f = file();
    f.data.progress.points = 1;
    f.data.progress.history = Array.from({ length: 200 }, () => ({ card: "adam", stage: "eden", at: 1 }));
    return readBackup(JSON.stringify(f)).data;
  };

  it("puts the old save back when the browser runs out of room", () => {
    const before = saveStamp();
    const used = [...disk.map].reduce((n, [k, v]) => n + k.length + v.length, 0);
    const data = other();
    disk.room = used + 100;
    expect(() => replaceSave(data)).toThrow();
    expect(saveStamp()).toBe(before);
  });

  it.each(SAVE_KEYS.map((_, i) => i))("puts the old save back when write %i fails", (n) => {
    const before = saveStamp();
    const data = other();
    let writes = 0;
    const flaky = { ...disk, setItem: (k: string, v: string) => { if (writes++ === n) throw new Error("no"); disk.setItem(k, v); } };
    expect(() => replaceSave(data, flaky)).toThrow();
    expect(saveStamp()).toBe(before);
  });

  it("notices a browser that keeps nothing without saying so", () => {
    expect(() => replaceSave(other(), { getItem: () => null, setItem: () => {}, removeItem: () => {} })).toThrow();
  });

  it("another tab's next reward adds to the restored save instead of undoing it", async () => {
    await rereadStores(); // this tab remembers the old save
    replaceSave(other());
    const got = useProgressStore.getState().clear("ark", () => 0);
    expect(useProgressStore.getState().points).toBe(1 + 100 + got.overflow);
    disk.setItem("bible-quest-v3-achievements", kept({ unlocked: [] }));
    await useAchievementStore.persist.rehydrate(); // remembers none
    disk.setItem("bible-quest-v3-achievements", kept({ unlocked: ["solo-david"] }));
    useAchievementStore.getState().unlock(["hell-revealed"]);
    expect(currentSave().data.achievements).toEqual(["solo-david", "hell-revealed"]);
  });
});
