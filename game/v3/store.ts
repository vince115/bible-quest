"use client";

import { create } from "zustand";
import { MAGIC_VERSION_ENABLED, RULES_V2 } from "../v2/data";
import type { Target } from "../v2/engine";
import type { BattleState, CharacterId, EnemyId, PoolMode, SkillId, StageId } from "../v2/types";
import { earnedBy, useAchievementStore, type AchievementId } from "./achievements";
import { campaignStage, type CampaignStageId } from "./campaign";
import { lineupPlace, tooManyGR, useLineupStore } from "./lineups";
import { useProgressStore } from "./progress";
import { nextBoardAutoAction } from "./auto";
import { basicAttackOnBoard, canDrawOnBoard, castOnBoard, createBoard, drawOnBoard, moveTo, nextRoundBoard, playCardOnBoard, resolveBoard, startNextBoardTurn, type Board, type Slots } from "./engine";

/** Auto battle's pauses at 1x (ms): between plays, and after the end of a turn while the enemy acts. 2x halves them. */
const AUTO_STEP_DELAY = 1500;
const AUTO_TURN_DELAY = 2200;
export type AutoSpeed = 1 | 2;
const SPEED_KEY = "bible-quest-auto-speed";
/** The speed this browser last chose (read after mount, so the prerendered page matches). */
export const savedSpeed = (): AutoSpeed => {
  try {
    return window.localStorage.getItem(SPEED_KEY) === "2" ? 2 : 1;
  } catch {
    return 1;
  }
};

interface BattleV3Store {
  /** null while the player picks a line-up. */
  board: Board | null;
  /** The battle being played, for starting it over (which party is preselected next time: see lineups.ts). */
  lastLineup: { lineup: CharacterId[]; slots: Slots; stage: StageId; mode: PoolMode; foes?: BattleState["foes"]; allFoes?: boolean };
  resolving: boolean;
  auto: boolean;
  /** How fast auto battle plays: 1x (a readable pace) or 2x. */
  autoSpeed: AutoSpeed;
  setAutoSpeed: (speed: AutoSpeed) => void;
  runId: number;
  /** Achievements unlocked by the battle that just ended. */
  newAchievements: AchievementId[];
  /** The campaign stage being played, or null in free mode. */
  campaign: CampaignStageId | null;
  /** The card the campaign stage just dropped. */
  drop: CharacterId | null;
  /** Blessing points given instead of the dropped card, when the collection already held as many as it may (0 otherwise). */
  dropPoints: number;
  /** Between the two rounds of a stage: the battle the second round plays (the first round is won, the stage not yet). */
  interlude: StageId | null;
  /** Starts the second round of the stage with the same party. */
  nextRound: () => void;
  /** After the stage is cleared: takes on its hell level with the same party (and the HP it has left). */
  hellRound: () => void;
  /** Switches to a campaign stage (or free mode), back at the line-up when it is a different one. */
  /** Which kind of battle the screen holds: a campaign stage, or (null) the own-cards challenge, or free pick. */
  enter: (campaign: CampaignStageId | null, freePick?: boolean) => void;
  /** Free pick (every card, one of each) rather than the own-cards challenge; only when campaign is null. */
  freePick: boolean;
  /** foes: free mode's own guard and shooter (left out: the stage's own). */
  /** allFoes: one character faces the whole enemy side instead of dueling the boss. */
  start: (lineup: CharacterId[], slots: Slots, stage: StageId, mode?: PoolMode, foes?: BattleState["foes"], allFoes?: boolean) => void;
  restart: () => void;
  pickLineup: () => void;
  play: (uid: number, target?: CharacterId) => void;
  playAll: () => void;
  /** Draw one card from the deck pile. */
  draw: () => void;
  /** Use up every draw left this turn. */
  drawAll: () => void;
  /** `who`: which copy of the skill's owner uses it (the first able one when left out). */
  cast: (skill: SkillId, target?: Target, who?: CharacterId) => void;
  /** The tabletop rules' free basic attack. */
  basic: (who: CharacterId, target: EnemyId) => void;
  /** This turn's free move: `id` to place `to`. */
  move: (id: CharacterId, to: number) => void;
  endTurn: () => void;
  setAuto: (on: boolean) => void;
}

