"use client";

// The first-steps guide: one short tip at a time, shown where the player is, about the thing they can do next. It opens
// by itself only for someone who has never played, can be skipped at any tip, and can be started again from the menu.
// Kept in this browser only, under its own key.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeStorage } from "../locale";
import { playableHand } from "../v2/engine";
import { canDrawOnBoard, playCardOnBoard, type Board } from "./engine";
import { useLineupStore } from "./lineups";
import { useProgressStore } from "./progress";

/** Every tip, in the order a new player usually meets them. */
export const GUIDE_STEPS = ["start", "lineup", "draw", "energy", "act", "end", "auto", "reward", "pack", "collection", "own"] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number];
export type GuideStatus = "unset" | "active" | "done";

export const GUIDE_KEY = "bible-quest-guide";

interface GuideStore {
  /** unset: this browser has not decided yet whether the player is new. */
  status: GuideStatus;
  seen: GuideStep[];
  /** Decides, once ever, whether the guide opens by itself: only for a player with no progress, cards or battles. */
  begin: () => void;
  /** These tips are done with (the player did it, or read it). */
  see: (...steps: GuideStep[]) => void;
  skip: () => void;
  /** From the menu: every tip again. */
  restart: () => void;
}

/** Has anyone played in this browser before? (Asked after the saves have been read.) */
function hasPlayed(): boolean {
  const { cleared, collection, history } = useProgressStore.getState();
  return history.length > 0 || [cleared, collection, useLineupStore.getState().saved].some((x) => Object.keys(x).length > 0);
}

export const useGuideStore = create<GuideStore>()(
  persist(
    (set, get) => ({
      status: "unset",
      seen: [],
      begin: () => {
        if (get().status === "unset") set({ status: hasPlayed() ? "done" : "active" });
      },
      see: (...steps) => {
        const { status, seen } = get();
        const fresh = steps.filter((s) => !seen.includes(s));
        if (status !== "active" || !fresh.length) return;
        const all = [...seen, ...fresh];
        set({ seen: all, status: GUIDE_STEPS.every((s) => all.includes(s)) ? "done" : "active" });
      },
      skip: () => set({ status: "done" }),
      restart: () => set({ status: "active", seen: [] }),
    }),
    {
      name: GUIDE_KEY,
      storage: createJSONStorage(() => safeStorage),
      // Rehydrated after mount (see AppShell) so server and first client render match.
      skipHydration: true,
      // What is stored is not trusted: anything unreadable counts as not decided yet.
      merge: (stored, current) => {
        const save = (typeof stored === "object" && stored !== null ? stored : {}) as Partial<GuideStore>;
        return {
          ...current,
          status: save.status === "active" || save.status === "done" ? save.status : current.status,
          seen: Array.isArray(save.seen) ? GUIDE_STEPS.filter((s) => save.seen!.includes(s)) : current.seen,
        };
      },
    },
  ),
);

/** What the player has already done in this battle, so its tip is not needed (any more). */
export function doneInBattle(board: Board): GuideStep[] {
  const s = board.battle;
  const done: GuideStep[] = [];
  if (!canDrawOnBoard(board)) done.push("draw");
  if (s.attached > 0) done.push("energy");
  if (board.lineup.some((id) => s.party[id].acted)) done.push("act");
  if (s.turn > 1) done.push("draw", "end");
  return done;
}

/** The tip for this moment of a battle played by hand, or null. */
export function battleTip(board: Board, seen: readonly GuideStep[]): GuideStep | null {
  const s = board.battle;
  if (s.result !== "ongoing") return null;
  const next = (["draw", "energy", "act", "end", "auto"] as const).filter((x) => !seen.includes(x));
  for (const step of next) {
    if (step === "draw" && !canDrawOnBoard(board)) continue;
    if (step === "energy" && !playableHand(s).some((c) => board.lineup.some((id) => playCardOnBoard(board, c.uid, id) !== board))) continue;
    if (step === "auto" && s.turn < 2) continue;
    return step;
  }
  return null;
}
