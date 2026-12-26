// The packs before and after the second set of small cards (BQ-194 to BQ-212): 229 cards against 248. Rarities, repeats, how
// many packs and clears the 40, 80 and 120 kind milestones take, and what a new player needs for a party that wins.
// The game itself is not changed. RUNS=1000 SEED=1 pnpm sim scripts/pools.sim.ts      PART=odds, packs, marks, player or newcomer; OUT=file to keep the tables.
import { writeFileSync } from "node:fs";
import { test } from "vitest";
import { CARD_RARITY, type Rarity } from "@/components/cards/rarity";
import { MAX_HP, STAGE_ORDER, personOf } from "@/game/v2/data";
import type { BaseCharacterId, CharacterId } from "@/game/v2/types";
import { CAMPAIGN } from "@/game/v3/campaign";
import { CLEAR_POINTS, COLLECTIBLE, COPY_LIMIT, OVERFLOW_POINTS, PACK, PACKS, STARTING_POINTS, openPack, packCards, rollRarity, type PackKind } from "@/game/v3/gacha";
import { at, mean, one, rng, simulate, table } from "./simulate";

const RUNS = Number(process.env.RUNS ?? 1000);
const SEED = Number(process.env.SEED ?? 1);
const PART = process.env.PART;
const TIERS: Rarity[] = ["N", "R", "SR", "SSR", "UR"];
const MARKS = [40, 80, 120];
const NEW = new Set<CharacterId>(["jabal", "jubal", "abrahamServant", "cupbearer", "shamgar", "purah", "reaper", "armourBearer", "fourLepers", "baruch", "ebedMelech", "danielSteward", "wallBuilder", "canaServant", "hemWoman", "pilateWife", "tombGuard", "eutychus", "paulNephew"]);
const p1 = (n: number) => `${(n * 100).toFixed(1)}%`;

/** The cards of each pack by rarity, with or without the new ones. */
const cardsBy = (withNew: boolean) => new Map(PACKS.map((p) => [p.id, new Map(TIERS.map((r) => [r, packCards(p).filter((c) => CARD_RARITY[c] === r && (withNew || !NEW.has(c)))]))]));
/** openPack of game/v3/gacha.ts over the smaller pool: the rarity is rolled the same way, and one the pack lacks gives the nearest it has. */
function openOld(pack: PackKind, random: () => number, cards: Map<Rarity, CharacterId[]>) {
  return PACK.slots.map((odds) => {
    const i = TIERS.indexOf(rollRarity(odds, random)), floor = TIERS.findIndex((r) => odds[r]);
    for (let d = 0; d < TIERS.length; d++) for (const j of d ? [i - d, i + d] : [i]) {
      const list = j >= floor ? cards.get(TIERS[j]) : undefined;
      if (list?.length) return list[Math.min(list.length - 1, Math.floor(random() * list.length))];
    }
    throw new Error("an empty pack");
  });
}
const before = cardsBy(false);
const POOLS: Record<string, (p: PackKind, random: () => number) => CharacterId[]> = {
  "229": (p, random) => openOld(p, random, before.get(p.id)!),
  "248": (p, random) => openPack(p, random),
};

/** What the odds come to for one pack: how many cards of each rarity, worked out rather than drawn. */
function expected(cards: Map<Rarity, CharacterId[]>) {
  const n = Object.fromEntries(TIERS.map((r) => [r, 0])) as Record<Rarity, number>;
  for (const odds of PACK.slots) {
    const floor = TIERS.findIndex((r) => odds[r]);
    for (const [r, share] of Object.entries(odds) as [Rarity, number][]) {
      const i = TIERS.indexOf(r);
      const j = TIERS.flatMap((_, d) => (d ? [i - d, i + d] : [i])).find((x) => x >= floor && cards.get(TIERS[x])?.length)!;
      n[TIERS[j]] += share / 100;
    }
  }
  return n;
}

function odds(): string[] {
  const now = cardsBy(true);
  const rows = PACKS.flatMap((p) => ([["229", before], ["248", now]] as const).map(([name, pools]) => {
    const cards = pools.get(p.id)!, n = expected(cards);
    return [p.id, name, TIERS.map((r) => `${r}${cards.get(r)!.length}`).join(" "), ...TIERS.map((r) => n[r].toFixed(2)), ...TIERS.map((r) => (cards.get(r)!.length ? p1(n[r] / cards.get(r)!.length) : "–"))];
  }));
  return ["## Each pack: cards of each rarity in five cards, and how many of one given card a pack gives", table(["Pack", "Pool", "Cards in it", ...TIERS, ...TIERS.map((r) => `one given ${r}`)], rows)];
}

