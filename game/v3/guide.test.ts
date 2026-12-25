import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { translate } from "../i18n";
import { createBoard, drawOnBoard, playCardOnBoard, resolveBoard, startNextBoardTurn, canDrawOnBoard, basicAttackOnBoard } from "./engine";
import { attackableEnemies } from "../v2/engine";
import { GUIDE_KEY, GUIDE_STEPS, battleTip, doneInBattle, useGuideStore } from "./guide";
import { useLineupStore } from "./lineups";
import { useProgressStore } from "./progress";

const disk = new Map<string, string>();
beforeEach(() => {
  disk.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) });
  useProgressStore.setState(useProgressStore.getInitialState(), true);
  useLineupStore.setState(useLineupStore.getInitialState(), true);
  useGuideStore.setState(useGuideStore.getInitialState(), true);
});
afterEach(() => vi.unstubAllGlobals());

const guide = () => useGuideStore.getState();

describe("who gets the first-steps guide", () => {
  it("opens for someone who has never played", () => {
    guide().begin();
    expect(guide().status).toBe("active");
  });

  it.each([
    ["cleared a stage", () => useProgressStore.setState({ cleared: { eden: 1 } })],
    ["owns a card", () => useProgressStore.setState({ collection: { adam: 1 } })],
    ["has only lost battles", () => useLineupStore.setState({ saved: { eden: { lineup: ["adam"], slots: [] } } })],
  ])("does not open for a player who %s", (_, before) => {
    before();
    guide().begin();
    expect(guide().status).toBe("done");
  });

  it("decides once: progress made along the way does not end it, nor does a reload", async () => {
    guide().begin();
    guide().see("start");
    useProgressStore.setState({ cleared: { eden: 1 } });
    useGuideStore.setState(useGuideStore.getInitialState(), true);
    disk.set(GUIDE_KEY, JSON.stringify({ state: { status: "active", seen: ["start"] }, version: 0 }));
    await useGuideStore.persist.rehydrate();
    guide().begin();
    expect(guide()).toMatchObject({ status: "active", seen: ["start"] });
  });

  it("can be skipped, stays away, and can be started again", () => {
    guide().begin();
    guide().skip();
    guide().begin();
    guide().see("start");
    expect(guide()).toMatchObject({ status: "done", seen: [] });
    guide().restart();
    expect(guide()).toMatchObject({ status: "active", seen: [] });
  });

  it("is over once every tip is done", () => {
    guide().begin();
    guide().see(...GUIDE_STEPS);
    expect(guide().status).toBe("done");
  });

  it.each(["{", '"x"', '{"state":{"status":5,"seen":"all"}}', '{"state":{"status":"active","seen":["start","nonsense"]}}'])("survives an unreadable record: %s", async (raw) => {
    disk.set(GUIDE_KEY, raw);
    await useGuideStore.persist.rehydrate();
    guide().begin();
    expect(["active", "done"]).toContain(guide().status);
    expect(guide().seen.every((s) => GUIDE_STEPS.includes(s))).toBe(true);
  });
});

describe("the tip in a battle", () => {
  it("goes through drawing, energy, acting, ending the turn and auto battle", () => {
    let b = createBoard(["adam", "eve", "seth"], undefined, () => 0.3, "tempter", "table");
    const seen = new Set(doneInBattle(b));
    const tip = () => (doneInBattle(b).forEach((s) => seen.add(s)), battleTip(b, [...seen]));
    expect(tip()).toBe("draw");
    while (canDrawOnBoard(b)) b = drawOnBoard(b);
    expect(tip()).toBe("energy");
    const before = b;
    for (const c of b.battle.hand) for (const id of b.lineup) if (b === before) b = playCardOnBoard(b, c.uid, id);
    expect(b).not.toBe(before);
    expect(tip()).toBe("act");
    b = basicAttackOnBoard(b, "adam", attackableEnemies(b.battle)[0]);
    expect(tip()).toBe("end");
    b = startNextBoardTurn(resolveBoard(b, () => 0.3), () => 0.3);
    expect(tip()).toBe("auto");
    seen.add("auto");
    expect(tip()).toBeNull();
  });

  it("does not ask for energy when no card in hand can be given", () => {
    let b = createBoard(["adam"], undefined, () => 0.3, "tempter", "table");
    while (canDrawOnBoard(b)) b = drawOnBoard(b);
    b = { ...b, battle: { ...b.battle, hand: [] } };
    expect(battleTip(b, ["draw"])).toBe("act");
  });
});

it("every tip is written in both languages", () => {
  for (const step of GUIDE_STEPS) for (const lang of ["zh", "en"] as const) expect(translate(lang, `v3.guide.${step}`)).not.toBe(`v3.guide.${step}`);
});
