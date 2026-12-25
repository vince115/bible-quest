import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { figureOnFace, frameFigure, WHOLE_GROUND, WHOLE_SKY, wholeFrame } from "@/components/cards/framing";
import { CARD_RARITY } from "@/components/cards/rarity";
import { TIMELINE, TIMELINE_ERAS } from "@/components/cards/timeline";
import { translate as t } from "../i18n";
import { COLLECTIBLE, packCards, PACKS } from "../v3/gacha";
import { nextAutoAction } from "./auto";
import { CHARACTER_ELEMENT, CHARACTER_SKILLS, MAX_HP, PARTY_ORDER, SKILLS, STARTER_EFFECTS, tableKind } from "./data";
import { castSkill, createBattle, endTurn, mpCost, skillBlockReason, skillDamage, skillTargetKind, skillTargets, targetable, type Target } from "./engine";
import type { BaseCharacterId, BattleState, CharacterId, PoolMode, SkillId } from "./types";

const CARDS: Record<string, { rarity: "N" | "R"; no: string; pack: string }> = {
  israelShepherd: { rarity: "N", no: "185", pack: "kingdom" },
  israelCraftsman: { rarity: "N", no: "186", pack: "prophets" },
  israelWarrior: { rarity: "N", no: "187", pack: "kingdom" },
  mannaGatherer: { rarity: "N", no: "188", pack: "exodus" },
  levite: { rarity: "R", no: "189", pack: "exodus" },
  hornPriest: { rarity: "R", no: "190", pack: "exodus" },
  gideonWarrior: { rarity: "R", no: "191", pack: "judges" },
  hebrewMidwife: { rarity: "R", no: "192", pack: "exodus" },
  jerichoSpy: { rarity: "R", no: "193", pack: "exodus" },
};
const ADDED = Object.keys(CARDS) as BaseCharacterId[];
const rng = () => 0.5;
const TIMELINE_ERA = (id: BaseCharacterId) => TIMELINE_ERAS.find((e) => e.cards.includes(id))?.era;

function ready(party: CharacterId[], mode: PoolMode = "table"): BattleState {
  const s = createBattle(rng, party, "goliath", 0, mode);
  s.energy = { attack: 6, guard: 6, faith: 6 };
  s.hand = s.deck.splice(0, 3); // more than "two cards or fewer"
  for (const id of s.lineup) Object.assign(s.party[id], { hp: MAX_HP[id] - 40, mp: 100, sp: 100, cards: { red: [1], green: [1], blue: [1] } });
  return s;
}
const targetFor = (s: BattleState, skill: SkillId, who: CharacterId): Target | undefined => {
  const kind = skillTargetKind(skill);
  return kind === "none" ? undefined : kind === "enemy" || kind === "anyEnemy" ? skillTargets(s, skill, who)[0] : "david";
};

