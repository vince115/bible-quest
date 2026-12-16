// Plays every campaign battle with the auto battle, by the rules players play (the tabletop energy rules), and prints how
// each one goes. RUNS=2000 pnpm sim scripts/balance.sim.ts for more runs; SEED=n for other chances; STAGES=goliath,lions for
// some stages only; HP=goliath=240,lion=140 to see what other boss HP would do (nothing is changed in the game).
import { writeFileSync } from "node:fs";
import { test } from "vitest";
import { CARDS_V2, DECK_V2, CHARACTER_SKILLS, ENEMY_HP, MAX_HP, SKILLS, personOf, tableKind } from "@/game/v2/data";
import { isAlive } from "@/game/v2/engine";
import type { BaseCharacterId, CardId, CharacterId, EnemyId, StageId } from "@/game/v2/types";
import { nextBoardAutoAction } from "@/game/v3/auto";
import { CAMPAIGN } from "@/game/v3/campaign";
import { basicAttackOnBoard, castOnBoard, createBoard, drawOnBoard, moveTo, nextRoundBoard, playCardOnBoard, resolveBoard, startNextBoardTurn, type Board } from "@/game/v3/engine";

const RUNS = Number(process.env.RUNS ?? 1000);
const SEED = Number(process.env.SEED ?? 1);
const STAGES = process.env.STAGES?.split(",");
const MAX_TURNS = 60;
for (const change of process.env.HP?.split(",") ?? []) {
  const [enemy, hp] = change.split("=");
  ENEMY_HP[enemy as EnemyId] = Number(hp);
}
// DECK=courage:2,faithSubstance:4 swaps in another energy deck (card id: copies).
if (process.env.DECK) DECK_V2.splice(0, DECK_V2.length, ...process.env.DECK.split(",").flatMap((part) => {
  const [card, copies] = part.split(":");
  if (!(card in CARDS_V2)) throw new Error(`No such card: ${card}`);
  return Array<CardId>(Number(copies)).fill(card as CardId);
}));
// Auto battle at 1x (game/v3/store.ts): 1.5 s after every play, 2.2 s for the enemy, 1.5 s before the next turn's first play.
const STEP = 1.5;
const TURN = 3.7;

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function play(start: Board, random: () => number) {
  let b = start;
  let plays = 0;
  for (let guard = 0; guard < 5000 && b.battle.result === "ongoing" && b.battle.turn <= MAX_TURNS; guard++) {
    const a = nextBoardAutoAction(b);
    if (a.type === "end") {
      b = resolveBoard(b, random);
      if (b.battle.result === "ongoing") b = startNextBoardTurn(b, random);
      continue;
    }
    plays++;
    b =
      a.type === "draw" ? drawOnBoard(b)
      : a.type === "play" ? playCardOnBoard(b, a.uid, a.target)
      : a.type === "move" ? moveTo(b, a.id, a.to)
      : a.type === "basic" ? basicAttackOnBoard(b, a.who, a.target)
      : castOnBoard(b, a.skill, a.target, random);
  }
  return { board: b, plays };
}

interface Tally { entered: number; won: number; stalled: number; turns: number[]; seconds: number[]; hpLeft: number[]; fallen: number[] }
const tally = (): Tally => ({ entered: 0, won: 0, stalled: 0, turns: [], seconds: [], hpLeft: [], fallen: [] });
const mean = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN);
const at = (l: number[], q: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(q * l.length))];

function record(t: Tally, b: Board, plays: number) {
  const s = b.battle;
  t.entered++;
  if (s.result === "victory") t.won++;
  if (s.result === "ongoing") t.stalled++;
  t.turns.push(s.turn);
  t.seconds.push(plays * STEP + s.turn * TURN);
  if (s.result === "victory") {
    t.hpLeft.push(b.lineup.reduce((n, id) => n + Math.max(0, s.party[id].hp), 0) / b.lineup.reduce((n, id) => n + MAX_HP[id], 0));
    t.fallen.push(b.lineup.filter((id) => !isAlive(s, id)).length);
  }
}

