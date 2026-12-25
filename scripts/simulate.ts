// Plays a battle with the auto battle, for the simulations in this folder. Nothing here is part of the game.
import { evenBoardAutoAction, nextBoardAutoAction, type BoardAutoAction } from "@/game/v3/auto";
import { basicAttackOnBoard, castOnBoard, createBoard, drawOnBoard, moveTo, nextRoundBoard, playCardOnBoard, resolveBoard, startNextBoardTurn, type Board } from "@/game/v3/engine";
import { bossOf, enemyMaxHp, isAlive } from "@/game/v2/engine";
import { DECK_V2, MAX_HP } from "@/game/v2/data";
import type { CardId, CharacterId, StageId } from "@/game/v2/types";

export const MAX_TURNS = 60;
// Auto battle at 1x (game/v3/store.ts): 1.5 s after every play, 2.2 s for the enemy, 1.5 s before the next turn's first play.
export const STEP = 1.5;
export const TURN = 3.7;

/** Chance that repeats: the same seed plays the same battle. */
export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What was done in a battle: how often each skill was used, each card attached, and the free basic attack made. */
export interface Used { skills: Record<string, number>; cards: Record<string, number>; basics: number }

/** A plan to try instead of the game's auto battle: it may change what the auto battle without saving was about to do. */
export type Player = (b: Board, auto: BoardAutoAction) => BoardAutoAction;

export function play(start: Board, random: () => number, player?: Player) {
  let b = start;
  let plays = 0;
  let firstFall: number | null = null;
  const used: Used = { skills: {}, cards: {}, basics: 0 };
  for (let guard = 0; guard < 5000 && b.battle.result === "ongoing" && b.battle.turn <= MAX_TURNS; guard++) {
    const a = player ? player(b, evenBoardAutoAction(b)) : nextBoardAutoAction(b);
    if (a.type === "end") {
      const turn = b.battle.turn;
      b = resolveBoard(b, random);
      if (firstFall === null && b.lineup.some((id) => !isAlive(b.battle, id))) firstFall = turn;
      if (b.battle.result === "ongoing") b = startNextBoardTurn(b, random);
      continue;
    }
    plays++;
    if (a.type === "cast") used.skills[a.skill] = (used.skills[a.skill] ?? 0) + 1;
    if (a.type === "basic") used.basics++;
    if (a.type === "play") {
      const card = b.battle.hand.find((c) => c.uid === a.uid)!.card;
      used.cards[card] = (used.cards[card] ?? 0) + 1;
    }
    b =
      a.type === "draw" ? drawOnBoard(b)
      : a.type === "play" ? playCardOnBoard(b, a.uid, a.target)
      : a.type === "move" ? moveTo(b, a.id, a.to)
      : a.type === "basic" ? basicAttackOnBoard(b, a.who, a.target)
      : castOnBoard(b, a.skill, a.target, random);
  }
  return { board: b, plays, used, firstFall };
}

/** Lets battles from here on use another energy deck; returns a way back. The game itself keeps its one deck. */
export function swapDeck(deck: CardId[]) {
  const before = [...DECK_V2];
  DECK_V2.splice(0, DECK_V2.length, ...deck);
  return () => void DECK_V2.splice(0, DECK_V2.length, ...before);
}

export interface Summary {
  won: number; runs: number; turns: number[]; seconds: number[]; hpLeft: number[]; fallen: number[];
  /** Why battles were lost: overrun early, worn down late, or never finished. */
  lost: { early: number; late: number; stalled: number };
  /** The boss HP still left in lost battles (share). */
  bossLeft: number[];
  used: Used;
}

/** Plays `battles` one after another with the same party, `runs` times; the same `seed` gives every party the same chances. */
export function simulate(party: (random: () => number) => CharacterId[], battles: StageId[], runs: number, seed: number, player?: Player): Summary {
  const out: Summary = { won: 0, runs, turns: [], seconds: [], hpLeft: [], fallen: [], lost: { early: 0, late: 0, stalled: 0 }, bossLeft: [], used: { skills: {}, cards: {}, basics: 0 } };
  const real = Math.random;
  for (let run = 0; run < runs; run++) {
    const random = rng(seed * 1_000_003 + run);
    Math.random = random; // anything the engine rolls without being handed a generator
    let board = createBoard(party(random), undefined, random, battles[0], "table");
    let turns = 0, plays = 0;
    for (let i = 0; i < battles.length; i++) {
      if (i) board = nextRoundBoard(board, battles[i], random);
      const done = play(board, random, player);
      board = done.board;
      turns += board.battle.turn;
      plays += done.plays;
      out.used.basics += done.used.basics;
      for (const k of ["skills", "cards"] as const) for (const [id, n] of Object.entries(done.used[k])) out.used[k][id] = (out.used[k][id] ?? 0) + n;
      if (board.battle.result !== "victory") break;
    }
    const s = board.battle;
    out.turns.push(turns);
    out.seconds.push(plays * STEP + turns * TURN);
    if (s.result === "victory") {
      out.won++;
      out.hpLeft.push(board.lineup.reduce((n, id) => n + Math.max(0, s.party[id].hp), 0) / board.lineup.reduce((n, id) => n + MAX_HP[id], 0));
      out.fallen.push(board.lineup.filter((id) => !isAlive(s, id)).length);
    } else {
      out.lost[s.result === "ongoing" ? "stalled" : s.turn <= 6 ? "early" : "late"]++;
      out.bossLeft.push(Math.max(0, s.enemies[bossOf(s)].hp) / enemyMaxHp(s, bossOf(s)));
    }
  }
  Math.random = real;
  return out;
}

export const mean = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN);
export const at = (l: number[], q: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(q * l.length))];
export const pct = (n: number) => (Number.isNaN(n) ? "–" : `${Math.round(n * 100)}%`);
export const one = (n: number) => (Number.isNaN(n) ? "–" : n.toFixed(1));
export const table = (head: string[], rows: (string | number)[][]) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
