"use client";

// The party the player last took to battle, remembered for each campaign stage by itself and for the two free modes, in
// this browser only. It has its own key in localStorage: the save with the collection and the progress is not touched.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeStorage } from "../locale";
import { personOf } from "../v2/data";
import { baseCharacter, copyNumber } from "../v2/copies";
import type { CharacterId } from "../v2/types";
import type { CampaignStageId } from "./campaign";
import { SLOTS, type Slots } from "./engine";

/** Where a party is remembered: a campaign stage, the own-cards challenge, or free pick. */
export type LineupPlace = CampaignStageId | "own" | "freePick";

export interface SavedLineup {
  lineup: CharacterId[];
  slots: Slots;
}

/** Where the line-ups lie in localStorage. */
export const LINEUPS_KEY = "bible-quest-lineups";

export const lineupPlace = (campaign: CampaignStageId | null | undefined, freePick: boolean): LineupPlace => campaign ?? (freePick ? "freePick" : "own");

interface LineupStore {
  saved: Partial<Record<LineupPlace, SavedLineup>>;
  remember: (place: LineupPlace, lineup: CharacterId[], slots: Slots) => void;
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

export const useLineupStore = create<LineupStore>()(
  persist(
    (set, get) => ({
      saved: {},
      remember: (place, lineup, slots) => {
        void useLineupStore.persist.rehydrate(); // another tab may have remembered other stages meanwhile
        set({ saved: { ...get().saved, [place]: { lineup, slots } } });
      },
    }),
    {
      name: LINEUPS_KEY,
      storage: createJSONStorage(() => safeStorage),
      // Rehydrated after mount so server and first client render match.
      skipHydration: true,
      merge: (stored, current) => ({ ...current, saved: isRecord(stored) && isRecord(stored.saved) ? (stored.saved as LineupStore["saved"]) : current.saved }),
    },
  ),
);

/**
 * A remembered party as far as it may still go to battle: cards on offer, no more copies than allowed, one card per
 * person, at most `max`. Null when nobody is left (or nothing was remembered), so the caller picks a party of its own.
 * What is stored is not trusted: an older version, a discarded card or an edited save must not break the screen.
 */
export function usableLineup(saved: SavedLineup | undefined, pool: readonly CharacterId[], max: number, copies: (card: CharacterId) => number = () => 1): SavedLineup | null {
  if (!isRecord(saved) || !Array.isArray(saved.lineup)) return null;
  const lineup: CharacterId[] = [];
  for (const id of saved.lineup as unknown[]) {
    if (typeof id !== "string") continue;
    const who = id as CharacterId;
    const card = baseCharacter(who);
    if (lineup.length >= max || lineup.includes(who) || !pool.includes(card) || !(copyNumber(who) <= copies(card))) continue;
    if (lineup.some((x) => baseCharacter(x) !== card && personOf(baseCharacter(x)) === personOf(card))) continue;
    lineup.push(who);
  }
  if (!lineup.length) return null;
  const slots = Array.isArray(saved.slots) ? saved.slots.slice(0, SLOTS).map((id) => (id && lineup.includes(id) ? id : null)) : [];
  return { lineup, slots };
}
