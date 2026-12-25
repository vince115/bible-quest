// Should auto battle save energy for one character's great skill? It once spread every card ("even"); since P10E it saves
// one card a turn ("game", game/v3/auto.ts). This compares the two with players that change only one thing: which card is
// attached to whom. Everything else (who strikes, when to heal, when to move) stays with the auto battle.
// RUNS=300 SEED=1 pnpm sim scripts/auto.sim.ts      ROADS=redSea,goliath or PLAYERS="game;even" for some only; OUT=file to keep the tables.
// PART=own plays parties of the own-cards challenge instead (the starter cards are in no stage); GROUPS=2/6 for the second of six shares.
import { writeFileSync } from "node:fs";
import { test } from "vitest";
import { CARD_RARITY } from "@/components/cards/rarity";
import { CARDS_V2, CHARACTER_SKILLS, MAX_HP, SKILLS, STAGE_ORDER, personOf, tableKind } from "@/game/v2/data";
import { actionBase, cardsOf, energyColor, hitsEveryone, isAlive, skillBlockReason } from "@/game/v2/engine";
import type { BaseCharacterId, CharacterId, SkillId, StageId } from "@/game/v2/types";
import { CAMPAIGN } from "@/game/v3/campaign";
import { playCardOnBoard, type Board } from "@/game/v3/engine";
import { COLLECTIBLE } from "@/game/v3/gacha";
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

/** Skills that draw cards or hand on energy. */
const SUPPLY = new Set<SkillId>(["glean", "greatCatch", "aLadHere", "inOrder", "preparedHeart", "hopedSign", "hardQuestions", "almondRod", "byNight", "gatherByEating", "seekLostSheep", "tabernacleService", "ramsHorns", "dealtWell", "prayer", "stars", "fleece", "song", "handmaid", "tenthOfAll", "nowPraise", "stoleHearts", "theirFaith", "giveBasket", "prayersAlms", "soldField", "midnightHymns", "atHisFeet", "manyBelieved", "rememberOath", "readTheLaw", "rashOffering"]);

/** Is a heavy blow coming, or an ally at half HP or less? */
function inNeed(b: Board, alive: CharacterId[]) {
  const s = b.battle, { action, targets } = s.intents[0];
  const heavy = !s.goliath.stunned && !((action === "crush" || action === "deluge") && !s.goliath.charging) && (hitsEveryone(s, action) || (actionBase(s, action) >= 40 && targets.length > 0));
  return heavy || alive.some((id) => s.party[id].hp <= MAX_HP[id] / 2);
}

/**
 * Saves only when it is safe and useful. When help is needed and nobody can pay for a healing or guarding skill, one card
 * makes one ready. Then one card a turn (the second too, if it completes the skill) goes to a striking skill of at least
 * `cost` that can still be used. With no card in hand for it, a card readies a skill that draws or hands on energy. The
 * rest is up to the auto battle.
 */
const conditional = (cost: number): Player => (b, auto) => {
  if (auto.type !== "play") return auto;
  const s = b.battle;
  const alive = b.lineup.filter((id) => isAlive(s, id));
  const have = (id: CharacterId, k: SkillId) => cardsOf(s, id)[energyColor(tableKind(k))].reduce((n, v) => n + v, 0);
  /** One card that lets someone use one of these skills this turn, unless someone already can. */
  const ready = (skills: (id: CharacterId) => SkillId[]) => {
    const all = alive.filter((id) => !s.party[id].acted && !s.party[id].shaken).flatMap((id) => skills(id).map((k) => ({ id, k })));
    if (all.some(({ id, k }) => have(id, k) >= SKILLS[k].cost)) return null;
    for (const { id, k } of all.sort((x, y) => SKILLS[x.k].cost - SKILLS[y.k].cost)) {
      const uid = cardFor(b, id, k);
      if (uid === null) continue;
      const card = s.hand.find((c) => c.uid === uid)!.card;
      if (have(id, k) + CARDS_V2[card].amount >= SKILLS[k].cost) return { type: "play" as const, uid, target: id };
    }
    return null;
  };
  if (inNeed(b, alive)) {
    const help = ready((id) => CHARACTER_SKILLS[id].filter((k) => tableKind(k) === "guard" && !SKILLS[k].damage));
    if (help) return help;
  }
  const spent = (id: CharacterId, k: SkillId) => skillBlockReason(s, k, undefined, id) === "v2.reason.ariseUsed";
  const great = greatSkills(alive, cost).filter(({ id, skill }) => !spent(id, skill) && have(id, skill) < SKILLS[skill].cost);
  for (const { id, skill } of great) {
    const uid = cardFor(b, id, skill);
    if (uid === null) continue;
    const card = s.hand.find((c) => c.uid === uid)!.card;
    if (s.attached === 0 || have(id, skill) + CARDS_V2[card].amount >= SKILLS[skill].cost) return { type: "play", uid, target: id };
  }
  if (great.length && great.every(({ id, skill }) => cardFor(b, id, skill) === null)) {
    const supply = ready((id) => CHARACTER_SKILLS[id].filter((k) => SUPPLY.has(k)));
    if (supply) return supply;
  }
  return auto;
};

