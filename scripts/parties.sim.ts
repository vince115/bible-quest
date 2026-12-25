// How the starter cards (BQ-185 to BQ-193) work together: whole parties of low rarities, parties from one story, stacked
// copies and one GR card with cheap supports. No campaign stage lends these cards, so every party follows the rules of the
// own-cards challenge: up to six cards, copies of a card allowed, one card per person, one GR card. Nothing here changes the game.
// PART=copies compares six copies of every N and R card instead; PART=company the parties with and without the extra a companion gives.
// RUNS=200 SEED=1 pnpm sim scripts/parties.sim.ts      GROUPS=2/8 plays the second of eight shares; ONLY="N x3,R x3"; OUT=file to keep the tables.
import { writeFileSync } from "node:fs";
import { test } from "vitest";
import { CARD_RARITY, type Rarity } from "@/components/cards/rarity";
import { copyOf } from "@/game/v2/copies";
import { RULES_V2, STAGE_ORDER, personOf } from "@/game/v2/data";
import type { BaseCharacterId, CharacterId, StageId } from "@/game/v2/types";
import type { Board } from "@/game/v3/engine";
import { COLLECTIBLE } from "@/game/v3/gacha";
import { usableLineup } from "@/game/v3/lineups";
import { nextBoardAutoAction } from "@/game/v3/auto";
import { at, mean, one, pct, simulate, table, type Player } from "./simulate";

const RUNS = Number(process.env.RUNS ?? 200); // for each battle
const SEED = Number(process.env.SEED ?? 1);
const [SHARE, SHARES] = (process.env.GROUPS ?? "1/1").split("/").map(Number);
const ONLY = process.env.ONLY?.split(",");

const NEW: CharacterId[] = ["israelShepherd", "israelCraftsman", "israelWarrior", "mannaGatherer", "levite", "hornPriest", "gideonWarrior", "hebrewMidwife", "jerichoSpy"];
const isNew = (id: CharacterId) => NEW.includes(id);
const of = (...r: Rarity[]) => COLLECTIBLE.filter((id) => r.includes(CARD_RARITY[id]));
const old = (...r: Rarity[]) => of(...r).filter((id) => !isNew(id));

type Party = (random: () => number) => CharacterId[];
/** `fixed`, then one card (another person each time) drawn from every pool named. */
const draw = (fixed: CharacterId[], ...pools: CharacterId[][]): Party => (random) => {
  const party = [...fixed];
  for (const pool of pools) {
    const left = pool.filter((id) => !party.some((x) => personOf(x as BaseCharacterId) === personOf(id as BaseCharacterId)));
    party.push(left[Math.floor(random() * left.length)]);
  }
  return party;
};
const times = <T,>(n: number, x: T): T[] => Array(n).fill(x);
const these = (...ids: CharacterId[]): Party => () => ids;
const copies = (id: CharacterId, n: number): Party => these(id, ...Array.from({ length: n - 1 }, (_, i) => copyOf(id as BaseCharacterId, i + 2)));

const N = of("N"), R = of("R"), oldN = old("N"), oldR = old("R"), NR = of("N", "R"), oldNR = old("N", "R");
const GROUPS: Record<string, Party> = {
  "N x3": draw([], N, N, N),
  "old N x3": draw([], oldN, oldN, oldN),
  "R x3": draw([], R, R, R),
  "old R x3": draw([], oldR, oldR, oldR),
  "N/R x3": draw([], NR, NR, NR),
  "new+old N/R x3": draw([], NEW, oldNR, oldNR),
  "new only x3": draw([], NEW, NEW, NEW),
  "old N/R x3": draw([], oldNR, oldNR, oldNR),
  "N x6": draw([], ...times(6, N)),
  "old N x6": draw([], ...times(6, oldN)),
  "R x6": draw([], ...times(6, R)),
  "old R x6": draw([], ...times(6, oldR)),
  "N/R x6": draw([], ...times(6, NR)),
  "new+old N/R x6": draw([], NEW, NEW, NEW, oldNR, oldNR, oldNR),
  "new only x6": draw([], ...times(6, NEW)),
  "old N/R x6": draw([], ...times(6, oldNR)),
  "Moses, Levite, Manna": these("moses", "levite", "mannaGatherer"),
  "= Moses, old R, old N": draw(["moses"], oldR, oldN),
  "Joshua, Priest, Spy": these("joshua", "hornPriest", "jerichoSpy"),
  "= Joshua, old R x2": draw(["joshua"], oldR, oldR),
  "Rahab, Spy": these("rahab", "jerichoSpy"),
  "= Rahab, old R": draw(["rahab"], oldR),
  "Gideon, his warrior": these("gideon", "gideonWarrior"),
  "= Gideon, old R": draw(["gideon"], oldR),
  "Levite, Midwife, Manna": these("levite", "hebrewMidwife", "mannaGatherer"),
  "= old R x2, old N": draw([], oldR, oldR, oldN),
  "Joshua, Moses, Rahab, Priest, Spy, Levite": these("joshua", "moses", "rahab", "hornPriest", "jerichoSpy", "levite"),
  "= Joshua, Moses, Rahab, old R x3": draw(["joshua", "moses", "rahab"], oldR, oldR, oldR),
  ...Object.fromEntries((["holySpirit", "jesus", "father"] as CharacterId[]).flatMap((gr) => [
    [`${gr}, Levite, Midwife`, these(gr, "levite", "hebrewMidwife")],
    [`= ${gr}, old R x2`, draw([gr], oldR, oldR)],
    [`${gr}, five new supports`, these(gr, "levite", "hebrewMidwife", "hornPriest", "mannaGatherer", "israelShepherd")],
    [`= ${gr}, old R x3, old N x2`, draw([gr], oldR, oldR, oldR, oldN, oldN)],
  ])),
  ...Object.fromEntries(NEW.map((id) => [`six ${id}`, copies(id, 6)])),
  "= six of one old N/R": (random) => copies(oldNR[Math.floor(random() * oldNR.length)], 6)(random),
};

