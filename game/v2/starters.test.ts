import { existsSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { dropOf, type Figure, figureOnFace, frameFigure, skyStretchOf } from "@/components/cards/framing";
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
  // The second set (BQ-194 to BQ-212).
  jabal: { rarity: "N", no: "194", pack: "creation" },
  jubal: { rarity: "N", no: "195", pack: "creation" },
  abrahamServant: { rarity: "R", no: "196", pack: "patriarchs" },
  cupbearer: { rarity: "N", no: "197", pack: "patriarchs" },
  shamgar: { rarity: "R", no: "198", pack: "judges" },
  purah: { rarity: "N", no: "199", pack: "judges" },
  reaper: { rarity: "N", no: "200", pack: "judges" },
  armourBearer: { rarity: "N", no: "201", pack: "kingdom" },
  fourLepers: { rarity: "N", no: "202", pack: "prophets" },
  baruch: { rarity: "R", no: "203", pack: "prophets" },
  ebedMelech: { rarity: "R", no: "204", pack: "prophets" },
  danielSteward: { rarity: "N", no: "205", pack: "exile" },
  wallBuilder: { rarity: "N", no: "206", pack: "exile" },
  canaServant: { rarity: "N", no: "207", pack: "ministry" },
  hemWoman: { rarity: "R", no: "208", pack: "ministry" },
  pilateWife: { rarity: "R", no: "209", pack: "passion" },
  tombGuard: { rarity: "N", no: "210", pack: "passion" },
  eutychus: { rarity: "N", no: "211", pack: "church" },
  paulNephew: { rarity: "N", no: "212", pack: "church" },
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
      expect(existsSync(`public/cards/${id}-square.jpg`)).toBe(true);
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

  it("has square pictures, with the face near a crossing of the thirds", async () => {
    const faces = readFileSync("components/cards/CharacterCardFace.tsx", "utf8");
    for (const id of ADDED) {
      const line = faces.match(new RegExp(`${id}: \\{ src: "([^"]+)", figure: (\\{.+\\}) \\},`))!;
      const { width, height } = await sharp(`public${line[1]}`).metadata();
      expect([width, height], id).toEqual([1024, 1024]);
      const figure: Figure = JSON.parse(line[2].replace(/(\w+):/g, '"$1":'));
      const { x, y } = figure.focus!;
      const eyes = figureOnFace({ ...figure, cx: x, head: y, feet: y + figure.feet - figure.head }); // the same zoom, measured at the eyes
      expect(eyes.x, id).toBeCloseTo(figure.focus!.at ?? 1 / 3, 2);
      expect(eyes.top, id).toBeCloseTo(0.25, 2);
      // The sky mirrored above a lowered picture shows no upside-down head.
      expect(dropOf(figure) / skyStretchOf(figure), id).toBeLessThan(figureOnFace(figure).top - dropOf(figure));
      expect(skyStretchOf(figure), id).toBeLessThan(2.6);
    }
  });

  it("draws every head about as large as on the older cards, crouching or standing", () => {
    // From the top of the head to the chin, measured on each picture. David, Joshua, Boaz and Peter come to 0.13-0.15 of the face.
    const heads: Record<string, number> = { israelShepherd: 0.097, israelCraftsman: 0.113, israelWarrior: 0.095, mannaGatherer: 0.182, levite: 0.102, hornPriest: 0.1, gideonWarrior: 0.104, hebrewMidwife: 0.12, jerichoSpy: 0.13,
      jabal: 0.114, jubal: 0.117, abrahamServant: 0.119, cupbearer: 0.106, shamgar: 0.107, purah: 0.12, reaper: 0.112, armourBearer: 0.109, fourLepers: 0.123, baruch: 0.111, ebedMelech: 0.111, danielSteward: 0.134, wallBuilder: 0.121, canaServant: 0.119, hemWoman: 0.102, pilateWife: 0.107, tombGuard: 0.097, eutychus: 0.117, paulNephew: 0.121 };
    const faces = readFileSync("components/cards/CharacterCardFace.tsx", "utf8");
    for (const id of ADDED) {
      const line = faces.match(new RegExp(`${id}: \\{ src: "[^"]+", figure: (\\{.+\\}) \\},`))!;
      const figure: Figure = JSON.parse(line[1].replace(/(\w+):/g, '"$1":'));
      const face = figureOnFace(figure);
      const size = (heads[id] * (face.bottom - face.top)) / (figure.feet - figure.head);
      expect(size, id).toBeGreaterThan(0.095);
      expect(size, id).toBeLessThan(0.15);
    }
  });

  it("leaves the framing of the older cards as it was", () => {
    expect(frameFigure({ cx: 0.5, head: 0.12, feet: 0.97 })).toEqual({ objectPosition: "68.3% 50%", transform: "scale(1.118)", transformOrigin: "50% 0%" });
    expect(dropOf({ cx: 0.5, head: 0.02, feet: 0.97 })).toBe(0);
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
            if (e?.shield) expect(out.party[got].shield).toBe(e.shield + (e.bare ?? 0));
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

  it("second set: gives more in the right company", () => {
    const after = (party: CharacterId[], skill: SkillId, target?: CharacterId) => {
      const s = ready(party);
      s.party.david.hp = MAX_HP.david - 60;
      return castSkill(s, skill, target, rng);
    };
    const healed = (s: BattleState) => s.party.david.hp - (MAX_HP.david - 60);
    for (const [owner, skill, friends] of [
      ["reaper", "leaveHandfuls", ["ruth", "naomi", "boaz"]], ["danielSteward", "pulseAndWater", ["daniel", "threeFriends"]],
      ["canaServant", "drawOut", ["jesus", "jesusUR", "mary"]], ["eutychus", "breakBread", ["paul"]],
    ] as [CharacterId, SkillId, CharacterId[]][]) {
      expect(healed(after([owner, "david", "eve"], skill, "david")), skill).toBe(20);
      for (const friend of friends) expect(healed(after([owner, "david", friend], skill, "david")), `${skill} ${friend}`).toBe(40);
    }
    expect(after(["wallBuilder", "david", "nehemiah"], "workOnWall", "david").party.david.shield).toBe(40);
    expect(after(["paulNephew", "david", "paul"], "toldPaul", "david").party.david.shield).toBe(30);
    expect(after(["purah", "david", "gideon"], "strengthenHands", "david").party.david.cards!.red).toHaveLength(3);
    expect(after(["danielSteward", "david", "daniel"], "proveTenDays", "david").party.david.cards!.blue).toHaveLength(3);
    const filled = after(["canaServant", "david", "mary"], "fillToBrim", "david").party.david.cards!;
    expect([filled.red.length, filled.blue.length]).toEqual([2, 2]);
    expect(after(["cupbearer", "david", "joseph"], "rememberJoseph").hand).toHaveLength(5);
    for (const friend of ["abraham", "isaac", "rebekah"] as CharacterId[]) expect(after(["abrahamServant", "david", friend], "prayAtWell").hand).toHaveLength(5);
    const woman = ready(["hemWoman", "david", "jesus"]);
    woman.party.hemWoman.hp = 10;
    expect(castSkill(woman, "touchGarment", undefined, rng).party.hemWoman.hp).toBe(70);
    expect(skillDamage(ready(["armourBearer", "david", "eve"]), "followHim")).toBe(20);
    expect(skillDamage(ready(["armourBearer", "david", "jonathan"]), "followHim")).toBe(40);
    expect(skillDamage(ready(["baruch", "david", "eve"]), "readRoll")).toBe(10);
    expect(skillDamage(ready(["baruch", "david", "jeremiah"]), "readRoll")).toBe(20);
  });

  it("second set: reads the board and pays its price", () => {
    const shamgar = ready(["shamgar", "david", "eve"]);
    const standing = Object.values(shamgar.enemies).filter((e) => e.hp > 0);
    expect(standing.length).toBeGreaterThanOrEqual(3);
    expect(skillDamage(shamgar, "oxGoad")).toBe(20);
    standing.slice(2).forEach((e) => (e.hp = 0));
    expect(skillDamage(shamgar, "oxGoad")).toBe(10);

    const guard = ready(["tombGuard", "david", "eve"]);
    expect(skillDamage(guard, "watchSet")).toBe(20);
    guard.party.tombGuard.hp = MAX_HP.tombGuard;
    expect(skillDamage(guard, "watchSet")).toBe(30);
    guard.party.david.shield = 10;
    expect(castSkill(guard, "sealStone", "david", rng).party.david.shield).toBe(20);

    for (const [owner, skill, field] of [["ebedMelech", "drawnUp", "hp"], ["pilateWife", "nothingToDo", "shield"]] as const) {
      const s = ready([owner, "david", "eve"]);
      s.party.david.hp = MAX_HP.david / 2;
      expect(castSkill(s, skill, "david", rng).party.david[field] - s.party.david[field], skill).toBe(40);
    }

    const builder = ready(["wallBuilder", "david", "eve"]);
    expect(castSkill(builder, "weaponInHand", skillTargets(builder, "weaponInHand")[0], rng).party.wallBuilder.shield).toBe(10);
    expect(castSkill(ready(["jabal", "david", "eve"]), "pitchTents", "david", rng).party.jabal.shield).toBe(10);
    const woman = ready(["hemWoman", "david", "eve"]);
    expect(castSkill(woman, "thyFaith", "david", rng).party.hemWoman.hp).toBe(woman.party.hemWoman.hp + 10);

    const wife = ready(["pilateWife", "david", "eve"]);
    expect(castSkill(wife, "sufferedInDream", undefined, rng).party.pilateWife.hp).toBe(wife.party.pilateWife.hp - 10);
    wife.party.pilateWife.hp = 5; // it never takes her last HP
    expect(castSkill(wife, "sufferedInDream", undefined, rng).party.pilateWife.hp).toBe(1);
  });

  it("steadies the shaken", () => {
    const shaken = (party: CharacterId[]) => {
      const s = ready(party);
      s.party.david.shaken = s.party.eve.shaken = true;
      return s;
    };
    for (const [owner, skill] of [["israelShepherd", "seekLostSheep"], ["jubal", "playHarp"], ["purah", "strengthenHands"], ["ebedMelech", "drawnUp"], ["paulNephew", "heardAmbush"]] as const) {
      const one = castSkill(shaken([owner, "david", "eve"]), skill, "david", rng);
      expect([one.party.david.shaken, one.party.eve.shaken], skill).toEqual([false, true]);
    }
    for (const [owner, skill, target] of [["hornPriest", "ramsHorns", "david"], ["gideonWarrior", "trumpetShout", undefined], ["jubal", "playPipe", undefined], ["shamgar", "savedIsrael", undefined], ["fourLepers", "dayOfTidings", "david"], ["eutychus", "aliveAgain", undefined]] as const) {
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
