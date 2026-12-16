// Tries other 15-card energy decks for one stage against the shared deck, with the cards the game already has. The game
// itself keeps its one deck: the swap lasts only while this runs.
// STAGE=redSea RUNS=1000 SEED=1 pnpm sim scripts/deck.sim.ts      OUT=file to keep the tables.
import { writeFileSync } from "node:fs";
import { test } from "vitest";
import { CARDS_V2, DECK_V2 } from "@/game/v2/data";
import { cardsOf } from "@/game/v2/engine";
import type { CardId, CharacterId, StageId } from "@/game/v2/types";
import { CAMPAIGN } from "@/game/v3/campaign";
import { playCardOnBoard } from "@/game/v3/engine";
import { at, mean, one, pct, simulate, swapDeck, table, type Player, type Used } from "./simulate";

const RUNS = Number(process.env.RUNS ?? 1000);
const SEED = Number(process.env.SEED ?? 1);
const STAGE = process.env.STAGE ?? "redSea";
type Deck = Partial<Record<CardId, number>>;
const shared = DECK_V2.reduce<Deck>((d, c) => ({ ...d, [c]: (d[c] ?? 0) + 1 }), {});
/** Trials for the Red Sea. Exodus 14 is about standing still, trusting and being carried: more Faith and Guard, few strikes. */
const DECKS: Record<string, Deck> = {
  "shared (today)": shared,
  "A: one strike for Exodus 14:14": { ...shared, stones: 2, fightForYou: 2 },
  "B: stand firm": { fightForYou: 2, assurance: 2, allThings: 1, delivered: 1, stones: 2, trains: 2, shepherd: 1, wings: 1, threefoldCord: 1, bestrong: 1, renewed: 1 },
  "C: faith first": { fightForYou: 3, assurance: 3, allThings: 1, delivered: 1, stones: 2, trains: 1, wings: 1, shepherd: 1, bestrong: 1, renewed: 1 },
  "D: carried on eagles' wings": { fightForYou: 2, assurance: 1, allThings: 1, delivered: 1, stones: 2, trains: 1, wings: 2, shepherd: 1, threefoldCord: 1, bestrong: 2, renewed: 1 },
};
const PARTIES: Record<string, CharacterId[]> = {
  "Moses, Aaron, Miriam": ["moses", "aaron", "miriam"],
  "Moses, Aaron, Joshua": ["moses", "aaron", "joshua"],
  "Moses, Miriam, Jochebed, Zipporah": ["moses", "miriam", "jochebed", "zipporah"],
  "Joshua, Miriam, Zipporah (no Moses)": ["joshua", "miriam", "zipporah"],
  "Aaron, Miriam, Joshua (no Moses)": ["aaron", "miriam", "joshua"],
  "Miriam, Jochebed, Zipporah (low)": ["miriam", "jochebed", "zipporah"],
};

/** A player with the story in mind: Faith goes to Moses until he can part the sea; the rest is left to the auto battle. */
const partTheSea: Player = (b, auto) => {
  if (auto.type !== "play" || !b.lineup.includes("moses") || cardsOf(b.battle, "moses").blue.reduce((n, v) => n + v, 0) >= 3) return auto;
  const faith = b.battle.hand.filter((c) => CARDS_V2[c.card].energy === "faith").sort((x, y) => CARDS_V2[y.card].amount - CARDS_V2[x.card].amount);
  const card = faith.find((c) => playCardOnBoard(b, c.uid, "moses") !== b);
  return card ? { type: "play", uid: card.uid, target: "moses" } : auto;
};

/** How evenly the actions are shared out: 0 is always the same one, 1 is all of them equally often. */
const variety = (counts: number[]) => {
  const sum = counts.reduce((a, b) => a + b, 0);
  return counts.length < 2 ? 0 : -counts.reduce((n, c) => n + (c ? (c / sum) * Math.log(c / sum) : 0), 0) / Math.log(counts.length);
};

