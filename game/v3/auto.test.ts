import { describe, expect, it } from "vitest";
import { CARDS_V2, MAX_HP } from "../v2/data";
import type { CardId, CharacterId, StageId } from "../v2/types";
import { evenBoardAutoAction, nextBoardAutoAction } from "./auto";
import { CAMPAIGN } from "./campaign";
import { basicAttackOnBoard, castOnBoard, createBoard, drawOnBoard, moveTo, playCardOnBoard, resolveBoard, startNextBoardTurn, type Board } from "./engine";

function seeded(seed = 1) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const card = (kind: "attack" | "guard" | "faith", amount: number) => (Object.keys(CARDS_V2) as CardId[]).find((c) => CARDS_V2[c].energy === kind && CARDS_V2[c].amount === amount)!;

/** A tabletop battle whose draws are done and whose hand is exactly these cards (uid 1, 2, 3…). */
function withHand(lineup: CharacterId[], stage: StageId, hand: CardId[]): Board {
  let b = createBoard(lineup, undefined, seeded(), stage, "table");
  for (let i = 0; i < 20 && nextBoardAutoAction(b).type === "draw"; i++) b = drawOnBoard(b);
  return { ...b, battle: { ...b.battle, hand: hand.map((c, i) => ({ uid: i + 1, card: c })) } };
}
const attach = (b: Board, id: CharacterId, colour: "red" | "green" | "blue", ...values: number[]): Board => ({
  ...b,
  battle: { ...b.battle, party: { ...b.battle.party, [id]: { ...b.battle.party[id], cards: { red: [], green: [], blue: [], [colour]: values } } } },
});
const mark = (b: Board, over: Partial<Board["battle"]>): Board => ({ ...b, battle: { ...b.battle, ...over } });

const SEA: CharacterId[] = ["moses", "aaron", "miriam"];

function step(b: Board, rng: () => number): Board {
  const a = nextBoardAutoAction(b);
  switch (a.type) {
    case "draw": return drawOnBoard(b);
    case "play": return playCardOnBoard(b, a.uid, a.target);
    case "move": return moveTo(b, a.id, a.to);
    case "basic": return basicAttackOnBoard(b, a.who, a.target);
    case "cast": return castOnBoard(b, a.skill, a.target, rng);
    case "end": {
      const after = resolveBoard(b, rng);
      return after.battle.result === "ongoing" ? startNextBoardTurn(after, rng) : after;
    }
  }
}

describe("auto battle saves for a great skill", () => {
  it("gives the turn's first card to the one saving for a 3-cost strike", () => {
    const b = withHand(SEA, "redSea", [card("faith", 1), card("faith", 2)]);
    expect(nextBoardAutoAction(b)).toEqual({ type: "play", uid: 2, target: "moses" });
  });

  it("uses the card that is just enough, not the largest", () => {
    const b = attach(withHand(SEA, "redSea", [card("faith", 2), card("faith", 1)]), "moses", "blue", 2);
    expect(nextBoardAutoAction(b)).toEqual({ type: "play", uid: 2, target: "moses" });
  });

  it("leaves the second card to the usual plan", () => {
    const b = mark(withHand(SEA, "redSea", [card("faith", 1), card("faith", 2)]), { attached: 1 });
    expect(nextBoardAutoAction(b)).toEqual(evenBoardAutoAction(b));
  });

  it("plays as usual once the skill is paid for", () => {
    const b = attach(withHand(SEA, "redSea", [card("faith", 1), card("faith", 1)]), "moses", "blue", 2, 1);
    expect(nextBoardAutoAction(b)).toEqual(evenBoardAutoAction(b));
  });

  it("plays as usual when no card of the colour is in hand, or the hand is empty", () => {
    const b = withHand(SEA, "redSea", [card("attack", 1)]);
    expect(nextBoardAutoAction(b)).toEqual(evenBoardAutoAction(b));
    const none = withHand(SEA, "redSea", []);
    expect(nextBoardAutoAction(none)).toEqual(evenBoardAutoAction(none));
  });

  it("saves nothing for a skill that is used up, even while its owner is shaken", () => {
    const b = mark(withHand(SEA, "redSea", [card("faith", 1), card("faith", 2)]), { seaUsed: true });
    expect(nextBoardAutoAction(b)).toEqual(evenBoardAutoAction(b));
    const shaken = mark(b, { party: { ...b.battle.party, moses: { ...b.battle.party.moses, shaken: true } } });
    expect(nextBoardAutoAction(shaken)).toEqual(evenBoardAutoAction(shaken));
  });

  it("saves nothing for the fallen", () => {
    const b = withHand(SEA, "redSea", [card("faith", 1), card("faith", 2)]);
    const fallen = mark(b, { party: { ...b.battle.party, moses: { ...b.battle.party.moses, hp: 0 } } });
    const a = nextBoardAutoAction(fallen);
    expect(a).toEqual(evenBoardAutoAction(fallen));
    expect(a).not.toMatchObject({ target: "moses" });
  });

  it("goes to the next great skill when the hardest one is used up", () => {
    const b = withHand(["elijah", "moses"], "carmel", [card("faith", 2)]);
    expect(nextBoardAutoAction(b)).toMatchObject({ type: "play", target: "elijah" });
    expect(nextBoardAutoAction(mark(b, { carmelUsed: true }))).toMatchObject({ type: "play", target: "moses" });
  });

  it("does not save for 2-cost strikes: parties without a 3-cost strike play exactly as before", () => {
    for (const id of ["eden", "ark", "lions", "temptation", "gerasa"] as const) {
      const s = CAMPAIGN.find((x) => x.id === id)!;
      const rng = seeded(7);
      let b = createBoard(s.recommended, undefined, rng, s.battle!, "table");
      for (let i = 0; i < 400 && b.battle.result === "ongoing"; i++) {
        expect(nextBoardAutoAction(b)).toEqual(evenBoardAutoAction(b));
        b = step(b, rng);
      }
      expect(b.battle.result).not.toBe("ongoing");
    }
  });

  it("changes nothing in the personal pools", () => {
    const b = createBoard(SEA, undefined, seeded(), "redSea", "personal");
    expect(nextBoardAutoAction(b)).toEqual(evenBoardAutoAction(b));
  });

  it("can take over a battle played by hand at any point, and always gets to an end", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = seeded(seed);
      let b = createBoard(["david", "jonathan", "samuel"], undefined, rng, "goliath", "table");
      // By hand: draw, stick one card on the wrong person, end the turn.
      while (nextBoardAutoAction(b).type === "draw") b = drawOnBoard(b);
      b = playCardOnBoard(b, b.battle.hand[0].uid, "samuel");
      b = startNextBoardTurn(resolveBoard(b, rng), rng);
      for (let i = 0; i < 600 && b.battle.result === "ongoing"; i++) {
        const next = step(b, rng);
        expect(next).not.toBe(b); // a step that changes nothing would stop the auto battle
        expect(next.battle.attached).toBeLessThanOrEqual(2);
        b = next;
      }
      expect(b.battle.result).toBe("victory");
      expect(b.battle.party.david.hp).toBeLessThanOrEqual(MAX_HP.david);
    }
  });
});