describe("starter cards", () => {
  it("registers each card once, with its rarity, number, pack, art and text in both languages", () => {
    const faces = readFileSync("components/cards/CharacterCardFace.tsx", "utf8");
    for (const id of ADDED) {
      const { rarity, no, pack } = CARDS[id];
      expect(PARTY_ORDER.filter((x) => x === id)).toHaveLength(1);
      expect(TIMELINE.filter((x) => x === id)).toHaveLength(1);
      expect(COLLECTIBLE).toContain(id);
      expect(CARD_RARITY[id]).toBe(rarity);
      expect(CHARACTER_ELEMENT[id]).toBeTruthy();
      expect(PACKS.filter((p) => packCards(p).includes(id))).toHaveLength(1);
      expect(TIMELINE_ERA(id)).toBe(pack);
      const [low, high] = rarity === "N" ? [60, 110] : [100, 140];
      expect(MAX_HP[id]).toBeGreaterThanOrEqual(low);
      expect(MAX_HP[id]).toBeLessThanOrEqual(high);
      expect(faces).toContain(`${id}: "${no}"`);
      expect(existsSync(`public/cards/${id}.jpg`)).toBe(true);
      expect(CHARACTER_SKILLS[id].some((k) => tableKind(k) === "faith")).toBe(true);
      const keys = [`char.${id}.name`, `v3.bio.${id}`, ...["title", "flavor", "verse", "ref"].map((f) => `v3.card.${id}.${f}`), ...CHARACTER_SKILLS[id].flatMap((k) => [`v2.skill.${k}.name`, `v2.skill.${k}.desc`])];
      for (const key of keys) {
        expect(t("zh", key), key).not.toBe(key);
        expect(t("en", key), key).not.toBe(key);
        expect(t("zh", key), key).not.toBe(t("en", key));
      }
      for (const skill of CHARACTER_SKILLS[id]) expect(SKILLS[skill]).toMatchObject({ owner: id, cost: 1 });
    }
    const numbers = [...faces.matchAll(/\b\w+: "(\d{3}|E\d{2})"/g)].map((m) => m[1]);
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it("shows the whole figure: head below the top edge, feet above the text", () => {
    const faces = readFileSync("components/cards/CharacterCardFace.tsx", "utf8");
    for (const id of ADDED) {
      const m = faces.match(new RegExp(`${id}: \\{ src: "[^"]+", figure: \\{ cx: ([\\d.]+), head: ([\\d.]+), feet: ([\\d.]+)`))!;
      const figure = { cx: +m[1], head: +m[2], feet: +m[3], whole: 928 / 1152 };
      const at = figureOnFace(figure);
      expect(at.top, id).toBeGreaterThanOrEqual(0.12);
      expect(at.bottom, id).toBeLessThanOrEqual(0.61);
      const f = wholeFrame(figure);
      expect(f.top + f.height, id).toBeGreaterThan(at.bottom); // some ground under the feet
    }
    // The shared framing is untouched.
    expect(frameFigure({ cx: 0.5, head: 0.12, feet: 0.97 })).toEqual({ objectPosition: "68.3% 50%", transform: "scale(1.118)", transformOrigin: "50% 0%" });
  });

  it("does not repeat the figure where the picture is carried on past its edges", () => {
    const faces = readFileSync("components/cards/CharacterCardFace.tsx", "utf8");
    for (const id of ADDED) {
      const line = faces.match(new RegExp(`${id}: \\{ src: "[^"]+", figure: \\{([^}]+)\\}`))![1];
      const read = (key: string) => line.match(new RegExp(`\\b${key}: ([\\d.]+)`))?.[1];
      const number = (key: string) => (read(key) === undefined ? undefined : Number(read(key)));
      const cx = number("cx")!, head = number("head")!, feet = number("feet")!;
      const f = wholeFrame({ cx, head, feet, whole: number("whole") ?? 928 / 1152, at: number("at"), spread: number("spread") });
      // The mirrored centre-line at the left and the right, well off the face so that no hand or horn reaches back in.
      expect(f.left - cx * f.width * f.spread, `${id} left`).toBeLessThan(-0.3);
      expect(f.left + f.width + (1 - cx) * f.width * f.spread, `${id} right`).toBeGreaterThan(1.3);
      // Above, the mirrored head is off the face; below, the mirrored soles are behind the text.
      expect(f.top - head * f.height * WHOLE_SKY, `${id} above`).toBeLessThan(0);
      expect(f.top + f.height + (1 - feet) * f.height * WHOLE_GROUND, `${id} below`).toBeGreaterThan(0.68);
    }
  });

  for (const mode of ["team", "personal", "table"] as PoolMode[]) {
    for (const owner of ADDED) {
      for (const skill of CHARACTER_SKILLS[owner]) {
        it(`${mode}: ${skill} works for the card and for its second copy`, () => {
          for (const who of [owner, `${owner}#2`] as CharacterId[]) {
            const s = ready([who, "david", "eve"], mode);
            const target = targetFor(s, skill, who);
            expect(skillBlockReason(s, skill, target, who)).toBeNull();
            const out = castSkill(s, skill, target, rng, who);
            expect(out).not.toBe(s);
            expect(out.party[who].acted).toBe(true);
            if (SKILLS[skill].damage) {
              const hp = (b: BattleState) => Object.values(b.enemies).reduce((n, e) => n + e.hp, 0);
              expect(hp(out)).toBeLessThan(hp(s));
            }
            const e = STARTER_EFFECTS[skill];
            const got = e?.to === "self" ? who : "david";
            if (e?.heal) expect(out.party[got].hp).toBe(s.party[got].hp + e.heal);
            if (e?.shield) expect(out.party[got].shield).toBe(e.shield);
            if (e?.draw) expect(out.hand.length).toBe(s.hand.length + e.draw);
            if (mode === "table") {
              const color = ({ attack: "red", guard: "green", faith: "blue" } as const)[tableKind(skill)];
              expect(out.party[who].cards![color]).toHaveLength(0);
              if (e?.faith) expect(out.party.david.cards!.blue).toHaveLength(1 + e.faith);
              if (e?.attack) expect(out.party.david.cards!.red).toHaveLength(1 + e.attack);
            }
            expect(mpCost(skill)).toBeGreaterThan(0);
            expect(castSkill(out, skill, target, rng, who)).toBe(out);
          }
        });
      }
    }
  }

  it("does nothing without energy", () => {
    for (const owner of ADDED) {
      const s = ready([owner, "david", "eve"]);
      s.party[owner].cards = { red: [], green: [], blue: [] };
      for (const skill of CHARACTER_SKILLS[owner]) expect(castSkill(s, skill, targetFor(s, skill, owner), rng, owner)).toBe(s);
    }
  });

  it("gives more in the right company, whichever copy of the companion is there", () => {
    for (const joshua of ["joshua", "joshua#2"] as CharacterId[]) {
      const s = ready(["hornPriest", "david", joshua]);
      expect(castSkill(s, "ramsHorns", "david", rng).party.david.cards!.red).toHaveLength(3);
    }
    for (const friend of ["moses", "aaron", "mosesSinai"] as CharacterId[]) {
      const s = ready(["levite", "david", friend]);
      expect(castSkill(s, "tabernacleService", "david", rng).party.david.cards!.blue).toHaveLength(3);
    }
    const damage = (party: CharacterId[], skill: SkillId) => skillDamage(ready(party), skill);
    expect(damage(["gideonWarrior", "david", "eve"], "breakPitchers")).toBe(20);
    expect(damage(["gideonWarrior", "david", "gideon"], "breakPitchers")).toBe(40);
    expect(damage(["jerichoSpy", "david", "eve"], "passGuards")).toBe(30);
    expect(damage(["jerichoSpy", "david", "rahab"], "passGuards")).toBe(40);
    const fallen = ready(["jerichoSpy", "david", "rahab"]);
    fallen.party.rahab.hp = 0;
    expect(skillDamage(fallen, "passGuards")).toBe(30);
  });

  it("reads the board: shields, half HP and a short hand", () => {
    const warrior = ready(["israelWarrior", "david", "eve"]);
    expect(skillDamage(warrior, "longSpear")).toBe(20);
    warrior.party.israelWarrior.shield = 10;
    expect(skillDamage(warrior, "longSpear")).toBe(40);

    const craftsman = ready(["israelCraftsman", "david", "eve"]);
    craftsman.party.david.shield = 10;
    expect(castSkill(craftsman, "repairBreaches", "david", rng).party.david.shield).toBe(40);

    const midwife = ready(["hebrewMidwife", "david", "eve"]);
    expect(castSkill(midwife, "savedAlive", "david", rng).party.david.shield).toBe(0);
    midwife.party.david.hp = MAX_HP.david / 2;
    expect(castSkill(midwife, "savedAlive", "david", rng).party.david.shield).toBe(20);

    const manna = ready(["mannaGatherer", "david", "eve"]);
    manna.hand = manna.hand.slice(0, 2);
    expect(castSkill(manna, "gatherByEating", undefined, rng).hand).toHaveLength(4);
  });

  it("steadies the shaken", () => {
    const shaken = (party: CharacterId[]) => {
      const s = ready(party);
      s.party.david.shaken = s.party.eve.shaken = true;
      return s;
    };
    const sheep = castSkill(shaken(["israelShepherd", "david", "eve"]), "seekLostSheep", "david", rng);
    expect([sheep.party.david.shaken, sheep.party.eve.shaken]).toEqual([false, true]);
    for (const [owner, skill, target] of [["hornPriest", "ramsHorns", "david"], ["gideonWarrior", "trumpetShout", undefined]] as const) {
      const out = castSkill(shaken([owner, "david", "eve"]), skill, target, rng);
      expect([out.party.david.shaken, out.party.eve.shaken]).toEqual([false, false]);
    }
  });

  it("lets the spy reach past the shield bearer, and hides only him, only for this turn", () => {
    const s = ready(["jerichoSpy", "jerichoSpy#2", "david"]);
    expect(skillTargets(s, "passGuards")).toContain("goliath");
    expect(skillTargets(s, "malletBlow")).not.toContain("goliath");
    const out = castSkill(s, "hideInMountain", undefined, rng, "jerichoSpy#2");
    expect(targetable(out)).toEqual(expect.arrayContaining(["jerichoSpy", "david"]));
    expect(targetable(out)).not.toContain("jerichoSpy#2");
    const next = endTurn(out, rng);
    expect(next.party["jerichoSpy#2"].hp).toBe(out.party["jerichoSpy#2"].hp);
    expect(next.hidden).toEqual([]);
    expect(targetable(next)).toContain("jerichoSpy#2");
  });

  it("does not lose the battle while the last one standing is hidden", () => {
    const s = ready(["jerichoSpy", "david", "eve"]);
    s.party.david.hp = s.party.eve.hp = 0;
    expect(endTurn(castSkill(s, "hideInMountain", undefined, rng), rng).result).toBe("ongoing");
  });

  it("is played by the auto battle: every skill gets used", () => {
    const used = new Set<string>();
    for (const owner of ADDED) {
      for (let seed = 1; seed <= 12; seed++) {
        let x = seed * 7919;
        const random = () => (x = (x * 48271) % 2147483647) / 2147483647;
        let s = createBattle(random, [owner, "david", "eve"], "goliath", 0, "table");
        if (seed % 2) for (const id of s.lineup) s.party[id].hp = Math.ceil(MAX_HP[id] / 2);
        for (let i = 0; i < 40 && s.result === "ongoing"; i++) {
          const a = nextAutoAction(s);
          if (a.type === "cast") {
            used.add(a.skill);
            const next = castSkill(s, a.skill, a.target, random);
            expect(next, a.skill).not.toBe(s);
            s = next;
          } else if (a.type === "end") s = endTurn(s, random);
          else break;
        }
        // From here the energy is simply given, so each skill has its chance.
        for (const id of s.lineup) s.party[id].cards = { red: [1], green: [1], blue: [1] };
        s.hand = [];
        for (const cards of [{ red: [1], green: [], blue: [] }, { red: [], green: [1], blue: [] }, { red: [], green: [], blue: [1] }]) {
          const b = structuredClone(s);
          if (b.party[owner].hp <= 0) continue;
          b.party[owner].cards = cards;
          b.party[owner].acted = false;
          for (const id of ["david", "eve"] as const) b.party[id].cards = { red: [], green: [], blue: [] };
          const a = nextAutoAction(b);
          if (a.type === "cast") used.add(a.skill);
        }
      }
    }
    expect(ADDED.flatMap((id) => CHARACTER_SKILLS[id]).filter((k) => !used.has(k))).toEqual([]);
  });
});