test("deck", () => {
  const stage = CAMPAIGN.find((s) => s.id === STAGE)!;
  const battles = [stage.before, stage.battle].filter((x): x is StageId => !!x);
  const results: (string | number)[][] = [];
  const cards: (string | number)[][] = [];
  const skills: (string | number)[][] = [];
  const SKILLS = ["sea", "handsUp", "blessing", "breastplate", "timbrel", "song"];
  const plan: (string | number)[][] = [];
  for (const [deck, list] of Object.entries(DECKS)) {
    const full = Object.entries(list).flatMap(([c, n]) => Array<CardId>(n).fill(c as CardId));
    if (full.length !== DECK_V2.length) throw new Error(`${deck} has ${full.length} cards`);
    const total: Used = { skills: {}, cards: {}, basics: 0 };
    let battlesPlayed = 0;
    const back = swapDeck(full);
    for (const [name, party] of Object.entries(PARTIES)) {
      const s = simulate(() => party, battles, RUNS, SEED);
      battlesPlayed += RUNS;
      total.basics += s.used.basics;
      for (const k of ["skills", "cards"] as const) for (const [id, n] of Object.entries(s.used[k])) total[k][id] = (total[k][id] ?? 0) + n;
      const acts = [s.used.basics, ...Object.values(s.used.skills)];
      const strikes = acts.reduce((a, b) => a + b, 0);
      results.push([deck, name, pct(s.won / RUNS), one(mean(s.turns)), `${at(s.turns, 0.5)} / ${at(s.turns, 0.9)}`, pct(mean(s.hpLeft)), one(mean(s.fallen)), pct(s.used.basics / strikes), variety(acts).toFixed(2)]);
      if (name === "Moses, Aaron, Miriam") skills.push([deck, ...SKILLS.map((k) => ((s.used.skills[k] ?? 0) / RUNS).toFixed(2)), (s.used.basics / RUNS).toFixed(2)]);
    }
    for (const name of ["Moses, Aaron, Miriam", "Moses, Miriam, Jochebed, Zipporah"]) {
      const s = simulate(() => PARTIES[name], battles, RUNS, SEED, partTheSea);
      const acts = [s.used.basics, ...Object.values(s.used.skills)];
      plan.push([deck, name, pct(s.won / RUNS), one(mean(s.turns)), `${at(s.turns, 0.5)} / ${at(s.turns, 0.9)}`, pct(mean(s.hpLeft)), ((s.used.skills.sea ?? 0) / RUNS).toFixed(2), variety(acts).toFixed(2)]);
    }
    back();
    const energy = (k: string) => full.filter((c) => CARDS_V2[c].energy === k).length;
    cards.push([deck, `${energy("faith")} / ${energy("attack")} / ${energy("guard")}`, full.reduce((n, c) => n + CARDS_V2[c].amount, 0), ...Object.keys(CARDS_V2).filter((c) => c in shared).map((c) => `${list[c as CardId] ?? 0}→${((total.cards[c] ?? 0) / battlesPlayed).toFixed(2)}`)]);
  }
  const text = [
    `Stage ${STAGE}. Runs: ${RUNS} for each line, seed ${SEED}, tabletop energy rules, auto battle.`,
    table(["Deck", "Party", "Wins", "Turns", "Median / p90", "HP left (wins)", "Fallen (wins)", "Basic attacks", "Variety"], results),
    "## Copies in the deck → times attached per battle, all parties",
    table(["Deck", "Faith / Attack / Guard", "Energy", ...Object.keys(CARDS_V2).filter((c) => c in shared)], cards),
    "## Skills used per battle, Moses with Aaron and Miriam",
    table(["Deck", ...SKILLS, "basic attack"], skills),
    "## The same decks when Faith goes to Moses first",
    table(["Deck", "Party", "Wins", "Turns", "Median / p90", "HP left (wins)", "Sea parted per battle", "Variety"], plan),
  ].join("\n\n");
  if (process.env.OUT) writeFileSync(process.env.OUT, text);
  process.stdout.write(`${text}\n`);
});
