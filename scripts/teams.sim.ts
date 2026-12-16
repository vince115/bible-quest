// Compares line-ups on every campaign stage: the ones the game picks by itself, the proposed recommendation, the lowest
// rarities and the strongest found by trying every party of 1 to 4. Nothing here changes the game.
// The game's own pick (LineupPicker in BattleV3Screen.tsx) is whoever of the last line-up this stage also lends, or else
// the whole pool; after a fresh page load the last line-up counts as David, Samuel and Jonathan.
// RUNS=1000 SEED=1 pnpm sim scripts/teams.sim.ts      STAGES=goliath,lions for some stages only; OUT=file to keep the tables.
import { writeFileSync } from "node:fs";
import { test } from "vitest";
import { CARD_RARITY } from "@/components/cards/rarity";
import { DEFAULT_LINEUP } from "@/game/v2/data";
import type { CharacterId, StageId } from "@/game/v2/types";
import { CAMPAIGN } from "@/game/v3/campaign";
import { at, mean, one, pct, simulate, table, type Summary } from "./simulate";

const RUNS = Number(process.env.RUNS ?? 1000);
const SEED = Number(process.env.SEED ?? 1);
const STAGES = process.env.STAGES?.split(",");

/** Proposals for docs/alpha/teams.md; the game does not read these. */
const TEAMS: Record<string, Record<string, CharacterId[]>> = {
  eden: { recommended: ["adam", "eve", "seth"], "low rarity": ["seth", "enoch", "abel"], strategic: ["adam", "eve", "abel", "seth"] },
  ark: { recommended: ["noah", "enoch", "seth"], "low rarity": ["seth", "enoch", "abel"], strategic: ["noah", "adam", "cain"] },
  redSea: { recommended: ["moses", "aaron", "miriam"], "low rarity": ["miriam", "jochebed", "zipporah"], strategic: ["moses", "aaron", "joshua"] },
  jericho: { recommended: ["joshua", "rahab", "caleb"], "low rarity": ["rahab", "miriam", "achan"], strategic: ["joshua", "caleb", "aaron"] },
  goliath: { recommended: ["david", "jonathan", "samuel"], "low rarity": ["samuel", "abigail", "michal"], strategic: ["david", "jonathan", "abigail"] },
  carmel: { recommended: ["elijah", "elisha", "jehu"], "low rarity": ["jehu", "zarephath", "shunammite"], strategic: ["elijah", "elisha", "naaman"] },
  lions: { recommended: ["daniel", "threeFriends", "nebuchadnezzar"], "low rarity": ["haman", "nehemiah", "nebuchadnezzar"], strategic: ["daniel", "nebuchadnezzar", "esther"] },
  temptation: { recommended: ["jesusUR", "holySpirit", "peter"], "story pair": ["jesusUR", "holySpirit"], "low rarity": ["peter", "johnApostle", "satanDisguised"], strategic: ["jesusUR", "holySpirit", "satan"] },
  gerasa: { recommended: ["jesusUR", "peter", "legionFreed"], "low rarity": ["simonZealot", "jamesZeb", "legionFreed"], strategic: ["jesusUR", "peter", "johnApostle"] },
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

/** Who the game fields when the stages are played one after another and nothing is changed. */
const carried: Record<string, CharacterId[]> = {};
let last: CharacterId[] = DEFAULT_LINEUP;
const picks = (pool: CharacterId[], before: CharacterId[]) => {
  const kept = before.filter((id) => pool.includes(id));
  return kept.length ? kept : pool.slice(0, 6);
};
for (const stage of CAMPAIGN) carried[stage.id] = last = picks(stage.pool, last);

test("teams", () => {
  const rows: (string | number)[][] = [];
  const turns: string[][] = [];
  for (const stage of CAMPAIGN.filter((s) => !STAGES || STAGES.includes(s.id))) {
    const battles = [stage.before, stage.battle].filter((x): x is StageId => !!x);
    const fresh = picks(stage.pool, DEFAULT_LINEUP);
    const same = [...fresh].sort().join() === [...carried[stage.id]].sort().join();
    const teams = { "today, page just opened": fresh, ...(same ? {} : { "today, coming from the stage before": carried[stage.id] }), ...TEAMS[stage.id] };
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