/**
 * Is there a battle that would be lost? Battles are held in this page's memory only: going to another page of the game
 * keeps one, loading the page again does not. The rest between two rounds counts (the stage is not cleared yet); a battle
 * won or lost does not (its reward was given and saved the moment it ended).
 */
export const isUnfinished = (st: Pick<BattleV3Store, "board" | "interlude">): boolean => !!st.board && (st.board.battle.result === "ongoing" || !!st.interlude);

export const useBattleV3Store = create<BattleV3Store>((set, get) => {
  /** Stores the new board and records achievements when the battle has just been won. */
  const commit = (board: Board) => {
    const was = get().board?.battle.result;
    set({ board });
    if (was === "ongoing" && board.battle.result !== "ongoing") {
      const { campaign } = get();
      const stage = campaign ? campaignStage(campaign) : null;
      if (stage?.before && stage.battle && board.battle.stage === stage.before && board.battle.result === "victory") {
        set({ interlude: stage.battle, newAchievements: [], drop: null });
        return;
      }
      // The hell level is played after the clear: winning gives its card, losing takes nothing away.
      if (stage?.hell && board.battle.stage === stage.hell) {
        const won = board.battle.result === "victory";
        const got = won && stage.hellDrop ? useProgressStore.getState().grant(stage.hellDrop, stage.id) : null;
        set({ newAchievements: useAchievementStore.getState().unlock(earnedBy(board)), drop: got?.card ?? null, dropPoints: got?.overflow ?? 0 });
        return;
      }
      set({
        newAchievements: useAchievementStore.getState().unlock(earnedBy(board)),
        ...(() => {
          const got = campaign && board.battle.result === "victory" ? useProgressStore.getState().clear(campaign) : null;
          return { drop: got?.card ?? null, dropPoints: got?.overflow ?? 0 };
        })(),
      });
    }
  };

  const act = (fn: (b: Board) => Board) => {
    const { board, resolving } = get();
    if (board && !resolving) commit(fn(board));
  };

  // One timer for the auto battle's next step: switching it off and on again must not leave two of them playing.
  let next: ReturnType<typeof setTimeout> | undefined;
  const autoStepLater = (runId: number) => {
    clearTimeout(next);
    next = setTimeout(() => autoStep(runId), AUTO_STEP_DELAY / get().autoSpeed);
  };

  const autoStep = (runId: number) => {
    clearTimeout(next);
    const { auto, board, resolving } = get();
    if (!auto || get().runId !== runId || !board || board.battle.result !== "ongoing" || resolving) return;
    const action = nextBoardAutoAction(board);
    if (action.type === "end") {
      get().endTurn(); // endTurn resumes the auto loop once the next turn has started
      return;
    }
    act((b) =>
      action.type === "draw"
        ? drawOnBoard(b)
        : action.type === "play"
        ? playCardOnBoard(b, action.uid, action.target)
        : action.type === "move"
          ? moveTo(b, action.id, action.to)
          : action.type === "basic"
            ? basicAttackOnBoard(b, action.who, action.target)
            : castOnBoard(b, action.skill, action.target),
    );
    autoStepLater(runId);
  };

  return {
    board: null,
    lastLineup: { lineup: ["david", "samuel", "jonathan"], slots: [], stage: "goliath", mode: MAGIC_VERSION_ENABLED ? "personal" : "table" },
    resolving: false,
    auto: false,
    autoSpeed: 1,
    setAutoSpeed: (speed) => {
      set({ autoSpeed: speed });
      try {
        window.localStorage.setItem(SPEED_KEY, String(speed));
      } catch {}
    },
    runId: 0,
    newAchievements: [],
    campaign: null,
    freePick: false,
    drop: null,
    dropPoints: 0,
    interlude: null,
    enter: (campaign, freePick = false) => {
      if (get().campaign === campaign && get().freePick === freePick) return;
      set((st) => ({ campaign, freePick, board: null, drop: null, interlude: null, resolving: false, auto: false, runId: st.runId + 1, newAchievements: [] }));
    },
    start: (lineup, slots, stage, mode, foes, allFoes) => {
      if (!get().campaign && !get().freePick && tooManyGR(lineup)) return; // the picker does not offer it
      useLineupStore.getState().remember(lineupPlace(get().campaign, get().freePick), lineup, slots);
      set((st) => {
        // A stage with a first round starts there; `stage` stays the last battle, so playing again starts over from the first round.
        const entry = st.campaign ? campaignStage(st.campaign) : null;
        const first = entry?.before && entry.battle === stage ? entry.before : stage;
        return {
          board: createBoard(lineup, slots, Math.random, first, mode ?? st.lastLineup.mode, entry ? undefined : foes, allFoes),
          lastLineup: { lineup, slots, stage, mode: mode ?? st.lastLineup.mode, foes, allFoes },
          resolving: false,
          auto: false,
          runId: st.runId + 1,
          newAchievements: [],
          drop: null,
          interlude: null,
        };
      });
    },
    nextRound: () => {
      const { board, interlude } = get();
      if (!board || !interlude || board.battle.result !== "victory") return;
      set((st) => ({ board: nextRoundBoard(board, interlude), interlude: null, resolving: false, auto: false, runId: st.runId + 1, newAchievements: [], drop: null }));
    },
    hellRound: () => {
      const { board, campaign } = get();
      const stage = campaign ? campaignStage(campaign) : null;
      if (!board || !stage?.hell || board.battle.stage !== stage.battle || board.battle.result !== "victory") return;
      set((st) => ({ board: nextRoundBoard(board, stage.hell!), interlude: null, resolving: false, auto: false, runId: st.runId + 1, newAchievements: [], drop: null }));
    },
    restart: () => get().start(get().lastLineup.lineup, get().lastLineup.slots, get().lastLineup.stage, get().lastLineup.mode, get().lastLineup.foes, get().lastLineup.allFoes),
    pickLineup: () => set((st) => ({ board: null, resolving: false, auto: false, runId: st.runId + 1, newAchievements: [], drop: null, interlude: null })),
    play: (uid, target) => act((b) => playCardOnBoard(b, uid, target)),
    playAll: () => act((b) => b.battle.hand.reduce((x, c) => playCardOnBoard(x, c.uid), b)),
    draw: () => act((b) => drawOnBoard(b)),
    drawAll: () =>
      act((b) => {
        while (canDrawOnBoard(b)) b = drawOnBoard(b);
        return b;
      }),
    cast: (skill, target, who) => act((b) => castOnBoard(b, skill, target, Math.random, who)),
    basic: (who, target) => act((b) => basicAttackOnBoard(b, who, target)),
    move: (id, to) => act((b) => moveTo(b, id, to)),
    endTurn: () => {
      const { board, resolving, runId } = get();
      if (!board || resolving || board.battle.result !== "ongoing") return;
      const after = resolveBoard(board);
      commit(after);
      if (after.battle.result !== "ongoing") return;
      set({ resolving: true });
      setTimeout(() => {
        if (get().runId !== runId) return;
        set({ board: startNextBoardTurn(get().board!), resolving: false });
        if (get().auto) autoStepLater(runId);
      }, get().auto ? AUTO_TURN_DELAY / get().autoSpeed : RULES_V2.stepDelay);
    },
    setAuto: (on) => {
      set({ auto: on });
      if (on) autoStep(get().runId);
    },
  };
});