/** Packs opened in turn, one of each kind: what comes out, and how much of it is owned already. */
function packs(): string[] {
  const at_ = [10, 30, 60, 100];
  const rows = Object.entries(POOLS).map(([name, open]) => {
    const kinds = at_.map(() => [] as number[]), again = at_.map(() => [] as number[]), over = at_.map(() => [] as number[]);
    for (let run = 0; run < RUNS; run++) {
      const random = rng(SEED * 1_000_003 + run), own = new Map<CharacterId, number>();
      let seen = 0, repeats = 0, past = 0;
      for (let n = 1; n <= at_[at_.length - 1]; n++) {
        for (const c of open(PACKS[(n - 1) % PACKS.length], random)) {
          const have = own.get(c) ?? 0;
          seen++;
          repeats += Number(have > 0);
          past += Number(have >= COPY_LIMIT);
          own.set(c, Math.min(COPY_LIMIT, have + 1));
        }
        const i = at_.indexOf(n);
        if (i < 0) continue;
        kinds[i].push(own.size);
        again[i].push(repeats / seen);
        over[i].push(past / seen);
      }
    }
    return [name, ...at_.map((_, i) => `${one(mean(kinds[i]))} kinds, ${p1(mean(again[i]))} repeats, ${p1(mean(over[i]))} past six`)];
  });
  return ["## Packs opened in turn (nothing from stages)", table(["Pool", ...at_.map((n) => `${n} packs`)], rows)];
}

/** Packs alone, one of each kind in turn or always the same three, until each mark. Overflow points are not spent. */
function marks(): string[] {
  const ways: Record<string, PackKind[]> = { "nine kinds in turn": PACKS, "only the kingdom pack": PACKS.filter((p) => p.id === "kingdom") };
  const rows: (string | number)[][] = [];
  for (const [way, list] of Object.entries(ways)) for (const mark of MARKS) for (const [name, open] of Object.entries(POOLS)) {
    const size = new Set(list.flatMap((p) => packCards(p).filter((c) => name === "248" || !NEW.has(c)))).size;
    if (size < mark) { rows.push([way, mark, name, `never (${size} cards)`, "–", "–", "–"]); continue; }
    const need = Array.from({ length: RUNS }, (_, run) => {
      const random = rng(SEED * 1_000_003 + run), own = new Set<CharacterId>();
      let n = 0;
      while (own.size < mark && n < 5000) open(list[n++ % list.length], random).forEach((c) => own.add(c));
      return n;
    });
    rows.push([way, mark, name, one(mean(need)), at(need, 0.5), at(need, 0.9), one(mean(need) * 5)]);
  }
  return ["## Packs until a mark (nothing from stages, overflow points not spent)", table(["Packs", "Kinds", "Pool", "Average", "Median", "Slowest 10%", "Cards drawn (average)"], rows)];
}

