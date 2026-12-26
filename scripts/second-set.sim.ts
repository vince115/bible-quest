// The second set of small cards (BQ-194 to BQ-212) in the last seat of each battle's recommended party, against the
// older cards of the same rarity in that seat. RUNS=30 SEED=1 GROUPS=1/4 pnpm sim scripts/second-set.sim.ts; the GROUPS
// parts can run at the same time. PART=friends plays each card with the people of its own story instead.
import { appendFileSync } from "node:fs";
import { test } from "vitest";
import { CARD_RARITY } from "@/components/cards/rarity";
import { personOf } from "@/game/v2/data";
import type { BaseCharacterId, CharacterId } from "@/game/v2/types";
import { CAMPAIGN } from "@/game/v3/campaign";
import { COLLECTIBLE } from "@/game/v3/gacha";
import { mean, one, pct, simulate } from "./simulate";

const RUNS = Number(process.env.RUNS ?? 30);
const SEED = Number(process.env.SEED ?? 1);
const [SHARE, SHARES] = (process.env.GROUPS ?? "1/1").split("/").map(Number);
const SECOND: CharacterId[] = ["jabal", "jubal", "abrahamServant", "cupbearer", "shamgar", "purah", "reaper", "armourBearer", "fourLepers", "baruch", "ebedMelech", "danielSteward", "wallBuilder", "canaServant", "hemWoman", "pilateWife", "tombGuard", "eutychus", "paulNephew"];
/** Each with friends, and the same friends with someone of the same rarity instead (null: a random older card). */
const FRIENDS: [CharacterId, ...CharacterId[]][] = [
  ["abrahamServant", "abraham", "rebekah"], ["cupbearer", "joseph"], ["purah", "gideon", "gideonWarrior"], ["reaper", "ruth", "boaz"], ["armourBearer", "jonathan"],
  ["armourBearer", "jonathan", "david"], ["baruch", "jeremiah"], ["baruch", "jeremiah", "ebedMelech"], ["danielSteward", "daniel", "threeFriends"], ["wallBuilder", "nehemiah"],
  ["canaServant", "jesusUR", "mary"], ["hemWoman", "jesusUR"], ["eutychus", "paul", "paulNephew"], ["shamgar", "david", "deborah"], ["pilateWife", "jesus"],
];
/** The stages that end in a battle. */
const STAGES = CAMPAIGN.flatMap((st) => (st.battle ? [{ ...st, battle: st.battle }] : []));
const person = (id: CharacterId) => personOf(id as BaseCharacterId);
const say = (row: string) => { if (process.env.OUT) appendFileSync(process.env.OUT, `${row}\n`); process.stdout.write(`${row}\n`); };
const older = (rarity: string) => COLLECTIBLE.filter((id) => CARD_RARITY[id] === rarity && !SECOND.includes(id));

test("second set", () => {
  if (process.env.PART === "friends") {
    FRIENDS.filter((_, i) => i % SHARES === SHARE - 1).forEach(([card, ...friends]) => {
      const others = older(CARD_RARITY[card]).filter((id) => !friends.some((f) => person(f) === person(id)));
      const play = (party: (random: () => number) => CharacterId[]) => STAGES.map((st) => simulate(party, [st.battle], RUNS, SEED));
      const [a, b] = [play(() => [...friends, card]), play((random) => [...friends, others[Math.floor(random() * others.length)]])];
      const wins = (r: typeof a) => pct(mean(r.map((x) => x.won / RUNS)));
      say(`| ${[...friends, card].join(" + ")} | ${wins(a)} | ${wins(b)} | ${one(mean(a.flatMap((x) => x.turns)))} / ${one(mean(b.flatMap((x) => x.turns)))} |`);
    });
    return;
  }
  const all = [...SECOND, ...older("N"), ...older("R")];
  all.filter((_, i) => i % SHARES === SHARE - 1).forEach((id) => {
    const each = STAGES.map((st) => {
      const seats = st.recommended.filter((x) => person(x) !== person(id));
      return simulate(() => [...seats.slice(0, st.recommended.length - 1), id], [st.battle], RUNS, SEED);
    });
    say(`| ${CARD_RARITY[id]} | ${SECOND.includes(id) ? "new" : "old"} | ${id} | ${(mean(each.map((r) => r.won / RUNS)) * 100).toFixed(1)} | ${one(mean(each.flatMap((r) => r.turns)))} | ${pct(mean(each.flatMap((r) => r.hpLeft)))} |`);
  });
});
