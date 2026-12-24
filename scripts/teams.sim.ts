// Compares line-ups on every campaign stage: the one the game recommends (game/v3/campaign.ts), the whole pool, the lowest
// rarities and the strongest found by trying every party of 1 to 4. Nothing here changes the game.
// RUNS=1000 SEED=1 pnpm sim scripts/teams.sim.ts      STAGES=goliath,lions for some stages only; OUT=file to keep the tables.
import { writeFileSync } from "node:fs";
import { test } from "vitest";
import { CARD_RARITY } from "@/components/cards/rarity";
import type { CharacterId, StageId } from "@/game/v2/types";
import { CAMPAIGN } from "@/game/v3/campaign";
import { at, mean, one, pct, simulate, table, type Summary } from "./simulate";

const RUNS = Number(process.env.RUNS ?? 1000);
const SEED = Number(process.env.SEED ?? 1);
const STAGES = process.env.STAGES?.split(",");

/** Other parties to compare with (docs/alpha/lineups.md); the game does not read these. */
const TEAMS: Record<string, Record<string, CharacterId[]>> = {
  eden: { "low rarity": ["seth", "enoch", "abel"], strategic: ["adam", "eve", "abel", "seth"] },
  ark: { "low rarity": ["seth", "enoch", "abel"], strategic: ["noah", "adam", "cain"] },
  redSea: { "low rarity": ["miriam", "jochebed", "zipporah"], strategic: ["moses", "aaron", "joshua"] },
  jericho: { "low rarity": ["rahab", "miriam", "achan"], strategic: ["joshua", "caleb", "aaron"] },
  goliath: { "low rarity": ["samuel", "abigail", "michal"], strategic: ["david", "jonathan", "abigail"] },
  carmel: { "low rarity": ["jehu", "zarephath", "shunammite"], strategic: ["elijah", "elisha", "naaman"] },
  lions: { "low rarity": ["haman", "nehemiah", "nebuchadnezzar"], strategic: ["daniel", "nebuchadnezzar", "esther"] },
  temptation: { "with Peter": ["jesusUR", "holySpirit", "peter"], "low rarity": ["peter", "johnApostle", "satanDisguised"], strategic: ["jesusUR", "holySpirit", "satan"] },
  gerasa: { "low rarity": ["simonZealot", "jamesZeb", "legionFreed"], strategic: ["jesusUR", "peter", "johnApostle"] },
};

/** How many battles took so many turns: "4:120 5:600 6:280". */
const spread = (turns: number[]) => {
  const count = new Map<number, number>();
  for (const t of turns) count.set(t, (count.get(t) ?? 0) + 1);
  return [...count].sort((a, b) => a[0] - b[0]).map(([t, n]) => `${t}:${n}`).join(" ");
};
const why = (s: Summary) => {
  const lost = s.runs - s.won;
  if (!lost) return "–";
  return `${[["overrun by turn 6", s.lost.early], ["worn down", s.lost.late], ["never finished", s.lost.stalled]].filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(", ")}; boss had ${pct(mean(s.bossLeft))} HP left`;
};

test("teams", () => {
  const rows: (string | number)[][] = [];
  const turns: string[][] = [];
  for (const stage of CAMPAIGN.filter((s) => !STAGES || STAGES.includes(s.id))) {
    const battles = [stage.before, stage.battle].filter((x): x is StageId => !!x);
    const teams = { recommended: stage.recommended, "whole pool": stage.pool, ...TEAMS[stage.id] };
    for (const [road, list] of [[stage.id, battles], ...(stage.hell ? [[`${stage.id} + hell`, [...battles, stage.hell]]] : [])] as [string, StageId[]][]) {
      for (const [name, party] of Object.entries(teams)) {
        const s = simulate(() => party, list, RUNS, SEED);
        rows.push([road, name, party.map((c) => `${c} ${CARD_RARITY[c]}`).join(", "), pct(s.won / s.runs), one(mean(s.turns)), `${at(s.turns, 0.5)} / ${at(s.turns, 0.9)}`, pct(mean(s.hpLeft)), one(mean(s.fallen)), why(s)]);
        turns.push([road, name, spread(s.turns)]);
      }
    }
  }
  const text = [
    `Runs: ${RUNS} for each line, seed ${SEED}, tabletop energy rules, auto battle on both sides.`,
    table(["Stage", "Line-up", "Cards", "Wins", "Turns", "Median / p90", "HP left (wins)", "Fallen (wins)", "Why lost"], rows),
    "## Battles that took so many turns (turns:battles)",
    table(["Stage", "Line-up", "Turns"], turns),
  ].join("\n\n");
  if (process.env.OUT) writeFileSync(process.env.OUT, text);
  process.stdout.write(`${text}\n`);
});
