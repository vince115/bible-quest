// What a player gets from clears and packs: rarities in each pack, how fast a collection fills, and what rarity weights
// for stage drops would change. Nothing here changes the game. RUNS=5000 pnpm sim scripts/economy.sim.ts
import { writeFileSync } from "node:fs";
import { test } from "vitest";
import { CARD_RARITY, type Rarity } from "@/components/cards/rarity";
import type { CharacterId } from "@/game/v2/types";
import { CAMPAIGN } from "@/game/v3/campaign";
import { CLEAR_POINTS, COLLECTIBLE, COPY_LIMIT, OVERFLOW_POINTS, PACK, PACKS, STARTING_POINTS, openPack, packCards } from "@/game/v3/gacha";

const RUNS = Number(process.env.RUNS ?? 1000);
const TIERS: Rarity[] = ["N", "R", "SR", "SSR", "UR", "GR"];
/** Weights tried for drops, per card of a tier (equal is the game today). */
const WEIGHTS: Record<string, Record<Rarity, number>> = {
  equal: { N: 1, R: 1, SR: 1, SSR: 1, UR: 1, GR: 1 },
  gentle: { N: 6, R: 5, SR: 4, SSR: 2, UR: 1, GR: 1 },
  steep: { N: 50, R: 30, SR: 14, SSR: 5, UR: 1, GR: 1 },
};

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const at = (l: number[], q: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(q * l.length))];
const table = (head: string[], rows: (string | number)[][]) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");

