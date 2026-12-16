// What 0, 1, 2 or 3 GR cards do to a battle, and how soon different players would reach GR cards given for collecting
// 40, 80 and 120 kinds. Nothing here changes the game.
// RUNS=1000 SEED=1 pnpm sim scripts/gr.sim.ts      PART=battles or PART=players for one half; OUT=file to keep the tables.
import { writeFileSync } from "node:fs";
import { test } from "vitest";
import { CARD_RARITY } from "@/components/cards/rarity";
import { STAGE_ORDER } from "@/game/v2/data";
import type { CharacterId, StageId } from "@/game/v2/types";
import { CAMPAIGN } from "@/game/v3/campaign";
import { CLEAR_POINTS, COPY_LIMIT, OVERFLOW_POINTS, PACK, PACKS, STARTING_POINTS, openPack } from "@/game/v3/gacha";
import { at, mean, one, pct, rng, simulate, table } from "./simulate";

const RUNS = Number(process.env.RUNS ?? 1000);
const SEED = Number(process.env.SEED ?? 1);
const PART = process.env.PART;
/** The party the GR cards step into, from the last place on: SR and R cards a player has early, with strikes, heals and shields. */
const BASE: CharacterId[] = ["jonathan", "samuel", "caleb", "rahab", "miriam", "jehu"];
const GR: Record<string, CharacterId[]> = {
  "0 GR": [],
  "1: Holy Spirit": ["holySpirit"],
  "1: risen Jesus": ["jesus"],
  "1: the LORD": ["father"],
  "2: Spirit, Jesus": ["holySpirit", "jesus"],
  "2: Spirit, the LORD": ["holySpirit", "father"],
  "2: Jesus, the LORD": ["jesus", "father"],
  "3 GR": ["holySpirit", "jesus", "father"],
};
const BATTLES: StageId[] = [...STAGE_ORDER, "plot", "tempter", "disguise", "revealed"];

function battles(): string[] {
  const out: string[] = [];
  for (const size of [3, 6]) {
    const rows: (string | number)[][] = [];
    const wins: (string | number)[][] = [];
    for (const [name, gr] of Object.entries(GR)) {
      const party = [...BASE.slice(0, size - gr.length), ...gr];
      const each = BATTLES.map((stage) => simulate(() => party, [stage], Math.ceil(RUNS / 5), SEED));
      const all = each.flatMap((s) => s.turns);
      rows.push([name, pct(mean(each.map((s) => s.won / s.runs))), pct(Math.min(...each.map((s) => s.won / s.runs))), one(mean(all)), `${at(all, 0.5)} / ${at(all, 0.9)}`, pct(mean(all.map((t) => Number(t <= 2)))), pct(mean(each.flatMap((s) => s.hpLeft))), each.reduce((n, s) => n + s.lost.stalled, 0)]);
      wins.push([name, ...each.map((s) => `${pct(s.won / s.runs)} ${one(mean(s.turns))}`)]);
    }
    out.push(`## A party of ${size}: ${BASE.slice(0, size).join(", ")}; GR cards take the last places`);
    out.push(table(["Party", "Wins (13 battles)", "Worst battle", "Turns", "Median / p90", "Over by turn 2", "HP left (wins)", "Never finished"], rows));
    out.push(table(["Wins, turns", ...BATTLES], wins));
  }
  return out;
}

const MARKS = [40, 80, 120];
interface Player { packs: boolean; repeat: "round" | "last" }
const PLAYERS: Record<string, Player> = {
  "plays every stage in turn, opens packs": { packs: true, repeat: "round" },
  "repeats only the last stage, opens packs": { packs: true, repeat: "last" },
  "plays every stage in turn, never opens packs": { packs: false, repeat: "round" },
};

/** Clears until each mark is reached, GR cards not counted; Infinity when it never is. */
function journey(player: Player, random: () => number): number[] {
  const own = new Map<CharacterId, number>();
  const reached = MARKS.map(() => Infinity);
  let points = STARTING_POINTS, packs = 0;
  const add = (c: CharacterId) => {
    const have = own.get(c) ?? 0;
    if (have >= COPY_LIMIT) points += OVERFLOW_POINTS[CARD_RARITY[c]];
    else own.set(c, have + 1);
  };
  const check = (clears: number) => {
    const kinds = [...own.keys()].filter((c) => CARD_RARITY[c] !== "GR").length;
    MARKS.forEach((m, i) => kinds >= m && (reached[i] = Math.min(reached[i], clears)));
  };
  for (let clears = 0; clears <= 1000 && reached.includes(Infinity); clears++) {
    if (clears) {
      const first = clears <= CAMPAIGN.length;
      const stage = first ? CAMPAIGN[clears - 1] : player.repeat === "last" ? CAMPAIGN[CAMPAIGN.length - 1] : CAMPAIGN[(clears - 1) % CAMPAIGN.length];
      const drops = stage.drops ?? stage.pool;
      points += first ? CLEAR_POINTS.first : CLEAR_POINTS.repeat;
      add(drops[Math.floor(random() * drops.length)]);
    }
    while (player.packs && points >= PACK.cost) {
      points -= PACK.cost;
      openPack(PACKS[packs++ % PACKS.length], random).forEach(add);
    }
    check(clears);
  }
  return reached;
}

function players(): string[] {
  const rows = Object.entries(PLAYERS).flatMap(([name, player]) => {
    const runs = Array.from({ length: RUNS }, (_, i) => journey(player, rng(SEED * 1_000_003 + i)));
    return MARKS.map((mark, m) => {
      const need = runs.map((r) => r[m]);
      const done = need.filter(Number.isFinite);
      const q = (x: number) => (Number.isFinite(at(need, x)) ? at(need, x) : "never");
      return [name, mark, pct(done.length / RUNS), q(0.1), q(0.5), q(0.9)];
    });
  });
  return ["## Stage clears until a mark is reached (GR cards not counted; a clear is one whole stage)", table(["Player", "Kinds", "Get there within 1000 clears", "Fastest 10%", "Median", "Slowest 10%"], rows)];
}

test("gr", () => {
  const text = [`Runs: ${RUNS} (${Math.ceil(RUNS / 5)} for each battle and party), seed ${SEED}, tabletop energy rules, auto battle.`, ...(PART === "players" ? [] : battles()), ...(PART === "battles" ? [] : players())].join("\n\n");
  if (process.env.OUT) writeFileSync(process.env.OUT, text);
  process.stdout.write(`${text}\n`);
});