/** A whole player: clears every stage in turn, opens a pack whenever there are points, one of each kind in turn. */
function player(): string[] {
  const rows: (string | number)[][] = [], parties: (string | number)[][] = [];
  for (const [name, open] of Object.entries(POOLS)) {
    const reached = MARKS.map(() => ({ clears: [] as number[], packs: [] as number[] }));
    const GOALS: Record<string, (own: Map<CharacterId, number>) => boolean> = {
      "3 cards, all different people": (o) => people(o, 3),
      "6 cards, all different people": (o) => people(o, 6),
      "3 cards of SR or better": (o) => people(o, 3, ["SR", "SSR", "UR"]),
      "6 cards of SR or better": (o) => people(o, 6, ["SR", "SSR", "UR"]),
    };
    const goals = Object.fromEntries(Object.keys(GOALS).map((g) => [g, { clears: [] as number[], packs: [] as number[] }]));
    for (let run = 0; run < RUNS; run++) {
      const random = rng(SEED * 1_000_003 + run), own = new Map<CharacterId, number>();
      let points = STARTING_POINTS, opened = 0;
      const met = new Set<string>();
      const add = (c: CharacterId) => {
        const have = own.get(c) ?? 0;
        if (have >= COPY_LIMIT) points += OVERFLOW_POINTS[CARD_RARITY[c]];
        else own.set(c, have + 1);
      };
      const look = (clears: number) => {
        const kinds = [...own.keys()].filter((c) => CARD_RARITY[c] !== "GR").length;
        const note = (key: string, ok: boolean, to: { clears: number[]; packs: number[] }) => {
          if (!ok || met.has(key)) return;
          met.add(key);
          to.clears.push(clears);
          to.packs.push(opened);
        };
        MARKS.forEach((m, i) => note(`${m}`, kinds >= m, reached[i]));
        for (const [g, ok] of Object.entries(GOALS)) note(g, ok(own), goals[g]);
      };
      for (let clears = 0; clears <= 3000 && met.size < MARKS.length + Object.keys(GOALS).length; clears++) {
        if (clears) {
          const stage = CAMPAIGN[(clears - 1) % CAMPAIGN.length], drops = stage.drops ?? stage.pool;
          points += clears <= CAMPAIGN.length ? CLEAR_POINTS.first : CLEAR_POINTS.repeat;
          add(drops[Math.floor(random() * drops.length)]);
          look(clears);
        }
        while (points >= PACK.cost) {
          points -= PACK.cost;
          open(PACKS[opened++ % PACKS.length], random).forEach(add);
          look(clears);
        }
      }
    }
    MARKS.forEach((m, i) => rows.push([m, name, one(mean(reached[i].clears)), at(reached[i].clears, 0.5), at(reached[i].clears, 0.9), one(mean(reached[i].packs)), at(reached[i].packs, 0.5)]));
    for (const [g, x] of Object.entries(goals)) parties.push([g, name, one(mean(x.clears)), at(x.clears, 0.5), at(x.clears, 0.9), one(mean(x.packs)), one(mean(x.packs) * PACK.cost)]);
  }
  rows.sort((a, b) => Number(a[0]) - Number(b[0]));
  parties.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  return [
    "## A player who clears the stages in turn and opens a pack whenever there are points: until a GR milestone",
    table(["Kinds", "Pool", "Clears (average)", "Median", "Slowest 10%", "Packs (average)", "Median"], rows),
    "## The same player: until there are cards for an own-cards party",
    table(["Party", "Pool", "Clears (average)", "Median", "Slowest 10%", "Packs (average)", "Points in packs"], parties),
  ];
}
const people = (own: Map<CharacterId, number>, n: number, tiers: Rarity[] = TIERS) => new Set([...own.keys()].filter((c) => tiers.includes(CARD_RARITY[c])).map((c) => personOf(c as BaseCharacterId))).size >= n;

/** The best a new player can bring after so many packs (rarest first, then the most HP), against the nine battles of the own-cards challenge. */
function newcomer(): string[] {
  const rows: (string | number)[][] = [];
  const runs = Math.ceil(RUNS / 9);
  for (const count of [1, 2, 4, 8]) for (const size of [3, 6]) for (const [name, open] of Object.entries(POOLS)) {
    const party = (random: () => number) => {
      const first = Math.floor(random() * PACKS.length);
      const own = Array.from({ length: count }, (_, n) => open(PACKS[(first + n) % PACKS.length], random)).flat();
      const best: CharacterId[] = [];
      for (const c of own.sort((a, b) => TIERS.indexOf(CARD_RARITY[b]) - TIERS.indexOf(CARD_RARITY[a]) || MAX_HP[b] - MAX_HP[a])) {
        if (best.length < size && !best.some((x) => personOf(x as BaseCharacterId) === personOf(c as BaseCharacterId))) best.push(c);
      }
      return best;
    };
    const each = STAGE_ORDER.map((st) => simulate(party, [st], runs, SEED));
    rows.push([count, count * PACK.cost, `best ${size}`, name, p1(mean(each.map((r) => r.won / runs))), one(mean(each.flatMap((r) => r.turns)))]);
  }
  return ["## A new player's best party (nothing from stages), nine battles of the own-cards challenge", table(["Packs", "Points", "Party", "Pool", "Wins", "Turns"], rows)];
}

test("pools", () => {
  // The smaller pool is drawn by a copy of the game's rules: over all 248 cards that copy must draw what the game draws.
  const now = cardsBy(true);
  for (let i = 0; i < 2000; i++) {
    const p = PACKS[i % PACKS.length];
    if (openOld(p, rng(i), now.get(p.id)!).join() !== openPack(p, rng(i)).join()) throw new Error(`the copy of the pack rules is out of date (${p.id})`);
  }
  const parts = { odds, packs, marks, player, newcomer };
  const size = (with_: boolean) => TIERS.concat("GR").map((r) => `${r} ${COLLECTIBLE.filter((c) => CARD_RARITY[c] === r && (with_ || !NEW.has(c))).length}`).join(", ");
  const text = [`Runs: ${RUNS}, seed ${SEED}. 229 cards: ${size(false)}. 248 cards: ${size(true)}.`, ...Object.entries(parts).filter(([k]) => !PART || PART === k).flatMap(([, f]) => f())].join("\n\n");
  if (process.env.OUT) writeFileSync(process.env.OUT, text);
  process.stdout.write(`${text}\n`);
});