test("economy", () => {
  const out: string[] = [`Runs: ${RUNS}`];

  out.push("## Cards in each pack, and what it gives (share of packs with at least one)");
  out.push(table(["Pack", ...TIERS.slice(0, 5), "SSR+ in a pack", "UR in a pack", "Chance of one given UR"], PACKS.map((p) => {
    const cards = packCards(p);
    const n = (r: Rarity) => cards.filter((c) => CARD_RARITY[c] === r).length;
    let high = 0, ur = 0;
    for (let i = 0; i < RUNS * 5; i++) {
      const got = openPack(p).map((c) => CARD_RARITY[c]);
      if (got.some((r) => r === "SSR" || r === "UR")) high++;
      if (got.includes("UR")) ur++;
    }
    return [p.id, ...TIERS.slice(0, 5).map(n), pct(high / RUNS / 5), pct(ur / RUNS / 5), n("UR") ? pct(ur / RUNS / 5 / n("UR")) : "–"];
  })));

  out.push("## Collection after so many packs (spread evenly over the kinds; overflow points buy more packs)");
  const marks = [10, 25, 50, 100, 200, 400];
  const seen = marks.map(() => ({ kinds: [] as number[], ur: [] as number[], bonus: [] as number[] }));
  for (let run = 0; run < RUNS; run++) {
    const own = new Map<CharacterId, number>();
    let points = 0;
    let free = 0;
    for (let paid = 1, next = 0; paid <= marks[marks.length - 1]; paid++) {
      for (let open = 1; open > 0; open--) {
        for (const c of openPack(PACKS[next++ % PACKS.length])) {
          const have = own.get(c) ?? 0;
          if (have >= COPY_LIMIT) points += OVERFLOW_POINTS[CARD_RARITY[c]];
          else own.set(c, have + 1);
        }
        if (points >= PACK.cost) {
          points -= PACK.cost;
          open++;
          free++;
        }
      }
      const m = marks.indexOf(paid);
      if (m < 0) continue;
      seen[m].kinds.push(own.size);
      seen[m].ur.push([...own.keys()].filter((c) => CARD_RARITY[c] === "UR").length);
      seen[m].bonus.push(free);
    }
  }
  const firstClears = STARTING_POINTS + CAMPAIGN.length * CLEAR_POINTS.first;
  const clearsFor = (packs: number) => (packs * PACK.cost <= firstClears ? "first clears" : `${CAMPAIGN.length} first + ${Math.ceil((packs * PACK.cost - firstClears) / CLEAR_POINTS.repeat)} repeat`);
  out.push(table(["Packs paid", "Clears that pay for them", `Kinds of ${COLLECTIBLE.length}`, "UR kinds", "Packs from overflow"], marks.map((m, i) => [m, clearsFor(m), mean(seen[i].kinds).toFixed(0), mean(seen[i].ur).toFixed(1), mean(seen[i].bonus).toFixed(1)])));

  out.push("## Stage drops: the chance of each tier, and clears until every card of the list has dropped (average / 90th percentile)");
  for (const [name, weight] of Object.entries(WEIGHTS)) {
    out.push(`### ${name}: ${name === "equal" ? "today" : TIERS.slice(0, 5).map((t) => `${t} ${weight[t]}`).join(", ")}`);
    out.push(table(["Stage", "List", "N", "R", "SR", "SSR", "UR", "GR", "Rarest card", "Clears for all"], CAMPAIGN.map((stage) => {
      const drops = stage.drops ?? stage.pool;
      const w = drops.map((c) => weight[CARD_RARITY[c]]);
      const sum = w.reduce((a, b) => a + b, 0);
      const draw = () => {
        let roll = Math.random() * sum;
        return drops[Math.max(0, w.findIndex((x) => (roll -= x) < 0))];
      };
      const need = Array.from({ length: RUNS }, () => {
        const got = new Set<CharacterId>();
        let n = 0;
        for (; got.size < drops.length; n++) got.add(draw());
        return n;
      });
      const list = TIERS.filter((t) => drops.some((c) => CARD_RARITY[c] === t)).map((t) => `${t}×${drops.filter((c) => CARD_RARITY[c] === t).length}`).join(" ");
      return [stage.id, list, ...TIERS.map((t) => pct(drops.reduce((n, c, i) => n + (CARD_RARITY[c] === t ? w[i] : 0), 0) / sum)), pct(Math.min(...w) / sum), `${mean(need).toFixed(0)} / ${at(need, 0.9)}`];
    })));
  }
  out.push("## Ways to get the three GR cards: stage clears until all three are owned (average / 90th percentile)");
  // One player: every stage once, then round and round; a pack from the next era whenever there are points for it.
  const journey = (way: { odds?: number; price?: number; kinds?: number[] }) => {
    const own = new Map<CharacterId, number>();
    let points = STARTING_POINTS, clears = 0, packs = 0, got = 0;
    const add = (c: CharacterId) => {
      const have = own.get(c) ?? 0;
      if (have >= COPY_LIMIT) points += OVERFLOW_POINTS[CARD_RARITY[c]];
      else own.set(c, have + 1);
    };
    const owned = new Set<number>();
    while (got < 3 && clears < 20000) {
      const stage = CAMPAIGN[clears % CAMPAIGN.length];
      const drops = stage.drops ?? stage.pool;
      points += clears++ < CAMPAIGN.length ? CLEAR_POINTS.first : CLEAR_POINTS.repeat;
      add(drops[Math.floor(Math.random() * drops.length)]);
      if (way.price) {
        // Saves half of what comes in for the exchange: every other pack is skipped until the price is there.
        for (; points >= way.price && got < 3; got++) points -= way.price;
        if (points >= PACK.cost && packs < clears / 6) {
          points -= PACK.cost;
          openPack(PACKS[packs++ % PACKS.length]).forEach(add);
        }
        continue;
      }
      while (points >= PACK.cost) {
        points -= PACK.cost;
        openPack(PACKS[packs++ % PACKS.length]).forEach(add);
        if (way.odds && Math.random() < way.odds) got = owned.add(Math.floor(Math.random() * 3)).size;
      }
      if (way.kinds) got = way.kinds.filter((n) => own.size >= n).length;
    }
    return clears;
  };
  const ways: Record<string, Parameters<typeof journey>[0]> = {
    "in packs, 0.5% of packs": { odds: 0.005 },
    "in packs, 2% of packs": { odds: 0.02 },
    "exchange, 1500 points each, every other pack skipped": { price: 1500 },
    "exchange, 3000 points each, every other pack skipped": { price: 3000 },
    "milestones at 40, 80 and 120 kinds": { kinds: [40, 80, 120] },
    "milestones at 60, 110 and 160 kinds": { kinds: [60, 110, 160] },
  };
  out.push(table(["Way", "Clears for all three"], Object.entries(ways).map(([name, way]) => {
    const need = Array.from({ length: Math.min(RUNS, 1000) }, () => journey(way));
    return [name, `${mean(need).toFixed(0)} / ${at(need, 0.9)}`];
  })));
  const gr = COLLECTIBLE.filter((c) => CARD_RARITY[c] === "GR");
  out.push(`GR cards: ${gr.join(", ")}. In packs: ${PACKS.some((p) => packCards(p).some((c) => gr.includes(c))) ? "yes" : "no"}. In drops: ${CAMPAIGN.filter((s) => [...(s.drops ?? s.pool), s.hellDrop].some((c) => c && gr.includes(c))).map((s) => s.id).join(", ") || "no"}.`);
  const text = out.join("\n\n");
  if (process.env.OUT) writeFileSync(process.env.OUT, text);
  process.stdout.write(`${text}\n`);
});