/** What the plain result does not show: how energy, cards, healing and Shields run. */
function watch() {
  const seen = { turns: 0, hand: 0, unspent: 0, attached: 0, healed: 0, peak: [] as number[], capped: 0, drawn: 0 };
  let last: Board | null = null, peak = 0;
  const player: Player = (b) => {
    const auto = nextBoardAutoAction(b); // the game's own auto battle, only watched
    const s = b.battle;
    // The battle log only grows: a shorter one is another battle.
    if (last && s.seq < last.battle.seq) {
      seen.peak.push(peak);
      peak = 0;
    } else if (last && last.battle.turn === s.turn) {
      for (const id of b.lineup) seen.healed += Math.max(0, s.party[id].hp - last.battle.party[id].hp);
      if (b.draws === last.draws) seen.drawn += Math.max(0, s.hand.length - last.battle.hand.length);
    }
    for (const id of b.lineup) peak = Math.max(peak, s.party[id].shield);
    if (auto.type === "end") {
      seen.turns++;
      seen.hand += s.hand.length;
      seen.capped += Number(b.lineup.some((id) => s.party[id].shield >= RULES_V2.table.bonusCap));
      seen.unspent += b.lineup.reduce((n, id) => n + [...s.party[id].cards!.red, ...s.party[id].cards!.green, ...s.party[id].cards!.blue].reduce((a, v) => a + v, 0), 0);
    }
    last = b;
    return auto;
  };
  return { player, seen, done: () => seen.peak.push(peak) };
}

test.runIf(process.env.PART === "copies")("copies", () => {
  const rows = NR.filter((_, i) => i % SHARES === SHARE - 1).map((id) => {
    const each = STAGE_ORDER.map((st) => simulate(copies(id, 6), [st], RUNS, SEED));
    return [id, CARD_RARITY[id], isNew(id) ? "new" : "old", `${(mean(each.map((r) => r.won / RUNS)) * 100).toFixed(1)}%`, one(mean(each.flatMap((r) => r.turns)))];
  });
  const text = table(["Six copies of", "Rarity", "", "Wins (9 battles)", "Turns"], rows);
  if (process.env.OUT) writeFileSync(process.env.OUT, text);
  process.stdout.write(`${text}\n`);
});

test.runIf(process.env.PART === "company")("company", () => {
  const extras = RULES_V2 as unknown as Record<string, number>;
  const PAIRS: [string, string][] = [["Moses, Levite, Manna", "serviceWithMoses"], ["Joshua, Priest, Spy", "hornsWithJoshua"], ["Gideon, his warrior", "pitchersWithGideon"], ["Rahab, Spy", "guardsWithRahab"]];
  const rows = PAIRS.map(([name, key]) => {
    const play = () => {
      const each = STAGE_ORDER.map((st) => simulate(GROUPS[name], [st], RUNS, SEED));
      return [`${(mean(each.map((r) => r.won / RUNS)) * 100).toFixed(1)}%`, one(mean(each.flatMap((r) => r.turns)))];
    };
    const was = extras[key], withIt = play();
    extras[key] = 0;
    const without = play();
    extras[key] = was;
    return [name, key, ...withIt, ...without];
  });
  const text = table(["Party", "Extra", "Wins", "Turns", "Wins without it", "Turns without it"], rows);
  if (process.env.OUT) writeFileSync(process.env.OUT, text);
  process.stdout.write(`${text}\n`);
});

