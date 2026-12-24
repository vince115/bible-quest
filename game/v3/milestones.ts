// GR cards are never in a pack or a stage's drops: they are given for collecting many different characters
// (docs/alpha/gr-achievements.md). The order is the order the player meets them in, not a rank.
import type { CharacterId } from "../v2/types";
import { CARD_RARITY } from "@/components/cards/rarity";
import { COLLECTIBLE } from "./gacha";

export interface Milestone {
  /** How many different cards, GR cards not counted. Also what the save records once the card has been given. */
  kinds: number;
  card: CharacterId;
}

export const MILESTONES: readonly Milestone[] = [
  { kinds: 40, card: "holySpirit" },
  { kinds: 80, card: "jesus" }, // the risen Lord
  { kinds: 120, card: "father" },
];

const COUNTED = COLLECTIBLE.filter((id) => CARD_RARITY[id] !== "GR");

/** How many different cards the player owns now: copies count once, GR cards not at all. */
export const kindsCollected = (collection: Partial<Record<CharacterId, number>>): number => COUNTED.filter((id) => (collection[id] ?? 0) > 0).length;
