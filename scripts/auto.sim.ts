// Would auto battle play better if it saved energy for one character's great skill? Today it spreads the cards. This
// compares it with players that change only one thing: which card is attached to whom. Everything else (who strikes, when
// to heal, when to move) stays with the auto battle, and the game itself is not changed (game/v3/auto.ts).
// RUNS=300 SEED=1 pnpm sim scripts/auto.sim.ts      ROADS=redSea,goliath or PLAYERS="today;save for 3-cost" for some only; OUT=file to keep the tables.
import { writeFileSync } from "node:fs";
import { test } from "vitest";
import { CARDS_V2, CHARACTER_SKILLS, MAX_HP, SKILLS, personOf, tableKind } from "@/game/v2/data";
import { cardsOf, energyColor, isAlive } from "@/game/v2/engine";
import type { BaseCharacterId, CharacterId, SkillId, StageId } from "@/game/v2/types";
import { CAMPAIGN } from "@/game/v3/campaign";
import { playCardOnBoard, type Board } from "@/game/v3/engine";
import { at, mean, one, pct, simulate, table, type Player } from "./simulate";

const RUNS = Number(process.env.RUNS ?? 300);
const SEED = Number(process.env.SEED ?? 1);
const ROADS = process.env.ROADS?.split(",");
const ONLY = process.env.PLAYERS?.split(";");

/** A party's striking skills that cost at least `cost`, the hardest first. */
const greatSkills = (party: readonly CharacterId[], cost: number) =>
  party.flatMap((id) => CHARACTER_SKILLS[id].filter((k) => SKILLS[k].damage && SKILLS[k].cost >= cost).map((skill) => ({ id, skill }))).sort((a, b) => SKILLS[b.skill].damage! - SKILLS[a.skill].damage! || SKILLS[b.skill].cost - SKILLS[a.skill].cost);

/** The card that brings `id` closest to paying for `skill`: just enough if there is one, otherwise the largest that fits. */
function cardFor(b: Board, id: CharacterId, skill: SkillId): number | null {
  const kind = tableKind(skill);
  const have = cardsOf(b.battle, id)[energyColor(kind)].reduce((n, v) => n + v, 0);
  const need = SKILLS[skill].cost - have;
  if (need <= 0) return null;
  const fits = b.battle.hand.filter((c) => CARDS_V2[c.card].energy === kind && playCardOnBoard(b, c.uid, id) !== b).sort((x, y) => CARDS_V2[x.card].amount - CARDS_V2[y.card].amount);
  return (fits.find((c) => CARDS_V2[c.card].amount >= need) ?? fits.at(-1))?.uid ?? null;
}

/** Cards go first to whoever is saving for a skill of at least `cost`; `careful` leaves it while an ally is badly hurt. */
const saving = (cost: number, careful = false): Player => (b, auto) => {
  if (auto.type !== "play") return auto;
  const alive = b.lineup.filter((id) => isAlive(b.battle, id));
  if (careful && alive.some((id) => b.battle.party[id].hp < MAX_HP[id] * 0.4)) return auto;
  for (const { id, skill } of greatSkills(alive, cost)) {
    const uid = cardFor(b, id, skill);
    if (uid !== null) return { type: "play", uid, target: id };
  }
  return auto;
};

const PLAYERS: Record<string, Player | undefined> = {
  "today": undefined,
  "save for 3-cost": saving(3),
  "save for 2-cost and up": saving(2),
  "save for 2-cost and up, unless hurt": saving(2, true),
  "save for 3-cost, one card a turn": (b, auto) => (b.battle.attached === 0 ? saving(3)(b, auto) : auto),
  "save for 3-cost from turn 2": (b, auto) => (b.battle.turn >= 2 ? saving(3)(b, auto) : auto),
};

/** Three cards of the stage, one per person: another party in every run. */
const anyThree = (pool: CharacterId[]) => (random: () => number) => {
  const left = [...pool], party: CharacterId[] = [];
  while (left.length && party.length < 3) {
    const [id] = left.splice(Math.floor(random() * left.length), 1);
    if (!party.some((x) => personOf(x as BaseCharacterId) === personOf(id as BaseCharacterId))) party.push(id);
  }
  return party;
};

test("auto", () => {
  const rows: (string | number)[][] = [];
  const mixed: (string | number)[][] = [];
  const roads = CAMPAIGN.flatMap((s) => {
    const battles = [s.before, s.battle].filter((x): x is StageId => !!x);
    return [{ name: s.id as string, s, battles }, ...(s.hell ? [{ name: `${s.id}+hell`, s, battles: [...battles, s.hell] }] : [])];
  }).filter((r) => !ROADS || ROADS.includes(r.name));
  for (const { name, s, battles } of roads) {
    const best = greatSkills(s.recommended, 2)[0]?.skill;
    for (const [player, how] of Object.entries(PLAYERS).filter(([name]) => !ONLY || ONLY.includes(name))) {
      const line = (r: ReturnType<typeof simulate>) => [pct(r.won / RUNS), one(mean(r.turns)), `${at(r.turns, 0.5)} / ${at(r.turns, 0.9)}`, pct(r.turns.filter((t) => t <= 2 * battles.length).length / RUNS), pct(mean(r.hpLeft)), one(mean(r.fallen))];
      const r = simulate(() => s.recommended, battles, RUNS, SEED, how);
      rows.push([name, player, ...line(r), best ?? "–", best ? ((r.used.skills[best] ?? 0) / RUNS).toFixed(2) : "–", pct(r.used.basics / (r.used.basics + Object.values(r.used.skills).reduce((a, b) => a + b, 0)))]);
      mixed.push([name, player, ...line(simulate(anyThree(s.pool), battles, RUNS, SEED, how))]);
    }
  }
  const head = ["Wins", "Turns", "Median / p90", "Two turns a battle or fewer", "HP left (wins)", "Fallen (wins)"];
  const text = [
    `Runs: ${RUNS} for each line, seed ${SEED}, tabletop energy rules.`,
    "## The recommended party",
    table(["Road", "Player", ...head, "Great skill", "Used per road", "Basic attacks"], rows),
    "## Any three cards of the stage",
    table(["Road", "Player", ...head], mixed),
  ].join("\n\n");
  if (process.env.OUT) writeFileSync(process.env.OUT, text);
  process.stdout.write(`${text}\n`);
});