const PARTIES: Record<string, (pool: CharacterId[], random: () => number) => CharacterId[]> = {
  "preset 3": (pool) => pool.slice(0, 3),
  "random 3": (pool, random) => onePerPerson(shuffled(pool, random)).slice(0, 3),
  "random 4": (pool, random) => onePerPerson(shuffled(pool, random)).slice(0, 4),
  // What a stage offers at first: its whole pool, one card per person.
  "whole pool": (pool) => onePerPerson(pool),
};
const onePerPerson = (ids: CharacterId[]) => ids.filter((id, i) => ids.findIndex((x) => personOf(x as BaseCharacterId) === personOf(id as BaseCharacterId)) === i);
function shuffled<T>(list: T[], random: () => number): T[] {
  const l = [...list];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

const pct = (n: number) => (Number.isNaN(n) ? "–" : `${Math.round(n * 100)}%`);
const one = (n: number) => (Number.isNaN(n) ? "–" : n.toFixed(1));

test("balance", () => {
  const rows: string[] = [];
  const stageRows: string[] = [];
  for (const [party, choose] of Object.entries(PARTIES)) {
    for (const stage of CAMPAIGN.filter((s) => !STAGES || STAGES.includes(s.id))) {
      const battles = [stage.before, stage.battle, stage.hell].filter((x): x is StageId => !!x);
      const tallies = battles.map(tally);
      let cleared = 0;
      const total = { turns: [] as number[], seconds: [] as number[] };
      for (let run = 0; run < RUNS; run++) {
        const random = rng(SEED * 1_000_003 + run);
        Math.random = random; // anything the engine rolls without being handed a generator
        let board = createBoard(choose(stage.pool, random), undefined, random, battles[0], "table");
        let turns = 0;
        let seconds = 0;
        for (let i = 0; i < battles.length; i++) {
          if (i) board = nextRoundBoard(board, battles[i], random);
          const done = play(board, random);
          board = done.board;
          record(tallies[i], board, done.plays);
          if (battles[i] !== stage.hell) {
            turns += board.battle.turn;
            seconds += done.plays * STEP + board.battle.turn * TURN;
          }
          if (battles[i] === stage.battle && board.battle.result === "victory") {
            cleared++;
            total.turns.push(turns);
            total.seconds.push(seconds);
          }
          if (board.battle.result !== "victory") break;
        }
      }
      battles.forEach((battle, i) => {
        const t = tallies[i];
        rows.push(`| ${party} | ${stage.id} | ${battle}${battle === stage.hell ? " (hell)" : ""} | ${t.entered} | ${pct(t.won / t.entered)} | ${one(mean(t.turns))} | ${at(t.turns, 0.9)} | ${Math.round(mean(t.seconds))} | ${pct(mean(t.hpLeft))} | ${one(mean(t.fallen))} | ${pct(t.stalled / t.entered)} |`);
      });
      stageRows.push(`| ${party} | ${stage.id} | ${pct(cleared / RUNS)} | ${one(mean(total.turns))} | ${Math.round(mean(total.seconds))} |`);
    }
  }
  // What each stage's pool asks of the deck, against what the one standard deck holds.
  const supply = { attack: 0, guard: 0, faith: 0 } as Record<string, number>;
  for (const id of DECK_V2) supply[CARDS_V2[id].energy] += CARDS_V2[id].amount;
  const deckRows = CAMPAIGN.map((stage) => {
    const need: Record<string, number> = { attack: 0, guard: 0, faith: 0 };
    const skills: Record<string, number> = { attack: 0, guard: 0, faith: 0 };
    for (const id of stage.pool) for (const sk of CHARACTER_SKILLS[id]) {
      need[tableKind(sk)] += SKILLS[sk].cost;
      skills[tableKind(sk)]++;
    }
    const sum = need.attack + need.guard + need.faith;
    return `| ${stage.id} | ${["attack", "guard", "faith"].map((k) => `${skills[k]} skills, ${pct(need[k] / sum)}`).join(" | ")} |`;
  });
  const total = supply.attack + supply.guard + supply.faith;
  const out = [
    `Runs per row: ${RUNS}, seed ${SEED}, tabletop rules, auto battle.`, "",
    "| Party | Stage | Battle | Entered | Win | Turns | Turns p90 | Seconds at 1x | HP left on a win | Fallen on a win | Unfinished after 60 turns |", "|---|---|---|---|---|---|---|---|---|---|---|", ...rows, "",
    "| Party | Stage | Cleared | Turns (all rounds) | Seconds at 1x |", "|---|---|---|---|---|", ...stageRows, "",
    "| Stage | Red (attack) | Green (guard) | Blue (faith) |", "|---|---|---|---|", `| the standard deck | ${pct(supply.attack / total)} | ${pct(supply.guard / total)} | ${pct(supply.faith / total)} |`, ...deckRows,
  ].join("\n");
  if (process.env.OUT) writeFileSync(process.env.OUT, out);
  process.stdout.write(`${out}\n`);
});
