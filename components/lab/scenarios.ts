// Battles for the Lab, made by the game's own engine from parties a player can really bring: nothing here is a mock-up.
// The same scenario and state always give the same battle, so the versions can be compared picture by picture.
import type { CharacterId, StageId } from "@/game/v2/types";
import { isAlive } from "@/game/v2/engine";
import { nextBoardAutoAction } from "@/game/v3/auto";
import type { CampaignStageId } from "@/game/v3/campaign";
import { basicAttackOnBoard, castOnBoard, createBoard, drawOnBoard, moveTo, playCardOnBoard, resolveBoard, startNextBoardTurn, type Board } from "@/game/v3/engine";

export interface Scenario {
  id: string;
  name: string;
  /** null: the own-cards challenge. */
  campaign: CampaignStageId | null;
  stage: StageId;
  lineup: CharacterId[];
}

export const SCENARIOS: Scenario[] = [
  { id: "eden", name: "伊甸園・雙人", campaign: "eden", stage: "eden", lineup: ["adam", "eve"] },
  { id: "redSea", name: "過紅海・推薦三人", campaign: "redSea", stage: "redSea", lineup: ["moses", "aaron", "miriam"] },
  { id: "duel", name: "大衛單挑歌利亞", campaign: "goliath", stage: "goliath", lineup: ["david"] },
  { id: "goliath", name: "歌利亞・推薦三人", campaign: "goliath", stage: "goliath", lineup: ["david", "jonathan", "samuel"] },
  { id: "lions", name: "獅子坑・六人", campaign: "lions", stage: "lions", lineup: ["daniel", "threeFriends", "nebuchadnezzar", "esther", "haman", "nehemiah"] },
  { id: "temptation", name: "曠野試探・含 GR", campaign: "temptation", stage: "temptation", lineup: ["jesusUR", "holySpirit", "peter"] },
  { id: "starters", name: "自有卡牌・N／R 六人", campaign: null, stage: "goliath", lineup: ["israelWarrior", "gideonWarrior", "levite", "israelShepherd", "hornPriest", "mannaGatherer"] },
  { id: "ownGr", name: "自有卡牌・GR 加 N／R", campaign: null, stage: "gerasa", lineup: ["holySpirit", "israelWarrior", "gideonWarrior", "jerichoSpy", "levite", "hebrewMidwife"] },
];

export const STATES = { open: "開場", mid: "第三回合", fallen: "有人倒下" } as const;
export type StateId = keyof typeof STATES;

/** Repeatable chance (mulberry32). */
export const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const over = (b: Board) => b.battle.result !== "ongoing";
const someoneFell = (b: Board) => b.lineup.some((id) => !isAlive(b.battle, id));

/** Auto battle's next moves, until it would end the turn (or, with `cards`, until it would attack). */
function playTurn(b: Board, rng: () => number, cards = false): Board {
  for (let i = 0; i < 40 && !over(b); i++) {
    const a = nextBoardAutoAction(b);
    if (a.type === "end" || (cards && (a.type === "basic" || a.type === "cast"))) break;
    b = a.type === "draw" ? drawOnBoard(b, rng) : a.type === "play" ? playCardOnBoard(b, a.uid, a.target) : a.type === "move" ? moveTo(b, a.id, a.to, rng) : a.type === "basic" ? basicAttackOnBoard(b, a.who, a.target, rng) : castOnBoard(b, a.skill, a.target, rng);
  }
  return b;
}

export function makeBoard({ lineup, stage }: Scenario, state: StateId, seed = 7): Board {
  const rng = seeded(seed);
  let b = createBoard(lineup, [], rng, stage, "table");
  if (state === "open") return b;
  // `mid`: two turns of auto battle, then the third turn's cards are out. `fallen`: we only draw and place cards, until someone falls.
  for (let turn = 0; turn < (state === "mid" ? 2 : 40); turn++) {
    const after = resolveBoard(playTurn(b, rng, state === "fallen"), rng);
    if (over(after)) break;
    b = startNextBoardTurn(after, rng);
    if (state === "fallen" && someoneFell(b)) break;
  }
  return playTurn(b, rng, true);
}
