import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playCardOnBoard } from "./engine";
import { useProgressStore } from "./progress";
import { isUnfinished, useBattleV3Store } from "./store";

const store = () => useBattleV3Store.getState();
/** How many things have been done in the battle: every play changes the board. */
function countSteps() {
  let steps = 0;
  const stop = useBattleV3Store.subscribe((s, was) => void (s.board !== was.board && steps++));
  return () => (stop(), steps);
}

/** Chance that repeats, so every run plays the same battle. */
function seeded(s = 1) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockImplementation(seeded());
  store().enter("redSea");
  store().start(["moses", "aaron", "miriam"], [], "redSea", "table");
});
afterEach(() => {
  store().pickLineup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("switching between playing by hand and auto battle", () => {
  it("keeps one pace however often auto battle is switched off and on", () => {
    const once = countSteps();
    store().setAuto(true);
    vi.advanceTimersByTime(3100); // at 0, 1.5 and 3 s
    expect(once()).toBe(3);

    store().restart();
    const again = countSteps();
    store().setAuto(true);
    for (let i = 0; i < 3; i++) {
      store().setAuto(false);
      store().setAuto(true);
    }
    const now = again();
    const later = countSteps();
    vi.advanceTimersByTime(3100);
    expect(now).toBeLessThanOrEqual(4);
    expect(later()).toBe(2);
  });

  it("stops at once when switched off, and the player goes on by hand", () => {
    store().setAuto(true);
    store().setAuto(false);
    const steps = countSteps();
    vi.advanceTimersByTime(20_000);
    expect(steps()).toBe(0);
    store().drawAll();
    const before = store().board!;
    const card = before.battle.hand.find((c) => playCardOnBoard(before, c.uid, "moses") !== before)!;
    store().play(card.uid, "moses");
    expect(store().board!.battle.hand).toHaveLength(before.battle.hand.length - 1);
    store().endTurn();
    vi.advanceTimersByTime(20_000);
    expect(store().board!.battle.turn).toBe(2);
    expect(store().auto).toBe(false);
  });

  it("goes on after the enemy's turn when switched off and on while the enemy acts", () => {
    store().endTurn();
    store().setAuto(true);
    store().setAuto(false);
    store().setAuto(true);
    expect(store().resolving).toBe(true);
    vi.advanceTimersByTime(300_000);
    expect(store().board!.battle.result).toBe("victory");
  });

  it("leaves a new battle alone when the old one was on auto", () => {
    store().setAuto(true);
    store().restart();
    const steps = countSteps();
    vi.advanceTimersByTime(20_000);
    expect(steps()).toBe(0);
  });
});

describe("a battle that is interrupted", () => {
  it("counts as unfinished from its start until it is won, lost or given up", () => {
    expect(isUnfinished(store())).toBe(true);
    store().pickLineup();
    expect(isUnfinished(store())).toBe(false);
  });

  it("the rest between two rounds is unfinished, a won battle is not, and its reward comes once", () => {
    store().enter("eden");
    store().start(["adam", "eve", "seth"], [], "eden", "table");
    const drops = () => useProgressStore.getState().history.length;
    const before = drops();
    store().setAuto(true);
    vi.advanceTimersByTime(600_000);
    expect(store().interlude).not.toBeNull();
    expect(isUnfinished(store())).toBe(true);
    expect(drops()).toBe(before);
    store().nextRound();
    store().setAuto(true);
    vi.advanceTimersByTime(600_000);
    expect(store().board!.battle.result).toBe("victory");
    expect(isUnfinished(store())).toBe(false);
    expect(drops()).toBe(before + 1);
    // Whatever still arrives after the end gives nothing more.
    store().setAuto(true);
    store().endTurn();
    store().nextRound();
    store().drawAll();
    vi.advanceTimersByTime(600_000);
    expect(drops()).toBe(before + 1);
  });
});
