"use client";

// Achievements for the v3 board, kept in this browser only (localStorage, no account or server).
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeStorage } from "../locale";
import type { Board } from "./engine";

/** Where the achievements lie in localStorage. */
export const ACHIEVEMENTS_KEY = "bible-quest-v3-achievements";

export type AchievementId = "solo-david" | "hell-revealed";

export const ACHIEVEMENTS: AchievementId[] = ["solo-david", "hell-revealed"];

/** Achievements a finished battle earns: David's duel with Goliath, and the hell level of the wilderness. */
export function earnedBy(b: Board): AchievementId[] {
  if (b.battle.result !== "victory") return [];
  if (b.battle.stage === "goliath" && b.lineup.length === 1 && b.lineup[0] === "david") return ["solo-david"];
  if (b.battle.stage === "revealed") return ["hell-revealed"];
  return [];
}

interface AchievementStore {
  unlocked: AchievementId[];
  /** Adds the achievements and returns the ones that are new. */
  unlock: (ids: AchievementId[]) => AchievementId[];
}

export const useAchievementStore = create<AchievementStore>()(
  persist(
    (set, get) => ({
      unlocked: [],
      unlock: (ids) => {
        void useAchievementStore.persist.rehydrate(); // another tab may have unlocked others, or brought back a save
        const fresh = ids.filter((id) => !get().unlocked.includes(id));
        if (fresh.length) set({ unlocked: [...get().unlocked, ...fresh] });
        return fresh;
      },
    }),
    {
      name: ACHIEVEMENTS_KEY,
      storage: createJSONStorage(() => safeStorage),
      // Rehydrated after mount (see BattleV3Screen) so server and first client render match.
      skipHydration: true,
    },
  ),
);
