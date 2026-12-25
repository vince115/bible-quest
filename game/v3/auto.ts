// Auto-battle for the v3 board: the v2 heuristic plus where everyone stands, plus saving energy for a great skill.
import { cardsLeftToPlay, nextAutoAction as nextV2Action } from "../v2/auto";
import { CARDS_V2, CHARACTER_SKILLS, HUNT_WEAKEST, MAX_HP, MULTI_TARGETS, RULES_V2 as R, SHOOTER_DAMAGE, SINGLE_TARGET, SKILLS, tableKind } from "../v2/data";
import { actionBase, bossOf, cardsOf, enemyAlive, enemyDamage, energyColor, hitsEveryone, isAlive, shooterOf, skillBlockReason } from "../v2/engine";
import type { CharacterId, EnemyId, SkillId } from "../v2/types";
import { boardBlockReason, canDrawOnBoard, canMove, frontLiving, playCardOnBoard, ROW, SLOTS, slotOf, type Board } from "./engine";
import type { Target } from "../v2/engine";

export type BoardAutoAction =
  | { type: "draw" }
  | { type: "play"; uid: number; target?: CharacterId }
  | { type: "cast"; skill: SkillId; target?: Target }
  | { type: "basic"; who: CharacterId; target: EnemyId }
  | { type: "move"; id: CharacterId; to: number }
  | { type: "end" };

/** Damage `id` is about to take this turn where they stand (the blows aimed at a row are named in the telegraph). */
function incoming(b: Board, id: CharacterId): number {
  const s = b.battle;
  const shooter = shooterOf(s);
  let n = shooter && enemyAlive(s, shooter) && s.archerTarget === id ? enemyDamage(shooter, id, SHOOTER_DAMAGE[shooter] ?? 0, s.pools) : 0;
  for (const [aide, aimed] of Object.entries(s.aideTargets ?? {}) as [EnemyId, CharacterId][]) {
    if (aimed === id && enemyAlive(s, aide)) n += enemyDamage(aide, id, R.aideDamage, s.pools);
  }
  const { action, targets } = s.intents[0];
  if (!s.goliath.stunned) {
    const charged = (action !== "crush" && action !== "deluge") || s.goliath.charging;
    const aimed = (SINGLE_TARGET.includes(action) || !!MULTI_TARGETS[action] || HUNT_WEAKEST.includes(action)) && targets.includes(id);
    if (charged && (aimed || hitsEveryone(s, action))) n += enemyDamage(bossOf(s), id, actionBase(s, action), s.pools);
  }
  return n;
}

/** HP and Shield `id` would have left after this turn's hits. */
const left = (b: Board, id: CharacterId) => b.battle.party[id].hp + b.battle.party[id].shield - incoming(b, id);

/** The sturdiest of `ids`: whoever is left with the most HP after this turn's hits. */
const sturdiest = (b: Board, ids: CharacterId[]): CharacterId => [...ids].sort((x, y) => left(b, y) - left(b, x) || MAX_HP[y] - MAX_HP[x])[0];

/** A striking skill of this cost is one worth saving for: the great moment of its story (docs/alpha/auto-battle.md). */
const GREAT_COST = 3;

/** Has this skill been used up for the battle? Asked as if its owner were free to act, or "shaken" would hide the answer. */
function usedUp(b: Board, id: CharacterId, skill: SkillId): boolean {
  const s = b.battle;
  const free = { ...s, party: { ...s.party, [id]: { ...s.party[id], shaken: false, acted: false } } };
  return skillBlockReason(free, skill, undefined, id) === "v2.reason.ariseUsed";
}

/**
 * The card that brings someone closer to a great skill they cannot pay for yet: the hardest strike first, with a card
 * that is just enough, or else the largest that fits. Null when nobody is saving, or no card in hand helps.
 */
function saveForGreatSkill(b: Board): BoardAutoAction | null {
  const s = b.battle;
  const great = b.lineup
    .filter((id) => isAlive(s, id))
    .flatMap((id) => CHARACTER_SKILLS[id].filter((k) => SKILLS[k].damage && SKILLS[k].cost >= GREAT_COST).map((skill) => ({ id, skill })))
    .sort((x, y) => SKILLS[y.skill].damage! - SKILLS[x.skill].damage! || SKILLS[y.skill].cost - SKILLS[x.skill].cost);
  for (const { id, skill } of great) {
    const kind = tableKind(skill);
    const need = SKILLS[skill].cost - cardsOf(s, id)[energyColor(kind)].reduce((n, v) => n + v, 0);
    if (need <= 0 || usedUp(b, id, skill)) continue;
    const fits = s.hand
      .filter((c) => CARDS_V2[c.card].energy === kind && playCardOnBoard(b, c.uid, id) !== b)
      .sort((x, y) => CARDS_V2[x.card].amount - CARDS_V2[y.card].amount);
    const card = fits.find((c) => CARDS_V2[c.card].amount >= need) ?? fits.at(-1);
    if (card) return { type: "play", uid: card.uid, target: id };
  }
  return null;
}

/** The auto battle's next step. With the tabletop rules, the turn's first energy card goes to whoever is saving for a great skill. */
export function nextBoardAutoAction(b: Board): BoardAutoAction {
  const action = evenBoardAutoAction(b);
  if (action.type !== "play" || b.battle.pools !== "table" || b.battle.attached !== 0) return action;
  return saveForGreatSkill(b) ?? action;
}

/** The same without saving: every energy card is spread by need. The simulations compare against it. */
export function evenBoardAutoAction(b: Board): BoardAutoAction {
  const s = b.battle;
  if (s.result !== "ongoing") return { type: "end" };
  // Draw the turn's cards from the deck first.
  if (canDrawOnBoard(b)) return { type: "draw" };

  // Raise a fallen member of the line-up (the v2 AI doesn't know who sat this battle out).
  const fallen = b.lineup.filter((id) => !isAlive(s, id));
  if (!cardsLeftToPlay(s) && fallen.length) {
    const target = fallen.includes("david") ? "david" : fallen[0];
    if (boardBlockReason(b, "arise", target) === null) return { type: "cast", skill: "arise", target };
  }

  // Move once the cards are in, before anyone acts: pull a front-row character who would fall out of harm's way. The
  // sturdiest living character behind takes their place; with nobody fit to step up, they step back into an empty place
  // when someone else is left in front to take the blows.
  if (!cardsLeftToPlay(s) && !b.swapped) {
    const front = frontLiving(b);
    const doomed = front.filter((id) => left(b, id) <= 0 && canMove(b, id));
    if (doomed.length) {
      const out = doomed[0];
      const reserve = b.slots.slice(ROW).filter((id): id is CharacterId => !!id && isAlive(s, id) && left(b, id) > 0);
      if (reserve.length) {
        const best = sturdiest(b, reserve);
        if (canMove(b, best, slotOf(b, out))) return { type: "move", id: best, to: slotOf(b, out) };
      }
      const gap = b.slots.findIndex((id, i) => i >= ROW && id === null);
      if (gap >= ROW && gap < SLOTS && front.length > 1) return { type: "move", id: out, to: gap };
    }
  }

  // Everything else follows the v2 AI, with Arise hidden from it.
  const action = nextV2Action({ ...s, ariseUsed: true });
  if (action.type === "cast" && boardBlockReason(b, action.skill, action.target) !== null) return { type: "end" };
  return action;
}