const PLAYERS: Record<string, Player | undefined> = {
  "game": undefined,
  "even": (_, auto) => auto,
  "conditional": conditional(3),
  "conditional, 2-cost and up": conditional(2),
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

const [SHARE, SHARES] = (process.env.GROUPS ?? "1/1").split("/").map(Number);
const NEW: CharacterId[] = ["israelShepherd", "israelCraftsman", "israelWarrior", "mannaGatherer", "levite", "hornPriest", "gideonWarrior", "hebrewMidwife", "jerichoSpy"];
/** `fixed`, then one card from each pool, one per person. */
const draw = (fixed: CharacterId[], ...pools: CharacterId[][]) => (random: () => number) => {
  const party = [...fixed];
  for (const pool of pools) party.push(...anyOf(pool, party, random));
  return party;
};
function anyOf(pool: CharacterId[], party: CharacterId[], random: () => number): CharacterId[] {
  const left = pool.filter((id) => !party.some((x) => personOf(x as BaseCharacterId) === personOf(id as BaseCharacterId)));
  return left.length ? [left[Math.floor(random() * left.length)]] : [];
}
const old = COLLECTIBLE.filter((id) => ["N", "R"].includes(CARD_RARITY[id]) && !NEW.includes(id));
const any = COLLECTIBLE.filter((id) => CARD_RARITY[id] !== "GR");
/** Legal parties of the own-cards challenge: the starter cards with their own stories, with old N and R cards, and any of the whole pool. */
const OWN: Record<string, (random: () => number) => CharacterId[]> = {
  "Moses, Levite, Manna": () => ["moses", "levite", "mannaGatherer"],
  "Joshua, Priest, Spy": () => ["joshua", "hornPriest", "jerichoSpy"],
  "Gideon, his warrior": () => ["gideon", "gideonWarrior"],
  "David, Shepherd, Warrior": () => ["david", "israelShepherd", "israelWarrior"],
  "Joshua, Moses, Rahab, Priest, Spy, Levite": () => ["joshua", "moses", "rahab", "hornPriest", "jerichoSpy", "levite"],
  "risen Jesus, five new supports": () => ["jesus", "levite", "hebrewMidwife", "hornPriest", "mannaGatherer", "israelShepherd"],
  "new+old N/R x3": draw([], NEW, old, old),
  "new+old N/R x6": draw([], NEW, NEW, NEW, old, old, old),
  "any of the 226 x3": draw([], any, any, any),
  "any of the 226 x6": draw([], any, any, any, any, any, any),
};

test.runIf(process.env.PART === "own")("own", () => {
  const rows: (string | number)[][] = [];
  const names = Object.entries(OWN).filter((_, i) => i % SHARES === SHARE - 1);
  for (const [name, party] of names) {
    for (const [player, how] of Object.entries(PLAYERS).filter(([p]) => !ONLY || ONLY.includes(p))) {
      const each = STAGE_ORDER.map((st) => simulate(party, [st], RUNS, SEED, how));
      const wins = each.map((r) => r.won / RUNS), turns = each.flatMap((r) => r.turns);
      const great = each.reduce((n, r) => n + Object.entries(r.used.skills).reduce((a, [k, v]) => a + (SKILLS[k as SkillId].cost >= 3 && SKILLS[k as SkillId].damage ? v : 0), 0), 0);
      rows.push([name, player, `${(mean(wins) * 100).toFixed(1)}%`, one(mean(turns)), `${at(turns, 0.5)} / ${at(turns, 0.9)}`, pct(turns.filter((t) => t <= 2).length / turns.length), pct(mean(each.flatMap((r) => r.hpLeft))), one(mean(each.flatMap((r) => r.fallen))), (great / turns.length).toFixed(2)]);
    }
  }
  const text = [`Runs: ${RUNS} for each of 9 battles, seed ${SEED}, tabletop energy rules.`, table(["Party", "Player", "Wins", "Turns", "Median / p90", "Over by turn 2", "HP left (wins)", "Fallen (wins)", "3-cost strikes a battle"], rows)].join("\n\n");
  if (process.env.OUT) writeFileSync(process.env.OUT, text);
  process.stdout.write(`${text}\n`);
});

test.runIf(process.env.PART !== "own")("auto", () => {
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