test.runIf(!process.env.PART)("parties", () => {
  const names = Object.keys(GROUPS).filter((name, i) => (ONLY ? ONLY.includes(name) : i % SHARES === SHARE - 1));
  const rows: (string | number)[][] = [], flow: (string | number)[][] = [], each: (string | number)[][] = [], spread: string[][] = [];
  for (const name of names) {
    // The rules of the own-cards challenge must let this party through, for a player who owns six of everything.
    const random = () => 0.37;
    const sample = GROUPS[name](random);
    const kept = usableLineup({ lineup: sample, slots: [] }, COLLECTIBLE, 6, (c) => (CARD_RARITY[c] === "GR" ? 1 : 6), 1);
    if (kept?.lineup.length !== sample.length) throw new Error(`not a legal party: ${name}`);
    const w = watch();
    const legal = STAGE_ORDER.map((st) => simulate(GROUPS[name], [st], RUNS, SEED, w.player));
    w.done();
    const hell = simulate(GROUPS[name], ["revealed"], RUNS, SEED);
    const wins = legal.map((r) => r.won / RUNS), turns = legal.flatMap((r) => r.turns), t = w.seen;
    const worst = wins.indexOf(Math.min(...wins));
    rows.push([name, `${(mean(wins) * 100).toFixed(1)}%`, `${STAGE_ORDER[worst]} ${pct(wins[worst])}`, one(mean(turns)), `${at(turns, 0.5)} / ${at(turns, 0.9)}`, pct(turns.filter((x) => x <= 2).length / turns.length), pct(mean(legal.flatMap((r) => r.hpLeft))), one(mean(legal.flatMap((r) => r.fallen))), legal.reduce((n, r) => n + r.lost.stalled, 0), pct(hell.won / RUNS)]);
    const casts = legal.reduce((n, r) => n + Object.values(r.used.skills).reduce((a, b) => a + b, 0), 0), basics = legal.reduce((n, r) => n + r.used.basics, 0), attached = legal.reduce((n, r) => n + Object.values(r.used.cards).reduce((a, b) => a + b, 0), 0);
    // Every turn played, also the one a battle is won in; the hand and the energy left are read when a turn is ended.
    const played = turns.reduce((a, b) => a + b, 0);
    flow.push([name, (attached / played).toFixed(2), (casts / played).toFixed(2), pct(basics / (basics + casts)), one(t.hand / t.turns), one(t.unspent / t.turns), (t.drawn / played).toFixed(2), one(t.healed / played), one(mean(t.peak)), pct(t.capped / played)]);
    each.push([name, ...STAGE_ORDER.map((_, i) => `${pct(wins[i])} ${one(mean(legal[i].turns))}`)]);
    const buckets: [string, (x: number) => boolean][] = [["1–2", (x) => x <= 2], ["3–5", (x) => x >= 3 && x <= 5], ["6–8", (x) => x >= 6 && x <= 8], ["9–12", (x) => x >= 9 && x <= 12], ["13–20", (x) => x >= 13 && x <= 20], ["21+", (x) => x > 20]];
    spread.push([name, ...buckets.map(([, f]) => pct(turns.filter(f).length / turns.length))]);
  }
  const text = [
    `Runs: ${RUNS} for each battle, ${RUNS * STAGE_ORDER.length} for each party, seed ${SEED}. "=" lines are what to compare the line above with.`,
    "## Results", table(["Party", "Wins (9 battles)", "Worst battle", "Turns", "Median / p90", "Over by turn 2", "HP left (wins)", "Fallen (wins)", "Never finished", "Hell level (not on offer)"], rows),
    "## Turns", table(["Party", "1–2", "3–5", "6–8", "9–12", "13–20", "21+"], spread),
    "## Energy, cards and Shields, per turn", table(["Party", "Energy cards attached", "Skills used", "Basic attacks", "Hand at the end", "Energy left on characters", "Cards drawn by skills", "HP healed", "Highest Shield in a battle", "Turns with a Shield at the cap"], flow),
    "## Each battle: wins, turns", table(["Party", ...STAGE_ORDER as StageId[]], each),
  ].join("\n\n");
  if (process.env.OUT) writeFileSync(process.env.OUT, text);
  process.stdout.write(`${text}\n`);
});
