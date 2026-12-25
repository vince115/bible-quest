"use client";

// /battle-v3: card-board layout experiment on the v2 rules, plus a line-up and a front line
// (game/v3/engine.ts): pick 1–3 characters, the front line takes the single-target hits, one free swap per turn.
// Each side is one row (bench · front line · bench); on phones the selected character's skills move
// into an action bar, so the whole board fits on one screen.
import { motion, useDragControls, useMotionValue } from "framer-motion";
import Link from "next/link";
import { LogOut, ScrollText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  CARDS_V2,
  CHARACTER_ELEMENT,
  CHARACTER_SKILLS,
  ENEMY_ELEMENT,
  ENEMY_ORDER,
  MAX_HP,
  basicDamage,
  energyCap,
  mpCap,
  MULTI_TARGETS,
  RULES_V2 as R,
  HUNT_WEAKEST,
  SHAKES,
  SHOOTER_DAMAGE,
  SINGLE_TARGET,
  SKILLS,
  SUMMONED,
  STAGE_ORDER,
} from "@/game/v2/data";
import { guardOf, shooterOf, actionBase, attachedTotal, hasSkillOfColor, attackableEnemies, energyColor, paymentPreview, bossOf, canAct, canBasicAttack, elementAdjust, cardValue, cardsOf, energyRoom, mpCost, spCost, cardBlockReason, elementMultiplier, hitsEveryone, inStory, skillTargets, supportAmount, enemyAlive, enemyDamage, isAlive, skillDamage, type Target, inPartyOrder, enemyMaxHp } from "@/game/v2/engine";
import { DEFAULT_LINEUP, MAGIC_VERSION_ENABLED, baseEnemy, NEVER_FALLS, PARTY_ORDER, personOf, tableKind } from "@/game/v2/data";
import type { BaseCharacterId, BattleState, CardId, CharacterId, EnemyId, EnergyKind, Intent, PoolMode, SkillId, StageId } from "@/game/v2/types";
import { ACHIEVEMENTS, useAchievementStore, type AchievementId } from "@/game/v3/achievements";
import { baseCharacter, copyNumber, copyOf } from "@/game/v2/copies";
import { MAX_LINEUP, ROW, SLOTS, arrange, boardBlockReason, boardSkillTargets, canDrawOnBoard, canMove, isDuel, leader, slotOf, type Board, type Slots } from "@/game/v3/engine";
import { isUnfinished, savedSpeed, useBattleV3Store } from "@/game/v3/store";
import { CLEAR_POINTS, COPY_LIMIT } from "@/game/v3/gacha";
import { CAMPAIGN, STAGE_ART, campaignStage, isUnlocked, nextStage, stageBgm, stageOfBattle, type CampaignStage, type CampaignStageId } from "@/game/v3/campaign";
import { OWN_GR_LIMIT, isGR, lineupPlace, usableLineup, useLineupStore } from "@/game/v3/lineups";
import { freeModePool, ownedPool, useProgressStore } from "@/game/v3/progress";
import { BOSSES, GUARDS, SHOOTERS, autoFoes, isStageOwn, stageFoes, stageOfBoss, type FoeSetup } from "@/game/v3/foes";
import { safeStorage, useT } from "@/game/locale";
import { CharacterCardFace, figureArea } from "@/components/cards/CharacterCardFace";
import { CARD_RARITY, USED_TIERS, lookOf, type Rarity } from "@/components/cards/rarity";
import { EnemyCardFace } from "@/components/cards/EnemyCardFace";
import { HoloCard } from "@/components/cards/HoloCard";
import { PictureSizeContext } from "@/components/cards/CardPicture";
import { Nearby } from "@/components/ui/Nearby";
import { ENERGY_ELEMENT, ScriptureCardBack, ScriptureCardFace } from "@/components/cards/ScriptureCardFace";
import { ResultNote, ResultPanel, resultButton } from "./ResultPanel";
import { BATTLE_STORY_KEY, StoryPanel, VIEWER_WIDTH, savedScale, savedShowStory, viewerStyle } from "@/components/cards/viewer";
import { asset } from "@/game/assets";
import { characterSearchText } from "@/components/cards/CardDemo";
import { ENERGY_DISC, EnergyDisc, EnergyIcon } from "@/components/cards/EnergyIcon";
import { PoolModeContext } from "@/components/cards/PoolModeContext";
import { playBattleBgm, stopBattleBgm } from "@/game/audio";
import { playSfx, playSfxSequence } from "@/game/sfx";
import { battleDeltas } from "@/game/v3/battleFx";
import { BattleFxContext, FxNumbers, usePopups, useHitShake, useStrikeLunge } from "./BattleFx";
import { sfxEvents } from "@/game/v3/sfxEvents";
import { button, chip } from "@/components/ui/buttons";
import { GuideTip } from "@/components/ui/GuideTip";
import { battleTip, doneInBattle, useGuideStore } from "@/game/v3/guide";
import { useCamera } from "./useCamera";
import "./battlefield.css";

type T = ReturnType<typeof useT>;
/** A skill waiting for its target; `basic` is the tabletop rules' free basic attack (made by that character) instead of a skill. */
/** `who`: the character (a card or a copy of it) using the skill. */
type Pending = { skill: SkillId; targets: Target[]; basic?: CharacterId; who?: CharacterId };

const ENERGY_RING: Record<EnergyKind, string> = {
  faith: "border-amber-300 bg-amber-500/25 text-amber-100",
  attack: "border-red-400 bg-red-600/25 text-red-100",
  guard: "border-emerald-400 bg-emerald-600/25 text-emerald-100",
};

/** Every card uses the TCG ratio 63:88. How wide each row's cards are, and the depth of the battlefield: battlefield.css. */
const CARD_RATIO = "aspect-[63/88]";

/** A card opened in battle: on a phone it leaves room under it, so what can be done with it shows without scrolling. */
const BATTLE_VIEWER = `${VIEWER_WIDTH} max-sm:[--w:min(92vw,calc((100dvh-var(--bar)-21rem)*63/88))]`;


/** What an enemy action does, as a short tag: damage against the current front line (or its prey), or the effect. */
function actionTag(t: T, b: BattleState, intent: Intent, front: CharacterId): string {
  const { action } = intent;
  if (SHAKES.includes(action)) return t("v3.tag.shake", { n: MULTI_TARGETS[action] ?? 1 });
  if (action === "tempt") return `😨 ✨-${R.temptFaith}`;
  if (action === "cry") return b.goliath.enraged ? `✨-${R.cryFaith}` : "—";
  if (action === "repair") return `+${R.repair}`;
  const n = actionBase(b, action);
  if (!n) return t("v3.tag.charge");
  if (hitsEveryone(b, action)) return t("v3.tag.all", { n });
  if (MULTI_TARGETS[action]) return `${n}×${MULTI_TARGETS[action]}`;
  return String(enemyDamage(bossOf(b), intent.targets[0] ?? front, n, b.pools));
}

/** An enemy skill like a TCG attack row: name on the left, damage (or effect) on the right. */
function AttackRow({ label, name, tag, dim }: { label?: string; name: React.ReactNode; tag: string; dim?: boolean }) {
  return (
    <div className={`rounded-md bg-black/40 px-1.5 py-1 sm:px-2 short:px-1 ${dim ? "opacity-70" : ""}`}>
      {label && <div className="hidden text-[9px] uppercase tracking-widest text-red-300/70 sm:block">{label}</div>}
      <div className="flex items-baseline justify-between gap-2 max-sm:gap-1 short:gap-1">
        <span className="truncate text-[11px] font-semibold text-red-100 sm:text-xs">{name}</span>
        <span className="shrink-0 text-xs font-black text-red-50 sm:text-sm">{tag}</span>
      </div>
    </div>
  );
}

function IntentRow({ label, intent, front, t, dim, b }: { label: string; intent: Intent; front: CharacterId; t: T; dim?: boolean; b: BattleState }) {
  // Aimed at one member of the front row (named), or at its prey wherever it stands (the lions' Maul, the pinnacle).
  const single = SINGLE_TARGET.includes(intent.action);
  const hunts = HUNT_WEAKEST.includes(intent.action);
  const who = intent.targets[0] ? t(`char.${intent.targets[0]}.name`) : null;
  const name = `${t(`v2.action.${intent.action}.name`)}${single ? ` → ${who ?? t("v3.ui.front")}` : hunts && who ? ` → ${who}` : ""}`;
  return <AttackRow label={label} name={name} tag={actionTag(t, b, intent, front)} dim={dim} />;
}


/**
 * An enemy: its printed card (same style as ours) with the HP badge on the corner and status chips on the other;
 * what it will do next is shown under the card. While it is a valid target the whole card is the button.
 */
function EnemyCard({
  b,
  front,
  id,
  t,
  className = "",
  pending,
  onTarget,
  onView,
  inFront,
}: {
  b: BattleState;
  front: CharacterId;
  id: EnemyId;
  t: T;
  className?: string;
  /** Stands in the enemy's front row: what it does goes under the card (three of them share the row). */
  inFront?: boolean;
  pending: Pending | null;
  onTarget: () => void;
  onView: () => void;
}) {
  const hp = b.enemies[id].hp;
  const alive = hp > 0;
  const g = b.goliath;
  const isTarget = !!pending?.targets.includes(id);
  const owner = pending ? (pending.basic ?? SKILLS[pending.skill].owner) : null;
  const mult = owner ? elementMultiplier(CHARACTER_ELEMENT[owner], ENEMY_ELEMENT[id]) : 1;
  const isBoss = id === bossOf(b);
  const chips = [
    isBoss && g.enraged && { text: t(`v3.ui.phase.${id}`), tone: "bg-red-700" },
    isBoss && g.stunned && { text: t("v2.ui.stunned"), tone: "bg-sky-600" },
    isBoss && g.charging && { text: t(`v3.ui.charging.${id}`) === `v3.ui.charging.${id}` ? t("v2.ui.charging") : t(`v3.ui.charging.${id}`), tone: "bg-orange-600" },
    isBoss && guardOf(b) && !attackableEnemies(b).includes(id) && { text: "🛡", title: t("v2.ui.protected", { enemy: guardOf(b) }), tone: "bg-amber-700" },
  ].filter(Boolean) as { text: string; title?: string; tone: string }[];
  const cardRef = useRef<HTMLButtonElement>(null);
  const lungeRef = useRef<HTMLDivElement>(null);
  useHitShake(id, cardRef);
  useStrikeLunge(alive, lungeRef);
  return (
    <div ref={lungeRef} className={`relative flex shrink-0 items-center gap-2 ${className}`}>
      <div className="bq-row-card bq-row-enemy relative">
      <FxNumbers id={id} />
      <button
        ref={cardRef}
        onClick={(e) => {
          e.stopPropagation();
          if (isTarget) onTarget();
          else if (!pending) onView();
        }}
        aria-label={t(`v2.enemy.${baseEnemy(id)}.name`)}
        className={`relative z-10 w-full ${CARD_RATIO} rounded-xs text-left transition [container-type:inline-size] ${
          isTarget ? "cursor-pointer" : "cursor-zoom-in hover:-translate-y-1"
        }`}
      >
        <span className={`absolute inset-0 overflow-hidden bq-lying bq-print rounded-xs transition-[filter,opacity] duration-700 ${!alive ? "translate-y-1 opacity-50 grayscale" : ""} ${isTarget ? "animate-pulse ring-4 ring-amber-300" : ""}`} style={{ fontSize: "4.67cqw" }}>
          <EnemyCardFace id={id} />
        </span>
        {!alive && (
          <motion.span
            initial={{ opacity: 0, scale: 1.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.25, duration: 0.45, ease: "easeOut" }}
            className="absolute inset-0 z-10 flex items-center justify-center text-sm font-black text-stone-100 drop-shadow"
          >
            {t("v2.enemy.fallen")}
          </motion.span>
        )}
        <span className="bq-badge absolute -right-2 -top-4 z-20">
          <HpBadge hp={hp} max={enemyMaxHp(b, id)} />
        </span>
        {alive && chips.length > 0 && (
          <span className="bq-badge absolute -left-2 -top-3 z-20 flex flex-wrap gap-0.5 text-[9px] font-bold text-white sm:text-[10px]">
            {chips.map((c) => (
              <span key={c.text} title={c.title} className={`rounded-full px-1.5 py-0.5 shadow ${c.tone}`}>
                {c.text}
              </span>
            ))}
          </span>
        )}
        {isTarget && pending && (
          <span className="absolute inset-x-1.5 bottom-1.5 z-20 rounded-md bg-[#d4b35f] py-1 text-center text-xs font-black text-[#2b1d07] shadow-lg sm:text-sm">
            🎯 {pending.basic ? elementAdjust(basicDamage(pending.basic), mult, b.pools) : skillDamage(b, pending.skill, id, pending.who)}
            {mult !== 1 && ` ×${mult}`}
          </span>
        )}
      </button>

      {/* A reinforcement's strike, under its card */}
      {inFront && alive && b.aideTargets?.[id] && (
        <div className="bq-row-plan mt-1">
          <AttackRow name={<><span className="max-sm:hidden short:hidden">⚔ </span>{t(`char.${b.aideTargets[id]}.name`)}</>} tag={String(enemyDamage(id, b.aideTargets[id]!, R.aideDamage, b.pools))} />
        </div>
      )}
      </div>
      {/* What this enemy will do, beside the card */}
      {alive && !inFront && (
        <div className="hidden gap-1 sm:grid sm:w-[11rem] short:hidden">
          {isBoss &&
            (g.stunned ? (
              <div className="rounded-md bg-black/50 px-2 py-1 text-[11px] font-semibold text-sky-200 sm:text-xs">{t("v2.ui.intentStunned")}</div>
            ) : (
              <IntentRow label={t("v3.ui.nextAction")} intent={b.intents[0]} front={front} t={t} b={b} />
            ))}
          {isBoss && (
            <div>
              <IntentRow label={t("v3.ui.then")} intent={b.intents[1]} front={front} t={t} dim b={b} />
            </div>
          )}
          {id === shooterOf(b) && b.archerTarget && (
            <AttackRow name={`${t(id === "archer" ? "v3.action.arrow" : "v3.action.strike")} → ${t(`char.${b.archerTarget}.name`)}`} tag={String(enemyDamage(id, b.archerTarget, SHOOTER_DAMAGE[id] ?? 0, b.pools))} />
          )}
        </div>
      )}
    </div>
  );
}

/**
 * What the enemy's back row will do next, on a phone: there is no room beside the cards, so it is a strip that stays in
 * sight at the top while the board scrolls (and above the hand when the phone is on its side).
 */
function EnemyPlans({ b, front, t, className }: { b: BattleState; front: CharacterId; t: T; className: string }) {
  const boss = bossOf(b);
  const shooter = shooterOf(b);
  const strikes = shooter && enemyAlive(b, shooter) && b.archerTarget;
  return (
    <div role="status" aria-label={t("v3.ui.nextAction")} className={`gap-1 ${className}`}>
      {enemyAlive(b, boss) &&
        (b.goliath.stunned ? (
          <div className="rounded-md bg-black/50 px-2 py-1 text-[11px] font-semibold text-sky-200">{t("v2.ui.intentStunned")}</div>
        ) : (
          <IntentRow label={t("v3.ui.nextAction")} intent={b.intents[0]} front={front} t={t} b={b} />
        ))}
      {strikes && (
        <AttackRow name={`${t(shooter === "archer" ? "v3.action.arrow" : "v3.action.strike")} → ${t(`char.${b.archerTarget}.name`)}`} tag={String(enemyDamage(shooter, b.archerTarget!, SHOOTER_DAMAGE[shooter] ?? 0, b.pools))} />
      )}
    </div>
  );
}

/**
 * The energy deck on the table: one stack of cards on the right (like a deck before the deal) with how many are left,
 * tapped to draw; the cards drawn lie fanned out to its left, each tapped to look at it and play it.
 */
/** How crooked each card of the deck lies, in pixels: a pile put down by hand. */
const CROOKED = [0, 0.8, -0.5, 0.3, -1, 0.6, -0.2, 1, -0.7];

function TableDeck({
  board,
  t,
  disabled,
  onDraw,
  onDrawAll,
  onInspect,
}: {
  board: Board;
  t: T;
  disabled: boolean;
  onDraw: () => void;
  onDrawAll: () => void;
  onInspect: (target: { uid: number; card: CardId }) => void;
}) {
  const b = board.battle;
  const canDraw = !disabled && canDrawOnBoard(board);
  return (
    // On its side a phone shows the hand and the deck as two rows of three, every card whole and easy to tap.
    <div className="flex items-end justify-center gap-4 short:grid short:grid-cols-[repeat(3,3.2rem)] short:grid-rows-[repeat(2,minmax(4.5rem,auto))] short:items-start short:gap-x-1 short:gap-y-1.5">
      {/* The hand, fanned out to the left of the deck: the first card drawn lies next to it, each new one further left */}
      {/* Room for five cards is kept from the start, so the deck stays put on the right as cards are drawn */}
      <div className="flex min-h-[5.9rem] min-w-[15.5rem] flex-row-reverse items-end justify-start pr-2 max-[359px]:min-w-[12.5rem] sm:min-h-[6.7rem] sm:min-w-[17.5rem] short:contents">
        {b.hand.map((inst, i) => {
          const tilt = ((b.hand.length - 1) / 2 - i) * 5;
          return (
            <button
              key={inst.uid}
              onClick={(e) => {
                e.stopPropagation();
                onInspect({ uid: inst.uid, card: inst.card });
              }}
              title={t("v3.ui.viewCard")}
              className={`relative -mr-6 w-[4.2rem] max-[359px]:w-[3.6rem] ${CARD_RATIO} origin-bottom rounded-xs shadow-xl transition [container-type:inline-size] first:mr-0 [transform:rotate(var(--tilt))] hover:z-20 hover:-translate-y-3 hover:scale-125 sm:-mr-7 sm:w-[4.8rem] short:mr-0 short:w-full short:[transform:none]`}
              style={{ "--tilt": `${tilt}deg` } as React.CSSProperties}
            >
              <span className="absolute inset-0 overflow-hidden rounded-xs" style={{ fontSize: "4.67cqw" }}>
                <ScriptureCardFace id={inst.card} />
              </span>
            </button>
          );
        })}
      </div>
      {/* The deck, on the right: as thick as the cards left in it */}
      <div className="flex flex-col items-center gap-1 short:col-start-3 short:row-start-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (canDraw) onDraw();
          }}
          disabled={!canDraw}
          title={canDraw ? t("v3.deck.tapToDraw") : board.draws > 0 ? t("v3.deck.full") : t("v3.deck.done")}
          aria-label={t("v3.deck.title")}
          className={`relative w-[4.2rem] max-[359px]:w-[3.6rem] ${CARD_RATIO} sm:w-[4.8rem] short:w-full ${canDraw ? "cursor-pointer" : "cursor-default opacity-70"}`}
        >
          <span aria-hidden className={`bq-lying bq-pile absolute inset-0 rounded-xs ${b.deck.length ? "" : "bg-black/20"}`} style={{ "--cards": b.deck.length || 1 } as React.CSSProperties}>
            {b.deck.map((_, k) => {
              const top = k === b.deck.length - 1;
              return (
                <span
                  key={k}
                  className={`bq-pile-card overflow-hidden ${top && canDraw ? "ring-2 ring-amber-300/80" : ""}`}
                  style={{ "--k": k, "--off": `${CROOKED[k % CROOKED.length]}px` } as React.CSSProperties}
                >
                  {top && <ScriptureCardBack />}
                </span>
              );
            })}
          </span>
          <span className="absolute -bottom-1 -right-2 z-10 rounded-full border border-white/60 bg-black/80 px-1.5 text-[10px] font-black text-amber-200">{b.deck.length}</span>
        </button>
        {/* Kept clear of, and above, the hit points of the card below, which stick out of its top edge */}
        <span className="relative z-30 flex items-center gap-1 sm:mb-3 short:mb-0">
          {Array.from({ length: Math.max(0, board.draws) }, (_, i) => (
            <span key={i} className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_4px] shadow-amber-300" />
          ))}
          {canDraw && board.draws > 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDrawAll();
              }}
              className="ml-1 whitespace-nowrap rounded-full bg-[#d4b35f]/15 px-1.5 text-[10px] font-bold text-[#efe2bd] transition hover:bg-[#d4b35f]/25 pointer-coarse:relative pointer-coarse:px-2.5 pointer-coarse:py-1 pointer-coarse:text-xs pointer-coarse:after:absolute pointer-coarse:after:-inset-x-2 pointer-coarse:after:-inset-y-2.5"
            >
              {t("v3.deck.drawFill")}
            </button>
          )}
        </span>
      </div>

    </div>
  );
}

/** The rows of the battlefield, far to near (battlefield.css). */
const ROW_CLASS = { enemyBack: "bq-row-enemy-back", enemyFront: "bq-row-enemy-front", front: "bq-row-front", back: "bq-row-back" };

/**
 * One row of a formation: a soft band of colour across the board (no outline) with its name at the left, the cards standing on it. The front
 * row's band is warm (it takes the blows), the back row's cool.
 */
function FormationLane({ label, row, children }: { label: string; row: keyof typeof ROW_CLASS; children: React.ReactNode }) {
  return (
    <div className={`${ROW_CLASS[row]} relative flex w-full max-w-3xl items-center justify-center`}>
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-1/2 h-[70%] -translate-y-1/2 rounded-2xl ${
          row === "front"
            ? "bg-gradient-to-r from-transparent via-red-900/25 to-transparent"
            : row !== "back"
              ? "bg-gradient-to-r from-transparent via-black/30 to-transparent"
              : "bg-gradient-to-r from-transparent via-sky-900/20 to-transparent"
        }`}
      />
      <span
        className={`pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 rounded-full px-2 py-0.5 text-[10px] font-black tracking-widest whitespace-nowrap [writing-mode:vertical-rl] sm:left-3 sm:text-xs short:left-0 short:px-0 short:py-1.5 short:text-[10px] ${
          row === "front" ? "bg-red-700/80 text-white" : row !== "back" ? "bg-stone-800/90 text-stone-200" : "bg-slate-600/80 text-slate-100"
        }`}
      >
        {label}
      </span>
      <div className="relative flex items-start justify-center gap-(--gap) short:ml-7">
        <div aria-hidden className="bq-lying bq-row-mat" />
        {children}
      </div>
    </div>
  );
}

/** An empty place in our formation: a faint patch of the board, lit up while it is somewhere a character can move to. */
function EmptyPlace({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      className={`bq-row-card bq-lying relative shrink-0 rounded-md transition-colors ${CARD_RATIO} ${active ? "animate-pulse bg-emerald-300/15 ring-4 ring-emerald-300" : "bg-black/20"}`}
    />
  );
}

/** Which copy of its card a character is (#2 … #6), on the card's lower left; nothing on the card itself. */
function CopyMark({ id }: { id: CharacterId }) {
  const n = copyNumber(id);
  return n > 1 ? <span className="pointer-events-none absolute bottom-1 left-1 z-20 rounded-full bg-black/75 px-1.5 text-[10px] font-black tabular-nums text-amber-100">#{n}</span> : null;
}

/** HP badge hung on the card's top-right corner (outside the art), Pokémon TCG Pocket style. */
function HpBadge({ hp, max, shield = 0, big, endless, bonus }: { hp: number; max: number; shield?: number; big?: boolean; endless?: boolean; bonus?: boolean }) {
  const pct = endless ? 100 : Math.max(0, (hp / max) * 100);
  const color = pct >= 100 ? "bg-emerald-400" : pct > 50 ? "bg-yellow-400" : pct > 20 ? "bg-orange-500" : "bg-red-600";
  return (
    <div className="pointer-events-none flex items-start gap-1">
      {shield > 0 && (bonus ? <span className="mt-0.5 rounded-full bg-emerald-500 px-1.5 text-[10px] font-black text-white shadow sm:text-xs">+{shield}</span> : <span className="mt-0.5 rounded-full bg-sky-500 px-1.5 text-[10px] font-black text-white shadow sm:text-xs">🛡️{shield}</span>)}
      {/* The bar is exactly as wide as the number above it. */}
      <div className="inline-flex flex-col items-stretch gap-0.5">
        <span
          className={`text-center font-black leading-none text-slate-800 [-webkit-text-stroke:3px_white] [paint-order:stroke_fill] drop-shadow ${big ? "text-4xl" : "text-xl sm:text-2xl"}`}
        >
          {endless ? "∞" : hp}
        </span>
        <div className={`w-full overflow-hidden rounded-full bg-slate-900/70 ring-2 ring-black/50 ${big ? "h-2.5" : "h-1.5 sm:h-2"}`}>
          <div className={`h-full ${color} transition-all duration-500`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}

/**
 * One of our characters: the printed card (untouched), the front-line label under it, the HP badge on its corner and
 * status chips on the other. Clicking it opens the skill view, picks it as a target, or promotes it to the front line.
 */
/** What a scripture card does when it is played at the table, in the personal-pool battles: SP, MP, or a Shield. */
function cardEffect(kind: EnergyKind, amount: number, mode: PoolMode = "personal", card?: CardId): { icon: string; text: string; disc?: EnergyKind } {
  if (mode === "table") {
    const value = card ? cardValue(card) : amount;
    // Just the coloured circle and the value: the colour says which energy it is.
    return { icon: "", text: `${value}`, disc: kind };
  }
  if (kind === "attack") return { icon: "⚔️", text: `SP +${amount * R.pools.spUnit}` };
  if (kind === "faith") return { icon: "✨", text: `MP +${amount * R.pools.mpUnit}` };
  return { icon: "🛡️", text: `${R.pools.cardShield * amount}` };
}

/** A character's MP and SP as two small bars (personal-pool battles). */
function PoolBars({ b, id, t }: { b: BattleState; id: CharacterId; t: T }) {
  const c = b.party[id];
  // The tabletop rules: the energy cards stuck under the character, each as a chip with its value, and the total against the cap.
  if (b.pools === "table") {
    const cards = cardsOf(b, id);
    // Each attached card is a little card tucked under the character, fanned out so every one and its value can be seen.
    const tiles: { kind: EnergyKind; v: number }[] = [
      ...cards.red.map((v) => ({ kind: "attack" as const, v })),
      ...cards.green.map((v) => ({ kind: "guard" as const, v })),
      ...cards.blue.map((v) => ({ kind: "faith" as const, v })),
    ];
    return (
      <div className="pointer-events-none relative z-20 -mt-[22px] flex w-full sm:-mt-[26px] short:-mt-[22px] items-end justify-between gap-1 px-0.5" title={t("v3.pool.table.desc")}>
        <div className="flex min-h-8 items-end pl-1 sm:min-h-11 short:min-h-8">
          {tiles.map((c, i) => (
            <span
              key={i}
              className="-ml-2 flex h-8 w-6 shrink-0 sm:-ml-1.5 sm:h-11 sm:w-8 short:-ml-2 short:h-8 short:w-6 items-center justify-center rounded-[3px] border border-white/80 shadow-[0_2px_4px_rgb(0_0_0/0.55)] first:ml-0"
              style={{ background: ENERGY_DISC[c.kind], zIndex: i, transform: `rotate(${(i - (tiles.length - 1) / 2) * 3}deg)` }}
            >
              <span className="self-center text-base font-black leading-none text-white sm:text-xl short:text-base [-webkit-text-stroke:2.5px_rgb(0_0_0/0.5)] [paint-order:stroke_fill]">{c.v}</span>
            </span>
          ))}
        </div>
        <span className="shrink-0 text-[9px] font-black tabular-nums text-stone-200 sm:text-[10px]">{attachedTotal(b, id)}/{energyCap(id)}</span>
      </div>
    );
  }
  const rows = [
    { key: "mp", label: "MP", value: c.mp, max: mpCap(id), bar: "bg-[#3f80dc]", title: t("v3.pool.mp.desc") },
    { key: "sp", label: "SP", value: c.sp, max: R.pools.spCap, bar: "bg-[#c63e43]", title: t("v3.pool.sp.desc") },
  ];
  return (
    <div className="pointer-events-none grid w-full gap-0.5 px-0.5">
      {rows.map((r) => (
        <div key={r.key} title={r.title} className="flex items-center gap-1 text-[9px] font-black leading-none text-stone-200 sm:text-[10px]">
          <span className="w-4 shrink-0">{r.label}</span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/60 ring-1 ring-black/60 sm:h-2">
            <span className={`block h-full ${r.bar} transition-all duration-300`} style={{ width: `${(r.value / r.max) * 100}%` }} />
          </span>
          <span className="w-9 shrink-0 text-right tabular-nums">{r.value}/{r.max}</span>
        </div>
      ))}
    </div>
  );
}

function CharacterSlot({
  board,
  id,
  t,
  className = "",
  dim,
  highlight,
  onClick,
}: {
  board: Board;
  id: CharacterId;
  t: T;
  className?: string;
  /** Stands in the back row: a little darker. */
  dim?: boolean;
  /** A valid target or a candidate for the empty front line. */
  highlight: boolean;
  onClick: () => void;
}) {
  const b = board.battle;
  const c = b.party[id];
  const alive = isAlive(b, id);
  const cardRef = useRef<HTMLButtonElement>(null);
  useHitShake(id, cardRef);
  return (
    <div className={`bq-row-card relative flex shrink-0 flex-col items-center gap-2 ${className}`}>
      <FxNumbers id={id} />
      <button
        ref={cardRef}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        aria-label={t(`char.${id}.name`)}
        className={`relative w-full ${CARD_RATIO} rounded-xs text-left transition [container-type:inline-size] ${highlight ? "" : "hover:-translate-y-1"}`}
      >
        {c.shield > 0 && alive && (
          <span aria-hidden className="bq-lying pointer-events-none absolute -inset-1.5 z-10 rounded-lg border-2 border-sky-300/70 bg-sky-400/10 shadow-[0_0_14px] shadow-sky-300/60" />
        )}
        <span
          className={`absolute inset-0 overflow-hidden bq-lying bq-print rounded-xs transition-[filter,opacity] duration-700 ${!alive ? "translate-y-1 opacity-60 grayscale" : !canAct(b, id) ? "[--shade:0.25]" : dim ? "[--shade:0.05]" : ""} ${highlight ? "animate-pulse ring-4 ring-emerald-300" : ""}`}
          style={{ fontSize: "4.67cqw" }}
        >
          <CharacterCardFace id={id} />
        </span>
        {!alive && (
          <motion.span
            initial={{ opacity: 0, scale: 1.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.25, duration: 0.45, ease: "easeOut" }}
            className="absolute inset-0 z-10 flex items-center justify-center text-4xl text-stone-100 drop-shadow"
          >
            ✝
          </motion.span>
        )}
        <CopyMark id={id} />
        <span className="bq-badge absolute -right-2 -top-4 z-20">
          <HpBadge hp={c.hp} max={MAX_HP[id]} shield={alive ? c.shield : 0} bonus={b.pools === "table"} endless={NEVER_FALLS.has(id)} />
        </span>
        {alive && (c.shaken || c.acted || b.coiled === id) && (
          <span className="bq-badge absolute -left-2 -top-3 z-20 flex gap-0.5 text-xs">
            {b.coiled === id && <span title={t("v3.ui.coiled")} className="rounded-full bg-emerald-800 px-1.5 py-0.5 shadow">🐍</span>}
            {c.shaken && <span className="rounded-full bg-purple-700 px-1.5 py-0.5 shadow">😨</span>}
            {c.acted && <span className="rounded-full bg-stone-700 px-1.5 py-0.5 text-white shadow">✓</span>}
          </span>
        )}
      </button>
      {b.pools === "table" && alive && <PoolBars b={b} id={id} t={t} />}
      {b.pools !== "team" && b.pools !== "table" && alive && <PoolBars b={b} id={id} t={t} />}
    </div>
  );
}

/** How long a skill's effect plays on the close-up card before it resolves (ms). */
const CAST_FX_MS = 550;
/** Skills with their own illustration: it fills the card while the skill is cast, so the effect plays longer. */
const SKILL_ART: Partial<Record<SkillId, string>> = { ark: "/cards/ark.jpg", sea: "/cards/red-sea.jpg" };
const ART_FX_MS = 1500;
const BURST: Record<EnergyKind, string> = {
  faith: "rgb(253 224 71 / 0.95)",
  attack: "rgb(248 113 113 / 0.95)",
  guard: "rgb(110 231 183 / 0.95)",
};

/** A band of light that sweeps once across the card as it comes up close. */
function CardShine() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-xs">
      <motion.div
        initial={{ x: "-120%" }}
        animate={{ x: "120%" }}
        transition={{ duration: 0.9, delay: 0.25, ease: "easeInOut" }}
        className="absolute inset-y-0 w-2/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/60 to-transparent mix-blend-overlay"
      />
    </div>
  );
}

/** The cast effect: a burst of the skill's energy colour from the card, with the skill name. */
function CastBurst({ kind, label, art }: { kind: EnergyKind; label: string; art?: string }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
      {art && (
        // The skill's illustration fades in over the card and drifts slowly closer.
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0.85] }}
          transition={{ duration: ART_FX_MS / 1000, times: [0, 0.25, 0.8, 1] }}
          className="absolute inset-0 overflow-hidden rounded-xs"
        >
          <motion.img
            src={asset(art)}
            alt=""
            initial={{ scale: 1.15 }}
            animate={{ scale: 1.3 }}
            transition={{ duration: ART_FX_MS / 1000, ease: "easeOut" }}
            className="h-full w-full object-cover"
          />
        </motion.div>
      )}
      <motion.div
        initial={{ scale: 0.2, opacity: 1 }}
        animate={{ scale: 2.2, opacity: 0 }}
        transition={{ duration: CAST_FX_MS / 1000, ease: "easeOut" }}
        className="absolute aspect-square w-full rounded-full"
        style={{ background: `radial-gradient(circle, ${BURST[kind]} 0%, transparent 65%)` }}
      />
      <motion.span
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: [0.6, 1.25, 1], opacity: [0, 1, 1] }}
        transition={{ duration: 0.35 }}
        className="relative text-[2em] font-black text-white [-webkit-text-stroke:2px_rgb(0_0_0/0.7)] [paint-order:stroke_fill] drop-shadow-lg"
      >
        {label}
      </motion.span>
    </div>
  );
}

/** Charge segments beside a skill name: Attack red, Faith yellow, Guard green. */
const SEGMENT_COLOR: Record<EnergyKind, string> = { attack: "bg-red-500", faith: "bg-yellow-400", guard: "bg-emerald-400" };

/** Where the skills were dragged to, kept while the page is open so every character's skill view opens there. */
let skillsOffset = { x: 0, y: 0 };

/**
 * Skill view: the card at the same size as the /card-demo viewer, with the character story and the skills in the side
 * panel (the skills below the story; above it on phones, where the panel drops under the card), the swap-to-front bar
 * like "Retreat", and advantage tags against the enemies above the card.
 */
function SkillFocus({
  board,
  id,
  t,
  locked,
  onSkill,
  onBasic,
  onMove,
  onClose,
}: {
  board: Board;
  id: CharacterId;
  t: T;
  locked: boolean;
  onSkill: (skill: SkillId) => void;
  onBasic: () => void;
  onMove: () => void;
  onClose: () => void;
}) {
  const b = board.battle;
  const c = b.party[id];
  const alive = isAlive(b, id);
  /** The skill being cast: its effect plays on the card before the skill resolves. */
  const [casting, setCasting] = useState<SkillId | null>(null);
  const cast = (skill: SkillId) => {
    setCasting(skill);
    playSfx("cast");
    setTimeout(() => onSkill(skill), SKILL_ART[skill] ? ART_FX_MS : CAST_FX_MS);
  };
  // One tag per card (reinforcements are copies of their base card).
  const tags = [...new Set(ENEMY_ORDER.filter((e) => enemyAlive(b, e)).map(baseEnemy))].map((e) => ({ e, mult: elementMultiplier(CHARACTER_ELEMENT[id], ENEMY_ELEMENT[e]) })).filter((x) => x.mult !== 1);
  // The card size chosen in /card-demo; the story beside it is off until switched on here (remembered for later battles).
  const [scale] = useState(savedScale);
  const [showStory, setShowStory] = useState(() => savedShowStory(BATTLE_STORY_KEY, false));
  const toggleStory = () =>
    setShowStory((on) => {
      safeStorage.setItem(BATTLE_STORY_KEY, on ? "off" : "on");
      return !on;
    });
  // The skills can be dragged by their title bar to anywhere around the card.
  const area = useRef<HTMLDivElement>(null);
  const dragSkills = useDragControls();
  const skillsX = useMotionValue(skillsOffset.x);
  const skillsY = useMotionValue(skillsOffset.y);
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-black/85 p-4 pt-12 max-sm:pt-[calc(var(--bar)+1.75rem)] short:pb-3 short:pt-[calc(var(--bar)+1.75rem)]"
    >
      <div ref={area} className="my-auto flex max-w-full flex-col items-center gap-4 lg:flex-row lg:items-stretch short:flex-row short:items-center">
      {/* The card rises from the table to a close-up */}
      <motion.div
        initial={{ scale: 0.55, y: 60, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 22 }}
        onClick={(e) => e.stopPropagation()}
        className={`relative shrink-0 ${BATTLE_VIEWER}`}
        style={viewerStyle(scale)}
      >
        {/* Advantage against the enemies on the field */}
        <div className="absolute bottom-full left-0 mb-[0.5em] flex flex-wrap gap-[0.3em] text-[0.5em] font-black">
          {inStory(b, id) && <span className="rounded-full bg-gradient-to-r from-amber-300 to-amber-500 px-3 py-1 text-stone-950 shadow-lg">📖 {t("v3.story.on")}</span>}
          {tags.map(({ e, mult }) => (
            <span key={e} className={`rounded-full px-3 py-1 shadow-lg ${mult > 1 ? "bg-gradient-to-r from-orange-400 to-red-500 text-white" : "bg-slate-500 text-slate-100"}`}>
              {mult > 1 ? t("v3.focus.advantage") : t("v3.focus.disadvantage")} · {t(`v2.enemy.${e}.name`)} ×{mult}
            </span>
          ))}
        </div>
        <div className="absolute -right-4 -top-6 z-30">
          <HpBadge hp={c.hp} max={MAX_HP[id]} shield={alive ? c.shield : 0} bonus={b.pools === "table"} big endless={NEVER_FALLS.has(id)} />
        </div>

        <div className="relative">
          <PictureSizeContext.Provider value="full">
            <HoloCard element={CHARACTER_ELEMENT[id]} rarity={CARD_RARITY[id]} figure={figureArea(id)}>
              <CharacterCardFace id={id} />
            </HoloCard>
          </PictureSizeContext.Provider>
          {lookOf(id).shine && <CardShine />}
          {casting && <CastBurst kind={SKILLS[casting].kind} label={t(`v2.skill.${casting}.name`)} art={SKILL_ART[casting]} />}
        </div>

        <button
          onClick={onClose}
          aria-label={t("v3.ui.close")}
          className="absolute -left-[0.5em] -top-[0.5em] z-30 flex h-[1.4em] w-[1.4em] items-center justify-center rounded-full border-2 border-white bg-slate-700 text-[0.8em] text-white shadow-lg hover:bg-slate-600"
        >
          ✕
        </button>
      </motion.div>

      {/* Side panel: the story, then the skills (skills first on phones, so they stay near the card) */}
      <div onClick={(e) => e.stopPropagation()} className="flex w-full max-w-md flex-col items-stretch gap-3 lg:w-80 lg:justify-center short:w-80">
        <div className="order-last lg:order-none">{showStory && <StoryPanel id={id} />}</div>
        <motion.div
          drag
          dragControls={dragSkills}
          dragListener={false}
          dragConstraints={area}
          dragMomentum={false}
          dragElastic={0.05}
          style={{ x: skillsX, y: skillsY }}
          onDragEnd={() => (skillsOffset = { x: skillsX.get(), y: skillsY.get() })}
          className="relative z-10"
        >
        <motion.div
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.25 }}
          className="flex flex-col gap-2 p-2"
        >
          <div className="flex items-center justify-between gap-2">
            <p
              onPointerDown={(e) => dragSkills.start(e)}
              title={t("v3.focus.drag")}
              className="flex flex-1 cursor-grab touch-none select-none items-center gap-1.5 text-xs font-bold tracking-widest text-amber-300/80 active:cursor-grabbing"
            >
              <span aria-hidden className="text-sm leading-none text-stone-400">⠿</span>
              {t("v3.focus.skills")}
            </p>
            <button
              onClick={toggleStory}
              aria-pressed={showStory}
              className={chip(showStory, "sm")}
            >
              {t("v3.demo.story")}：{showStory ? t("v3.demo.on") : t("v3.demo.off")}
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {/* The tabletop rules' free basic attack: no energy, but it takes the character's action. */}
            {b.pools === "table" && (
              <button
                onClick={onBasic}
                disabled={locked || !!casting || !canBasicAttack(b, id)}
                title={t("v3.basic.desc")}
                className="group flex items-center gap-2 rounded-lg border-2 border-white bg-gradient-to-b from-amber-50 to-amber-200 px-2.5 py-1.5 text-left text-slate-900 shadow-[0_6px_16px_rgb(0_0_0/0.5)] transition enabled:hover:-translate-y-0.5 disabled:opacity-45"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-black">{t("v3.basic.name")} <span className="ml-1 rounded-full bg-slate-900/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">{t("v3.basic.free")}</span></span>
                  <span className="block text-[11px] leading-snug text-slate-600">{t("v3.basic.desc")}</span>
                </span>
                <span className="text-xl font-black leading-none">{basicDamage(id)}</span>
              </button>
            )}
            {CHARACTER_SKILLS[id].map((skill) => {
              const def = SKILLS[skill];
              const reason = boardBlockReason(board, skill, undefined, id);
              const ready = !locked && !reason;
              const amount = def.damage ? skillDamage(b, skill, skill === "slingStone" ? bossOf(b) : skillTargets(b, skill, id).length === 1 ? (skillTargets(b, skill, id)[0] as EnemyId) : undefined, id) : supportAmount(b, skill);
              const boosted = !!def.damage && amount > def.damage;
              // Not enough energy just fades the button; other reasons (Shaken, already acted…) are spelled out.
              const short = reason === "v2.reason.energy" || reason === "v2.reason.needFaith";
              // Charge toward the cost, one segment per point: Faith pays for itself; Attack or Guard can be topped up with Faith.
              // Personal pools: strikes are paid with the character's SP, everything else with their MP (nothing is topped up).
              const mine = b.pools === "personal";
              // The tabletop rules re-sort some skills into blue magic; the other versions keep each skill's own kind.
              const kind = b.pools === "table" ? tableKind(skill) : def.kind;
              const tab = b.pools === "table";
              const pool = tab ? cardsOf(b, id)[energyColor(kind)].reduce((n, v) => n + v, 0) : Math.floor((kind === "attack" ? b.party[id].sp / R.pools.spUnit : b.party[id].mp / R.pools.mpUnit)); // in points
              const charged = mine || tab ? Math.min(def.cost, pool) : Math.min(def.cost, kind === "faith" ? b.energy.faith : b.energy[kind] + b.energy.faith);
              // Segments paid by the skill's own energy come first, in its colour; any topped up with Faith show yellow.
              const own = mine || tab ? charged : kind === "faith" ? charged : Math.min(def.cost, b.energy[kind]);
              const segmentKind: EnergyKind = mine || tab ? (kind === "attack" ? "attack" : "faith") : kind;
              return (
                <button
                  key={skill}
                  onClick={() => cast(skill)}
                  disabled={!ready || !!casting}
                  title={reason ? t(reason) : t(`v2.skill.${skill}.desc`, { n: amount })}
                  className={`group flex items-center gap-2 rounded-lg border-2 border-white bg-gradient-to-b from-slate-50 to-slate-300 px-2.5 py-1.5 text-left text-slate-900 shadow-[0_6px_16px_rgb(0_0_0/0.5)] transition enabled:hover:-translate-y-0.5 enabled:hover:from-white disabled:cursor-not-allowed ${short ? "disabled:opacity-60" : "disabled:opacity-80"}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      {/* The energy that pays for it, at a glance: red for strikes, green for heals and defence, blue for magic. */}
                      <EnergyIcon kind={kind} circle className="h-[1.1em] w-[1.1em] text-sm" />
                      <span className="text-sm font-black">{t(`v2.skill.${skill}.name`)}</span>
                      {def.cost > 0 && (
                        <span className="flex items-center gap-0.5" aria-label={`${charged}/${def.cost}`}>
                          {mine ? (
                            <>
                              <span className="mr-0.5 text-[9px] font-black text-slate-600">{kind === "attack" ? `SP ${spCost(skill)}` : `MP ${mpCost(skill)}`}</span>
                              {/* Costs differ from skill to skill, so show how much of this one is charged. */}
                              <span className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-900/25">
                                <span className={`block h-full ${kind === "attack" ? "bg-[#c63e43]" : "bg-[#3f80dc]"}`} style={{ width: `${Math.min(100, ((kind === "attack" ? b.party[id].sp : b.party[id].mp) / (kind === "attack" ? spCost(skill) : mpCost(skill))) * 100)}%` }} />
                              </span>
                            </>
                          ) : (
                            Array.from({ length: def.cost }, (_, i) => (
                              <span
                                key={i}
                                className={`h-2.5 w-2.5 rounded-full border-2 ${
                                  i < own
                                    ? tab ? (kind === "attack" ? "border-[#9b1e23] bg-[#c63e43]" : kind === "guard" ? "border-[#15733f] bg-[#249e5a]" : "border-[#205ec0] bg-[#3f80dc]") : `${kind === "attack" ? "border-[#9b1e23]" : "border-amber-500"} ${kind === "attack" ? "bg-[#c63e43]" : SEGMENT_COLOR[segmentKind]}`
                                    : i < charged ? "border-amber-500 bg-yellow-400"
                                    // Not paid yet: an empty ring in the colour of the energy that pays for it.
                                    : tab || kind === "attack" ? (kind === "attack" ? "border-[#9b1e23]/80 bg-[#c63e43]/15" : kind === "guard" ? "border-[#15733f]/80 bg-[#249e5a]/15" : "border-[#205ec0]/80 bg-[#3f80dc]/15") : kind === "guard" ? "border-emerald-500/80 bg-emerald-100" : "border-amber-500/80 bg-amber-100"
                                }`}
                              />
                            ))
                          )}
                        </span>
                      )}
                    </span>
                    <span className="block text-[11px] leading-snug text-slate-600">{t(`v2.skill.${skill}.desc`, { n: amount })}</span>
                    {/* The tabletop rules give no change: say which cards would be spent and how much of them is wasted. */}
                    {tab && (() => {
                      const pay = paymentPreview(b, skill, id);
                      return pay && pay.waste > 0 ? (
                        <span className="block text-[10px] font-bold leading-snug text-amber-700">
                          {t("v3.pool.waste", { spent: pay.spent.join("+"), n: pay.waste })}
                        </span>
                      ) : null;
                    })()}
                    {reason && reason !== "v2.reason.over" && !short && <span className="block text-[11px] font-semibold text-red-700">{t(reason)}</span>}
                  </span>
                  <span className="text-xl font-black leading-none">
                    {def.damage ? amount : amount > 0 && `${skill === "mark" ? "↩" : "+"}${amount}`}
                    {boosted && <span className="ml-0.5 text-[0.6em] text-amber-500">▲</span>}
                  </span>
                </button>
              );
            })}
            {alive && (
              <button
                onClick={onMove}
                disabled={locked || !canMove(board, id)}
                className="flex items-center justify-between gap-2 rounded-lg border-2 border-white bg-gradient-to-b from-slate-50 to-slate-300 px-2.5 py-1.5 text-slate-900 shadow-[0_6px_16px_rgb(0_0_0/0.5)] transition enabled:hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70 disabled:grayscale"
              >
                <span className="text-[11px] font-bold text-slate-600">{board.swapped ? t("v3.ui.moveUsed") : t("v3.focus.free")}</span>
                <span className="text-sm font-black tracking-widest">{t("v3.ui.move")}</span>
              </button>
            )}
          </div>
        </motion.div>
        </motion.div>
      </div>
      </div>
    </div>
  );
}

/** A small card in the line-up's formation. */
const PLACE_CARD = "w-[min(4.6rem,calc((100vw-4rem)/3.6))] sm:w-[5.4rem]";

/**
 * Before battle, where everyone stands: the front row above the back row, three places each. Tap a card, then the place
 * it should go to (whoever stands there swaps with it); auto-arrange puts the sturdiest in front.
 */
function FormationPicker({ t, slots, picked, onPlace, onAuto }: { t: T; slots: Slots; picked: CharacterId | null; onPlace: (to: number) => void; onAuto: () => void }) {
  const row = (from: number, label: string) => (
    <div className="flex items-center gap-2 sm:gap-3">
      <span className="w-8 shrink-0 text-right text-[10px] font-black tracking-widest text-stone-300 sm:w-10 sm:text-xs">{label}</span>
      {slots.slice(from, from + ROW).map((id, k) => {
        const i = from + k;
        return (
          <button
            key={i}
            onClick={() => onPlace(i)}
            aria-label={id ? t(`char.${id}.name`) : t("v3.ui.emptySlot")}
            aria-pressed={!!id && picked === id}
            className={`relative ${PLACE_CARD} ${CARD_RATIO} shrink-0 rounded-md transition [container-type:inline-size] ${
              id && picked === id ? "-translate-y-1 ring-4 ring-amber-300" : picked ? "ring-2 ring-amber-200/60 hover:bg-white/10" : id ? "hover:-translate-y-0.5" : "bg-black/30"
            }`}
          >
            {id && (
              <span className="absolute inset-0 overflow-hidden rounded-xs shadow-lg" style={{ fontSize: "4.67cqw" }}>
                <CharacterCardFace id={id} />
              </span>
            )}
            {id && <CopyMark id={id} />}
          </button>
        );
      })}
    </div>
  );
  return (
    <div className="flex flex-col items-center gap-2 px-4">
      <div className="flex items-center gap-3">
        <span className="text-sm font-bold text-amber-100">{t("v3.lineup.formation")}</span>
        <button onClick={onAuto} className={button("secondary", "sm")}>
          {t("v3.lineup.auto")}
        </button>
      </div>
      {row(0, t("v3.ui.front"))}
      {row(ROW, t("v3.ui.back"))}
      <p className="text-center text-[11px] text-stone-400">{t("v3.lineup.formationHint")}</p>
    </div>
  );
}

/** The drop-down arrow of the phone selects, drawn as a background so it can sit a little in from the edge. */
const SELECT_ARROW = {
  backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fef3c7' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
  backgroundPosition: "right 0.7rem center",
  backgroundSize: "0.9em",
} as const;

/**
 * Free mode's enemy side: the boss, the guard in its front row and the shooter behind, each a small card with a list to
 * change it (the guard and the shooter can be left out), and a button that sets up a side to suit the team.
 */
function FoePicker({ t, foes, onChange, onAuto }: { t: T; foes: FoeSetup; onChange: (f: FoeSetup) => void; onAuto: () => void }) {
  const slot = (key: "boss" | "guard" | "shooter", label: string, options: EnemyId[], optional: boolean) => {
    const id = foes[key];
    return (
      <div key={key} className="flex w-[104px] flex-col items-center gap-1.5 sm:w-[120px]">
        <span className="text-[11px] font-bold tracking-widest text-amber-200/90">{label}</span>
        <div className="w-full text-[4.85px] sm:text-[5.6px]">
          {id ? (
            <HoloCard element={ENEMY_ELEMENT[id]} rarity={CARD_RARITY[baseEnemy(id)]} touchTilt={false} effects={false}>
              <EnemyCardFace id={id} />
            </HoloCard>
          ) : (
            <div className={`flex ${CARD_RATIO} w-full items-center justify-center rounded-md bg-black/40 text-xs text-stone-400`}>{t("v3.foes.none")}</div>
          )}
        </div>
        <select
          value={id ?? ""}
          onChange={(e) => onChange({ ...foes, [key]: (e.target.value || null) as EnemyId | null })}
          aria-label={label}
          style={SELECT_ARROW}
          className="w-full appearance-none rounded-full bg-stone-900/80 bg-no-repeat py-1 pl-3 pr-7 text-xs font-bold text-amber-100"
        >
          {optional && <option value="">{t("v3.foes.none")}</option>}
          {options.map((e) => (
            <option key={e} value={e}>
              {t(`v2.enemy.${e}.name`)}
            </option>
          ))}
        </select>
      </div>
    );
  };
  return (
    <section className="flex flex-col items-center gap-2 px-4">
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-bold tracking-widest text-stone-200">{t("v3.foes.title")}</h2>
        <button onClick={onAuto} className={button("primary", "sm")}>
          🎲 {t("v3.foes.auto")}
        </button>
      </div>
      <div className="flex items-start justify-center gap-3 sm:gap-5">
        {slot("shooter", t("v3.foes.shooter"), SHOOTERS, true)}
        {slot("boss", t("v3.foes.boss"), BOSSES, false)}
        {slot("guard", t("v3.foes.guard"), GUARDS, true)}
      </div>
    </section>
  );
}

/**
 * Before battle: bring 1–6 characters and choose who starts on the front line. In the campaign the stage lends its own
 * pool of cards and fixes the battle. Outside it there is a choice of stage, and the cards are either the player's own
 * (the own-cards challenge: up to as many copies of a card as they own, at most COPY_LIMIT) or, in free pick (VIPs and
 * developers), every card in the game, one of each.
 */
function LineupPicker({ t, onStart, campaign, freePick = false }: { t: T; onStart: (lineup: CharacterId[], slots: Slots, stage: StageId, mode: PoolMode, foes?: BattleState["foes"], allFoes?: boolean) => void; campaign?: CampaignStage; freePick?: boolean }) {
  const last = useBattleV3Store((st) => st.lastLineup);
  const [mode, setMode] = useState<PoolMode>(!MAGIC_VERSION_ENABLED ? "table" : last.mode === "team" ? "personal" : last.mode);
  const [stage, setStage] = useState<StageId>(campaign?.battle ?? last.stage ?? "goliath");
  // Free mode's enemy side: the stage's own by default; any boss, guard and shooter by hand, or set up automatically.
  const [foes, setFoes] = useState<FoeSetup>(() => {
    const st = campaign?.battle ?? last.stage ?? "goliath";
    return last.foes && !campaign ? { boss: stageFoes(st).boss, guard: last.foes.guard, shooter: last.foes.shooter } : stageFoes(st);
  });
  const pickStage = (st: StageId) => {
    setStage(st);
    setFoes(stageFoes(st));
  };
  // Free mode offers every card: search by name and filter by rarity.
  const [query, setQuery] = useState("");
  const [rarity, setRarity] = useState<Rarity | "all">("all");
  const unlocked = useAchievementStore((st) => st.unlocked);
  // The collection, for which cards (and how many copies) the own-cards challenge offers; read from this browser after mount.
  const collection = useProgressStore((st) => st.collection);
  const [loaded, setLoaded] = useState(!!campaign || freePick);
  const pool = campaign?.pool ?? (freePick ? freeModePool(PARTY_ORDER) : ownedPool(collection, PARTY_ORDER));
  /** One copy of each card in a stage and in free pick; the own-cards challenge may bring copies. */
  const copies = !campaign && !freePick;
  const max = campaign?.pick ?? MAX_LINEUP;
  const q = query.trim().toLowerCase();
  const matching = q ? pool.filter((id) => characterSearchText(id).includes(q)) : pool;
  const shownPool = rarity === "all" ? matching : matching.filter((id) => CARD_RARITY[id] === rarity);
  // The party last taken to this very stage (or mode); the first time, the stage's recommended party. Parties never carry
  // over from one stage to the next: the ark once met its flood without Noah.
  const [party] = useState(() => (campaign && usableLineup(useLineupStore.getState().saved[campaign.id], pool, max)) || { lineup: campaign?.recommended ?? DEFAULT_LINEUP, slots: [] });
  const [lineup, setLineup] = useState<CharacterId[]>(party.lineup);
  // A line-up drawn from the pool, in print order; the own-cards challenge may bring copies of a card (see mayBring).
  const inPool = (ids: CharacterId[]) => inPartyOrder(ids.filter((id) => pool.includes(baseCharacter(id)) && (copies || copyNumber(id) === 1)));
  const chosen = inPool(lineup);
  /** How many copies of a card are in the line-up. */
  const copiesIn = (card: CharacterId) => chosen.filter((x) => baseCharacter(x) === card).length;
  /** How many copies of a card may go to battle: in the own-cards challenge as many as the collection holds, up to COPY_LIMIT (one of a GR card); otherwise one. */
  const mayBring = (card: CharacterId) => (!copies ? 1 : isGR(card) ? OWN_GR_LIMIT : Math.max(1, Math.min(COPY_LIMIT, collection[baseCharacter(card)] ?? 0)));
  // Where everyone stands: the last formation as far as it still fits, newcomers arranged into the empty places.
  const [placement, setPlacement] = useState<Slots>(() => arrange(chosen, party.slots));
  // Outside the campaign the page is there before the save is read: then the last party of this mode, as far as the cards are still owned.
  useEffect(() => {
    if (campaign) return;
    void Promise.all([useProgressStore.persist.rehydrate(), useLineupStore.persist.rehydrate()]).then(() => {
      const owned = useProgressStore.getState().collection;
      const cards = freePick ? freeModePool(PARTY_ORDER) : ownedPool(owned, PARTY_ORDER);
      const kept = usableLineup(useLineupStore.getState().saved[lineupPlace(null, freePick)], cards, MAX_LINEUP, freePick ? undefined : (card) => Math.min(COPY_LIMIT, owned[card] ?? 0), freePick ? undefined : OWN_GR_LIMIT);
      if (kept) {
        setLineup(kept.lineup);
        setPlacement(kept.slots);
      }
      setLoaded(true);
    });
  }, [campaign, freePick]);
  const slots = arrange(chosen, placement);
  /** The card picked in the formation, waiting for the place it moves to. */
  const [picked, setPicked] = useState<CharacterId | null>(null);
  // Up to six characters go to battle, one card per person (free mode may bring copies of the same card), and in the
  // own-cards challenge one GR card: picking another card of the same person, or another GR card, swaps it in.
  const full = chosen.length >= max;
  const twins = (id: CharacterId) => chosen.filter((x) => baseCharacter(x) !== id && (personOf(baseCharacter(x)) === personOf(id) || (copies && isGR(x) && isGR(id))));
  const change = (next: CharacterId[]) => {
    setLineup(next);
    setPlacement(arrange(inPool(next), slots));
    setPicked(null);
  };
  const recommended = campaign?.recommended ?? [];
  const isRecommended = chosen.length === recommended.length && recommended.every((id) => chosen.includes(id));
  const takeRecommended = () => {
    setLineup(recommended);
    setPlacement(arrange(recommended));
    setPicked(null);
  };
  const toggle = (id: CharacterId) =>
    change(copiesIn(id) ? lineup.filter((x) => baseCharacter(x) !== id) : twins(id).length ? [...lineup.filter((x) => !twins(id).includes(x)), id] : !full ? [...lineup, id] : lineup);
  /** One more copy of a card, or one fewer (the last one out leaves the card out). */
  const addCopy = (id: CharacterId) => !full && copiesIn(id) < mayBring(id) && change([...lineup, copyOf(id as BaseCharacterId, copiesIn(id) + 1)]);
  const dropCopy = (id: CharacterId) => (copiesIn(id) > 1 ? change(lineup.filter((x) => x !== copyOf(id as BaseCharacterId, copiesIn(id)))) : toggle(id));
  /** Free mode, a card owned more than once and in the line-up: how many copies of it go. */
  const copyStepper = (id: CharacterId) =>
    copiesIn(id) > 0 &&
    mayBring(id) > 1 && (
      <div className="flex items-center gap-1 rounded-full bg-[#d4b35f]/15 px-1 text-xs font-bold text-[#efe2bd]" title={t("v3.lineup.copies", { n: mayBring(id) })}>
        <button onClick={() => dropCopy(id)} aria-label={t("v3.lineup.fewer")} className="h-6 w-6 rounded-full hover:bg-white/10">
          −
        </button>
        <span className="tabular-nums">×{copiesIn(id)}</span>
        <button onClick={() => addCopy(id)} disabled={full || copiesIn(id) >= mayBring(id)} aria-label={t("v3.lineup.more")} className="h-6 w-6 rounded-full hover:bg-white/10 disabled:opacity-40">
          +
        </button>
      </div>
    );
  const place = (to: number) => {
    const here = slots[to];
    if (!picked) return setPicked(here);
    if (picked !== here) {
      const next = [...slots];
      next[slots.indexOf(picked)] = here;
      next[to] = picked;
      setPlacement(next);
    }
    setPicked(null);
  };
  const stageArt = campaign?.art ?? STAGE_ART[stage];
  // Which part of the art the background shows (the wilderness keeps Satan's head in view).
  const artFocus = campaign?.artFocus ?? stageOfBattle(stage)?.artFocus;
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // The background is fixed to the screen (the picker page is very long in free mode), so the spotlight follows the pointer on screen.
    e.currentTarget.style.setProperty("--mouse-x", `${e.clientX}px`);
    e.currentTarget.style.setProperty("--mouse-y", `${e.clientY}px`);
  };

  return (
    <div
      onPointerMove={onPointerMove}
      className="relative flex min-h-[calc(100dvh-var(--bar))] flex-1 flex-col items-center justify-center gap-3 bg-stone-950 py-4 sm:gap-4 sm:py-6 overflow-hidden"
    >
      {/* ===== 背景 4 層架構 ===== */}
      {/* [底層 1] 放大關卡專屬場景照片（每關不同背景照片） */}
      {stageArt && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={asset(stageArt)}
            alt=""
            className="h-full w-full object-cover scale-110 filter transition-all duration-700"
            style={{ objectPosition: artFocus }}
          />
        </div>
      )}

      {/* [中層 2] 黑色半透明遮罩（壓暗場景，強化氛圍與卡牌數字辨識度） */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-black/45" />

      {/* [中層 3] 暗紅至暗藍色半透明遮罩（暗紅暗藍半透明約70% 中間區域50%） */}
      <div className="pointer-events-none fixed inset-0 z-0 bq-red-blue-mask" />

      {/* 支援滑鼠滑過：中心區域半透明，讓使用者稍微看清背景照片 */}
      {stageArt && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bq-reveal-spotlight">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={asset(stageArt)}
            alt=""
            className="h-full w-full object-cover scale-110 filter brightness-105"
            style={{ objectPosition: artFocus }}
          />
        </div>
      )}

      {/* [頂層 4] 黑色半透明點（70%透明、空隙100%透光、空隙縮小至約3px更密集） */}
      <div className="pointer-events-none fixed inset-0 z-0 bq-black-dots-dense" />

      {/* 支援滑鼠滑過：區域周邊色點發光效果 */}
      <div className="pointer-events-none fixed inset-0 z-0 bq-glowing-dots-dense" />

      <div className="relative z-10 flex flex-col items-center justify-center gap-3 sm:gap-4 w-full">
        <div className="px-4 pt-9 text-center sm:pt-0">
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{campaign ? t(`v3.campaign.${campaign.id}.name`) : t("v3.lineup.title")}</h1>
          <p className="mt-1 max-w-md text-sm text-stone-300">{campaign ? t("v3.campaign.pick", { n: max, m: pool.length }) : t("v3.lineup.hint")}</p>
          {campaign && (
            <button onClick={takeRecommended} disabled={isRecommended} className={`${button("secondary", "sm")} mt-2`}>
              {t("v3.lineup.recommended")}
            </button>
          )}
          {campaign ? (
            <GuideTip step="lineup" params={{ n: max }} className="mx-auto mt-3 max-w-md" />
          ) : (
            copies && loaded && pool.length > 0 && <GuideTip step="own" className="mx-auto mt-3 max-w-md" />
          )}
        </div>

      {/* Stage (free mode only; a campaign stage fixes it) */}
      {!campaign && (
      <>
      {/* On a phone the eight stages take four rows of chips: one drop-down instead. */}
      <select
        value={stage}
        onChange={(e) => pickStage(e.target.value as StageId)}
        aria-label={t("v3.stage.title")}
        style={SELECT_ARROW}
        className="w-full max-w-xs rounded-full bg-[#d4b35f]/15 pl-4 pr-9 py-1.5 text-center text-base appearance-none bg-no-repeat font-bold text-[#efe2bd] focus:outline-none sm:hidden"
      >
        {STAGE_ORDER.map((st) => (
          <option key={st} value={st}>
            {t(`v3.stage.${st}`)}
          </option>
        ))}
      </select>
      <div role="radiogroup" aria-label={t("v3.stage.title")} className="hidden flex-wrap justify-center gap-2 px-4 sm:flex">
        {STAGE_ORDER.map((st) => (
          <button
            key={st}
            role="radio"
            aria-checked={stage === st}
            onClick={() => pickStage(st)}
            className={chip(stage === st)}
          >
            {t(`v3.stage.${st}`)}
          </button>
        ))}
      </div>
      <FoePicker
        t={t}
        foes={foes}
        onChange={(f) => {
          setFoes(f);
          setStage(stageOfBoss(f.boss));
        }}
        onAuto={() => {
          const f = autoFoes(chosen.length ? chosen : PARTY_ORDER.slice(0, 3));
          setFoes(f);
          setStage(stageOfBoss(f.boss));
        }}
      />
      </>
      )}

      {copies && loaded && pool.some(isGR) && <p className="px-4 text-center text-sm text-stone-300">{t("v3.lineup.grLimit", { n: OWN_GR_LIMIT })}</p>}

      {/* Full character cards; 2 rows of 3 in campaign mode (top 3, bottom 3). */}
      {!campaign && loaded && pool.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-stone-300">{t("v3.lineup.noCards")}</p>
      ) : campaign || pool.length <= 6 ? (
        <div className="grid grid-cols-3 gap-2 sm:gap-4 md:gap-6 justify-items-center max-w-4xl mx-auto px-2 sm:px-4 py-2">
          {pool.map((id) => {
            const on = copiesIn(id) > 0;
            return (
              <div key={id} className="flex flex-col items-center gap-1.5 sm:gap-2">
                <button
                  onClick={() => toggle(id)}
                  aria-pressed={on}
                  className={`relative w-[110px] text-left text-[5.15px] transition sm:w-[170px] sm:text-[8px] md:w-[195px] md:text-[9.15px] lg:w-[215px] lg:text-[10.1px] ${on ? "" : "opacity-45 grayscale"}`}
                >
                  <HoloCard element={CHARACTER_ELEMENT[id]} rarity={CARD_RARITY[id]} touchTilt={false} figure={figureArea(id)}>
                    <CharacterCardFace id={id} />
                  </HoloCard>
                </button>
                <div className="flex w-full flex-col items-center justify-center gap-1 sm:flex-row sm:gap-1.5">
                  <button
                    onClick={() => toggle(id)}
                    disabled={!on && full && !twins(id).length}
                    className={`${chip(on, "sm")} w-full max-w-[90px] sm:w-auto sm:max-w-none`}
                  >
                    {on ? t("v3.lineup.in") : t("v3.lineup.out")}
                  </button>
                  {copyStepper(id)}
                </div>
                {/* A stage lends its cards: which of them are the player's own as well? */}
                {campaign && (
                  <span className="text-xs text-stone-300">{(collection[id] ?? 0) > 0 ? t("v3.lineup.owned", { n: collection[id]! }) : t("v3.lineup.lent")}</span>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <>
        {/* Search and rarity share one row on a phone (the rarity as a drop-down); on wider screens the rarity is a row of tabs below. */}
        <div className="flex w-full max-w-sm items-center gap-2 px-4 sm:justify-center">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("v3.demo.search")}
            aria-label={t("v3.demo.search")}
            className="min-w-0 flex-1 rounded-full border-2 border-stone-500 bg-stone-900/80 px-4 py-2 text-base text-stone-100 placeholder:text-stone-500 focus:border-amber-300 focus:outline-none sm:text-sm"
          />
          <select
            value={rarity}
            onChange={(e) => setRarity(e.target.value as Rarity | "all")}
            aria-label={t("v3.demo.filter")}
            style={SELECT_ARROW}
            className="shrink-0 rounded-full bg-[#d4b35f]/15 pl-3 pr-8 py-2 text-base appearance-none bg-no-repeat font-bold text-[#efe2bd] focus:outline-none sm:hidden"
          >
            {(["all", ...USED_TIERS] as const).map((f) => (
              <option key={f} value={f}>
                {f === "all" ? t("v3.demo.all") : f} {f === "all" ? matching.length : matching.filter((id) => CARD_RARITY[id] === f).length}
              </option>
            ))}
          </select>
        </div>
        <div role="tablist" aria-label={t("v3.demo.filter")} className="hidden flex-wrap justify-center gap-2 px-4 sm:flex">
          {(["all", ...USED_TIERS] as const).map((f) => {
            const count = f === "all" ? matching.length : matching.filter((id) => CARD_RARITY[id] === f).length;
            return (
              <button
                key={f}
                role="tab"
                aria-selected={rarity === f}
                onClick={() => setRarity(f)}
                className={chip(rarity === f)}
              >
                {f === "all" ? t("v3.demo.all") : f} <span className="opacity-60">{count}</span>
              </button>
            );
          })}
        </div>
        {/* Laid out in a wrapping grid, as in the card demo. */}
        <div className="grid w-full max-w-7xl grid-cols-[repeat(auto-fill,minmax(220px,1fr))] justify-items-center gap-x-4 gap-y-6 px-2 py-4">
          {shownPool.length === 0 && loaded && (
            <p className="col-span-full py-8 text-sm text-stone-400">{t("v3.demo.noMatch")}</p>
          )}
          {shownPool.map((id) => {
            const on = copiesIn(id) > 0;
            return (
              <div key={id} className="flex flex-col items-center gap-2">
                <button
                  onClick={() => toggle(id)}
                  aria-pressed={on}
                  className={`relative w-[220px] text-left text-[10.3px] transition sm:w-[200px] sm:text-[9.35px] lg:w-[220px] lg:text-[10.3px] ${on ? "" : "opacity-45 grayscale"}`}
                >
                  <Nearby className="aspect-[63/88] w-full">
                    <PictureSizeContext.Provider value="thumb">
                      <HoloCard element={CHARACTER_ELEMENT[id]} rarity={CARD_RARITY[id]} touchTilt={false} figure={figureArea(id)}>
                        <CharacterCardFace id={id} />
                      </HoloCard>
                    </PictureSizeContext.Provider>
                  </Nearby>
                </button>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => toggle(id)}
                    disabled={!on && full && !twins(id).length}
                    className={chip(on, "sm")}
                  >
                    {on ? t("v3.lineup.in") : t("v3.lineup.out")}
                  </button>
                  {copyStepper(id)}
                </div>
              </div>
            );
          })}
        </div>
        </>
      )}

      {/* Which energy rules: the free digital version (MP and SP) or the tabletop version (energy cards under characters). */}
      {MAGIC_VERSION_ENABLED && (
      <div role="radiogroup" aria-label={t("v3.mode.title")} className="flex flex-wrap justify-center gap-2 px-4">
        {(["personal", "table"] as PoolMode[]).map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={mode === m}
            onClick={() => setMode(m)}
            title={t(`v3.mode.${m}.desc`)}
            className={chip(mode === m)}
          >
            {t(`v3.mode.${m}`)}
          </button>
        ))}
      </div>
      )}
      <p className="max-w-md px-4 text-center text-xs text-stone-300">{t(`v3.mode.${mode}.desc`)}</p>

      {chosen.length > 0 && <FormationPicker t={t} slots={slots} picked={picked} onPlace={place} onAuto={() => (setPlacement(arrange(chosen)), setPicked(null))} />}

      {/* One character may duel the boss alone, or face the whole enemy side. */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={() => onStart(chosen, slots, stage, mode, campaign || isStageOwn(foes) ? undefined : { guard: foes.guard, shooter: foes.shooter })}
          disabled={!chosen.length}
          className={button("primary", "lg")}
        >
          {chosen.length === 1 ? t("v3.lineup.startSolo") : chosen.length ? t("v3.lineup.start") : t("v3.lineup.need")}
        </button>
        {chosen.length === 1 && (
          <button
            onClick={() => onStart(chosen, slots, stage, mode, campaign || isStageOwn(foes) ? undefined : { guard: foes.guard, shooter: foes.shooter }, true)}
            className={button("secondary", "lg")}
          >
            {t("v3.lineup.startAll")}
          </button>
        )}
      </div>

      <p className="mx-4 max-w-md rounded-lg bg-stone-950/75 px-3 py-2 text-center text-xs text-stone-200">{t("v3.unfinished.note")}</p>

      {/* Achievements, one compact line each (details on hover) */}
      {!campaign && (
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 text-xs">
        <span className="font-bold uppercase tracking-widest text-stone-400">{t("v3.ach.title")}</span>
        {ACHIEVEMENTS.map((id: AchievementId) => {
          const got = unlocked.includes(id);
          return (
            <span key={id} title={t(`v3.ach.${id}.desc`)} className={got ? "text-amber-100" : "text-stone-500"}>
              {got ? "🏆" : "🔒"} {t(`v3.ach.${id}.name`)} <span className="text-stone-500">· {t(`v3.ach.${id}.desc`)}</span>
            </span>
          );
        })}
      </div>
      )}

      <Link href={campaign ? "/campaign" : "/"} className={button("secondary")}>
        {campaign ? `← ${t("v3.campaign.list")}` : t("v2.ui.backHome")}
      </Link>
      </div>
    </div>
  );
}

/** freePick: every card in the game, one of each (VIPs and developers); otherwise outside the campaign, the player's own cards. */
export function BattleV3Screen({ campaign, freePick = false }: { campaign?: CampaignStageId; freePick?: boolean }) {
  const t = useT();
  const { board, resolving, auto, setAuto, start, restart, pickLineup, play, playAll, draw, drawAll, cast, basic, move, endTurn, newAchievements, drop, dropPoints, enter, interlude, nextRound, hellRound, autoSpeed, setAutoSpeed } = useBattleV3Store();
  const inCampaign = useBattleV3Store((st) => st.campaign);
  const inFreePick = useBattleV3Store((st) => st.freePick);
  const stage = campaign ? campaignStage(campaign) : undefined;
  const b = board?.battle;
  const stageArt = stage?.art ?? (b ? STAGE_ART[b.stage] : undefined);
  const artFocus = stage?.artFocus ?? (b ? stageOfBattle(b.stage)?.artFocus : undefined);
  // The stage after this one, when it is open (an old save may have cleared this stage without the ones before it).
  const after = campaign ? nextStage(campaign) : null;
  const next = useProgressStore((st) => (after && isUnlocked(after, st.cleared) ? after : null));
  const [pending, setPending] = useState<Pending | null>(null);
  /** The character whose skill view is open. */
  const [acting, setActing] = useState<CharacterId | null>(null);
  /** A character using this turn's free move: the next tap on a place (or the card standing in it) is where they go. */
  const [moving, setMoving] = useState<CharacterId | null>(null);
  /** Character whose full card is shown enlarged. */
  const [viewing, setViewing] = useState<CharacterId | null>(null);
  /** Enemy whose card is shown enlarged. */
  const [viewingEnemy, setViewingEnemy] = useState<EnemyId | null>(null);
  /** Scripture card shown enlarged. */
  const [viewingScripture, setViewingScripture] = useState<{ uid?: number; card: CardId } | null>(null);
  const [scale] = useState(savedScale);
  const [showLog, setShowLog] = useState(false);
  useEffect(() => setAutoSpeed(savedSpeed()), [setAutoSpeed]);
  // The stage this battle belongs to, and whether it is played in two rounds (then which round this is)
  const resultStage = b ? stageOfBattle(b.stage) : stage ?? CAMPAIGN[0];
  const inRounds = b && resultStage.before && (b.stage === resultStage.before || b.stage === resultStage.hell || (b.stage === resultStage.battle && campaign)) ? resultStage : null;
  // The hell level, offered once the stage is cleared (see CampaignStage.hell).
  const inHell = !!b && b.stage === resultStage.hell;
  const canHell = !!campaign && !!b && b.result === "victory" && !interlude && !!resultStage.hell && b.stage === resultStage.battle;
  const [showResult, setShowResult] = useState(true);
  // Sound effects: whatever changed in the battle since the last look decides what is heard.
  const lastBattle = useRef<BattleState | null>(null);
  const { popups, add: addPopups } = usePopups();
  const field = useCamera();
  const [strikes, setStrikes] = useState(0); // how many times the enemy side has struck
  useEffect(() => {
    const prev = lastBattle.current;
    lastBattle.current = b ?? null;
    if (b && prev !== b) {
      playSfxSequence(sfxEvents(prev, b));
      const deltas = battleDeltas(prev, b);
      addPopups(deltas); // and the numbers that float over the cards
      // An ally losing HP (our own moves do not hurt us) means the enemy side struck.
      if (prev && deltas.some((d) => d.kind === "damage" && b.lineup.includes(d.id as CharacterId))) setStrikes((n) => n + 1);
    }
  }, [b, addPopups]);
  const [leaving, setLeaving] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  // Achievements live in localStorage; read them after mount so the prerendered page matches.
  useEffect(() => {
    void useAchievementStore.persist.rehydrate();
  }, []);
  // Play background music during battle, smooth fade out when exiting
  const bgmTrack = stageBgm(campaign ?? b?.stage);
  useEffect(() => {
    playBattleBgm(bgmTrack);
    return () => {
      stopBattleBgm();
    };
  }, [bgmTrack]);
  // Entering a campaign stage (or free mode) starts from its line-up; coming back to the same one keeps the battle.
  // An unfinished battle somewhere else is not thrown away without asking.
  const elsewhere = useBattleV3Store((st) => isUnfinished(st) && (st.campaign !== (campaign ?? null) || st.freePick !== freePick));
  useEffect(() => {
    if (!elsewhere) enter(campaign ?? null, freePick);
  }, [campaign, freePick, enter, elsewhere]);
  // Esc closes whatever is open: the enlarged card, the action panel, or targeting.
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setViewing(null);
      setViewingEnemy(null);
      setViewingScripture(null);
      setActing(null);
      setPending(null);
      setMoving(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  // The first-steps guide: what the player has done needs no tip, and the tip for now stands in the middle of the table.
  const guideSeen = useGuideStore((st) => st.seen);
  const guideOn = useGuideStore((st) => st.status === "active");
  useEffect(() => {
    if (!guideOn) return;
    const { see } = useGuideStore.getState();
    if (campaign) see("start");
    if (!board) return;
    see(campaign ? "lineup" : "own", ...doneInBattle(board), ...(auto ? (["auto"] as const) : []));
  }, [guideOn, board, auto, campaign]);
  const tip = guideOn && board && !auto && !resolving ? battleTip(board, guideSeen) : null;
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [b?.log.length, showLog]);

  if (elsewhere)
    return (
      <main className="flex flex-1 items-center justify-center p-4">
        <section aria-label={t("v3.unfinished.title")} className="flex w-full max-w-xs flex-col gap-3 rounded-2xl border border-stone-600 bg-stone-900 p-5 text-center">
          <h1 className="text-lg font-black text-stone-100">{t("v3.unfinished.title")}</h1>
          <p className="text-sm text-stone-300">{t("v3.unfinished.desc", { place: t(inCampaign ? `v3.campaign.${inCampaign}.name` : inFreePick ? "nav.freePick" : "nav.free") })}</p>
          <Link href={inCampaign ? `/campaign/${inCampaign}` : inFreePick ? "/free-pick" : "/battle-v3"} className={button("primary")}>
            {t("v3.unfinished.back")}
          </Link>
          <button onClick={() => enter(campaign ?? null, freePick)} className={button("secondary")}>
            {t("v3.unfinished.drop")}
          </button>
        </section>
      </main>
    );
  if (inCampaign !== (campaign ?? null) || inFreePick !== freePick) return null; // until enter() has switched
  if (!board || !b) return <LineupPicker t={t} onStart={start} campaign={stage} freePick={freePick} />;

  const locked = resolving || auto || b.result !== "ongoing";
  const open = acting && board.lineup.includes(acting) && !pending ? acting : null;
  const onSkill = (skill: SkillId) => {
    const who = acting ?? undefined;
    setActing(null);
    const targets = boardSkillTargets(board, skill, who);
    if (targets.length) setPending({ skill, targets, who });
    else cast(skill, undefined, who);
  };
  const onTarget = (target: Target) => {
    if (pending?.basic) basic(pending.basic, target as EnemyId);
    else if (pending) cast(pending.skill, target, pending.who);
    setPending(null);
  };
  /** The free basic attack: pick the target when there is more than one, otherwise attack at once. */
  const onBasic = (who: CharacterId) => {
    setActing(null);
    const targets = attackableEnemies(b);
    if (targets.length > 1) setPending({ skill: Object.keys(SKILLS)[0] as SkillId, targets, basic: who });
    else if (targets.length === 1) basic(who, targets[0]);
  };
  const onCharacter = (id: CharacterId) => {
    if (pending?.targets.includes(id)) return onTarget(id);
    if (pending) return setPending(null); // tapping a card that is not a target gives up choosing
    if (moving) return moveInto(slotOf(board, id));
    setActing(open === id ? null : id);
  };
  /** Where the moving character goes (tapping anywhere else gives up moving). */
  const moveInto = (to: number) => {
    const who = moving;
    setMoving(null);
    if (who && canMove(board, who, to)) move(who, to);
  };
  /** One place of our formation: the character standing there, or an empty place (a target while someone moves). */
  const place = (i: number) => {
    const id = board.slots[i];
    if (!id)
      return (
        <EmptyPlace key={i} label={t("v3.ui.emptySlot")} active={!!moving && canMove(board, moving, i)} onClick={() => (moving ? moveInto(i) : setActing(null))} />
      );
    return (
      <CharacterSlot
        key={i}
        board={board}
        id={id}
        t={t}
        className={i < ROW ? "z-10" : ""}
        dim={i >= ROW}
        highlight={!!pending?.targets.includes(id) || (!!moving && canMove(board, moving, i))}
        onClick={() => onCharacter(id)}
      />
    );
  };
  const lastHit = [...b.log].reverse().find((l) => l.key === "v2.log.attack" || l.key === "v2.log.slingStone");
  const order: EnergyKind[] = ["faith", "attack", "guard"];
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
  };

  return (
    <PoolModeContext.Provider value={b.pools}>
    <BattleFxContext.Provider value={{ popups, strikes }}>
    <div
      onPointerMove={onPointerMove}
      onClick={() => {
        setActing(null);
        setPending(null); // a tap on the empty table gives up choosing a target
        setMoving(null);
      }}
      className="relative flex min-h-[calc(100dvh-var(--bar))] flex-1 flex-col overflow-x-clip bg-stone-950 sm:flex-row short:flex-row"
    >
      {/* ===== 背景 4 層架構 ===== */}
      {/* [底層 1] 放大關卡專屬場景照片（每關不同背景照片） */}
      {stageArt && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={asset(stageArt)}
            alt=""
            className="h-full w-full object-cover scale-110 filter transition-all duration-700"
            style={{ objectPosition: artFocus }}
          />
        </div>
      )}

      {/* [中層 2] 黑色半透明遮罩（壓暗場景，強化氛圍與卡牌數字辨識度） */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-black/45" />

      {/* [中層 3] 暗紅至暗藍色半透明遮罩（暗紅暗藍半透明約70% 中間區域50%） */}
      <div className="pointer-events-none absolute inset-0 z-0 bq-red-blue-mask" />

      {/* 支援滑鼠滑過：中心區域半透明，讓使用者稍微看清背景照片 */}
      {stageArt && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bq-reveal-spotlight">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={asset(stageArt)}
            alt=""
            className="h-full w-full object-cover scale-110 filter brightness-105"
            style={{ objectPosition: artFocus }}
          />
        </div>
      )}

      {/* [頂層 4] 黑色半透明點（70%透明、空隙100%透光、空隙縮小至約3px更密集） */}
      <div className="pointer-events-none absolute inset-0 z-0 bq-black-dots-dense" />

      {/* 支援滑鼠滑過：區域周邊色點發光效果 */}
      <div className="pointer-events-none absolute inset-0 z-0 bq-glowing-dots-dense" />

      {/* ---------- Board: enemies, message, our characters (and the hand on phones) ---------- */}
      {/* On a phone on its side: our formation on the left, the table in the middle, the enemy on the right. */}
      <main ref={field} className="bq-field relative z-10 flex min-w-0 flex-1 flex-col justify-center gap-1 py-2 short:flex-row-reverse short:items-center short:justify-between short:gap-0 short:py-1">
        <EnemyPlans b={b} front={leader(board)} t={t} className="sticky top-[var(--bar)] z-30 -mt-2 grid auto-cols-fr grid-flow-col bg-stone-950/85 px-2 py-1 sm:hidden short:hidden" />

        {/* The enemy's formation: its back row (the boss, and the shooter) above, its front row (the guard) below */}
        <section className="relative flex flex-col items-center gap-1 px-2 pt-3 sm:px-4 short:gap-5 short:px-1.5">
          {inRounds && (
            <div className="absolute left-2 top-1 z-10 rounded-full bg-black/50 px-3 py-0.5 text-xs font-bold text-[#f2d27a]">
              {t(`v3.round.${inRounds.id}.${b.stage === inRounds.before ? "first" : inHell ? "hell" : "second"}`)}
            </div>
          )}
          <FormationLane label={t("v3.ui.enemyBack")} row="enemyBack">
            {!isDuel(board) && shooterOf(b) && (!SUMMONED.has(b.stage) || enemyAlive(b, shooterOf(b)!)) && (
              <EnemyCard b={b} front={leader(board)} id={shooterOf(b)!} t={t} pending={pending} onTarget={() => onTarget(shooterOf(b)!)} onView={() => setViewingEnemy(shooterOf(b)!)} />
            )}
            <EnemyCard b={b} front={leader(board)} id={bossOf(b)} t={t} pending={pending} onTarget={() => onTarget(bossOf(b))} onView={() => setViewingEnemy(bossOf(b))} />
          </FormationLane>
          {!isDuel(board) && guardOf(b) && (!SUMMONED.has(b.stage) || enemyAlive(b, guardOf(b)!)) && (
            <FormationLane label={t("v3.ui.enemyFront")} row="enemyFront">
              {[guardOf(b)!, ...board.aides].map((e) => (
                <EnemyCard key={e} b={b} front={leader(board)} id={e} t={t} inFront pending={pending} onTarget={() => onTarget(e)} onView={() => setViewingEnemy(e)} />
              ))}
            </FormationLane>
          )}
        </section>

        {/* The table between the two sides: what is happening, the energy deck as one stack, the hand fanned beside it */}
        <section className="flex flex-col items-center gap-1 px-3 py-1 lg:flex-row lg:justify-center lg:gap-6 short:w-[10.2rem] short:shrink-0 short:px-0">
          <EnemyPlans b={b} front={leader(board)} t={t} className="hidden w-full short:grid" />
          <div className="relative z-10 min-h-5 max-w-xl text-center text-[11px] font-semibold leading-tight text-amber-100 sm:text-sm lg:w-64 lg:text-right">
            {moving ? (
              <span className="text-emerald-200">{t("v3.ui.chooseSlot")}</span>
            ) : pending ? (
              <span className="text-emerald-200">
                {pending.basic ? t("v3.basic.name") : t(`v2.skill.${pending.skill}.name`)} · {t("v2.ui.chooseTarget")}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setPending(null);
                  }}
                  className={`ml-2 ${button("important", "sm")}`}
                >
                  ✕ {t("v2.ui.cancel")}
                </button>
              </span>
            ) : tip ? (
              <GuideTip key={tip} step={tip} small params={{ n: R.table.attachPerTurn }} />
            ) : lastHit ? (
              t(lastHit.key, lastHit.params)
            ) : !b.hand.length && canDrawOnBoard(board) ? (
              <span className="text-amber-200">{t("v3.deck.hint")}</span>
            ) : (
              <span className="text-stone-300">{t("v3.ui.tapCharacter")}</span>
            )}
          </div>
          <TableDeck board={board} t={t} disabled={locked || !!pending} onDraw={draw} onDrawAll={drawAll} onInspect={(target) => setViewingScripture(target)} />
        </section>

        {/* Our formation: the front row faces the enemy, the back row stands behind it */}
        <section className="flex flex-col items-center gap-2 px-2 pb-2 sm:px-4 short:px-1.5 short:pb-0 short:pt-3">
          <FormationLane label={t("v3.ui.front")} row="front">
            {Array.from({ length: ROW }, (_, i) => place(i))}
          </FormationLane>
          <FormationLane label={t("v3.ui.back")} row="back">
            {Array.from({ length: SLOTS - ROW }, (_, i) => place(ROW + i))}
          </FormationLane>
        </section>

      </main>

      {/* ---------- Controls: side rail on desktop, bottom bar on phones ---------- */}
      <aside
        onClick={(e) => e.stopPropagation()}
        className="sticky bottom-0 z-30 flex items-center gap-1.5 border-t border-white/10 bg-stone-950/95 px-2 pb-[calc(0.5rem+var(--safe-b))] pt-2 [&>button]:pointer-coarse:min-h-10 sm:static sm:z-10 sm:w-44 sm:flex-col sm:items-stretch sm:justify-center sm:gap-3 sm:border-l sm:border-t-0 sm:bg-black/40 sm:px-3 sm:py-2 short:static short:z-10 short:w-[6.5rem] short:flex-col short:items-stretch short:justify-center short:gap-2 short:border-l short:border-t-0 short:bg-black/40 short:px-2 short:pb-2"
      >
        {b.pools !== "team" ? (
          <div className="hidden text-center text-[10px] leading-snug text-stone-400 sm:block short:hidden">
            {t(b.pools === "table" ? "v3.pool.hintTable" : "v3.pool.hint")}
            {b.pools === "table" && <div className="mt-1 font-bold text-amber-200">{t("v3.pool.attached", { n: b.attached, m: R.table.attachPerTurn })}</div>}
          </div>
        ) : (
        <div className="flex gap-1.5 sm:justify-between">
          {order.map((k) => (
            <div key={k} title={t(`v2.energy.${k}.desc`)} className={`flex h-9 w-9 flex-col items-center justify-center rounded-full border-2 sm:h-11 sm:w-11 ${ENERGY_RING[k]}`}>
              <EnergyIcon kind={k} className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5 object-contain" />
              <span className="text-sm font-black leading-none">{b.energy[k]}</span>
            </div>
          ))}
        </div>
        )}
        <button
          onClick={playAll}
          disabled={locked || !b.hand.length || b.pools !== "team"}
          className={`${button("secondary", "sm")} !hidden ${b.pools !== "team" ? "" : "sm:!inline-flex"}`}
        >
          {t("v2.ui.playAll")}
        </button>
        <div className="hidden justify-between text-[11px] text-stone-400 sm:flex short:hidden">
          <span>
            {t("v3.ui.deck")} {b.deck.length}
          </span>
          <span>
            {t("v3.ui.discard")} {b.discard.length}
          </span>
        </div>
        <button
          onClick={() => {
            setPending(null);
            setAuto(!auto);
          }}
          disabled={b.result !== "ongoing"}
          className={`${chip(auto, "sm")} shrink-0 sm:text-sm short:px-1 short:text-xs`}
        >
          {auto ? t("v2.ui.autoOn") : t("v2.ui.autoOff")}
        </button>
        <button
          onClick={() => setAutoSpeed(autoSpeed === 1 ? 2 : 1)}
          aria-label={t("v3.ui.autoSpeed")}
          title={t("v3.ui.autoSpeed")}
          className={`${button("secondary", "sm")} shrink-0 font-black tabular-nums sm:text-sm`}
        >
          {autoSpeed}x
        </button>
        <button
          onClick={() => {
            setPending(null);
            setActing(null);
            endTurn();
          }}
          disabled={locked}
          className={`${button("important")} min-w-0 flex-1 sm:flex-none sm:py-2.5 sm:text-base short:flex-none short:px-2 short:text-sm`}
        >
          {resolving ? t("v2.ui.resolving") : t("v2.ui.endTurn")}
        </button>
        <button onClick={() => setShowLog(!showLog)} aria-label={showLog ? t("v3.ui.hideLog") : t("v3.ui.showLog")} className={`${button("secondary", "sm")} shrink-0 short:px-1`}>
          <ScrollText size={18} aria-hidden className="sm:hidden short:hidden" />
          <span className="hidden sm:inline short:inline">{showLog ? t("v3.ui.hideLog") : t("v3.ui.showLog")}</span>
        </button>
        {b.result === "ongoing" && (
          <button onClick={() => setLeaving(true)} aria-label={t("v3.leave.button")} className={`${button("secondary", "sm")} shrink-0 short:px-1`}>
            <LogOut size={18} aria-hidden className="sm:hidden short:hidden" />
            <span className="hidden sm:inline short:inline">{t("v3.leave.button")}</span>
          </button>
        )}
      </aside>

      {/* Leaving in the middle of a battle: the battle is not kept. */}
      {leaving && b.result === "ongoing" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setLeaving(false)}>
          <div role="dialog" aria-label={t("v3.leave.title")} onClick={(e) => e.stopPropagation()} className="flex w-full max-w-xs flex-col gap-3 rounded-2xl border border-stone-600 bg-stone-900 p-5 text-center">
            <h2 className="text-lg font-black text-stone-100">{t("v3.leave.title")}</h2>
            <p className="text-sm text-stone-300">{t("v3.leave.desc")}</p>
            <button onClick={() => setLeaving(false)} className={button("primary")}>
              {t("v3.leave.stay")}
            </button>
            <button
              onClick={() => {
                setLeaving(false);
                setPending(null);
                setActing(null);
                setShowResult(true);
                pickLineup();
              }}
              className={button("secondary")}
            >
              {t("v3.lineup.change")}
            </button>
            <Link href={campaign ? "/campaign" : "/"} onClick={pickLineup} className={button("secondary")}>
              {campaign ? t("v3.campaign.list") : t("v2.ui.backHome")}
            </Link>
          </div>
        </div>
      )}

      {/* Skill view for the selected character */}
      {open && (
        <SkillFocus
          board={board}
          id={open}
          t={t}
          locked={locked}
          onSkill={onSkill}
          onBasic={() => onBasic(open)}
          onMove={() => {
            setActing(null);
            setMoving(open);
          }}
          onClose={() => setActing(null)}
        />
      )}

      {/* Enlarged scripture card (比照角色卡比例與技能按鈕) */}
      {viewingScripture && (() => {
        const cardId = viewingScripture.card;
        const cardDef = CARDS_V2[cardId];
        const { energy: kind, amount } = cardDef;
        const blocked = b ? cardBlockReason(b, cardId) : null;
        const inHand = viewingScripture.uid !== undefined && b?.hand.some((c) => c.uid === viewingScripture.uid);
        const playable = inHand && !locked && !blocked;

        return (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setViewingScripture(null);
            }}
            className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-black/85 p-4 pt-12 backdrop-blur-sm max-sm:pt-[calc(var(--bar)+1.75rem)] short:pb-3 short:pt-[calc(var(--bar)+1.75rem)]"
          >
            <div className="my-auto flex max-w-full flex-col items-center gap-4 lg:flex-row lg:items-center short:flex-row">
              {/* Enlarged card container with spring pop-in matching character card */}
              <motion.div
                initial={{ scale: 0.55, y: 60, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 22 }}
                onClick={(e) => e.stopPropagation()}
                className={`relative shrink-0 ${BATTLE_VIEWER}`}
                style={viewerStyle(scale)}
              >
                <PictureSizeContext.Provider value="full">
                  <HoloCard element={ENERGY_ELEMENT[kind]} rarity="N">
                    <ScriptureCardFace id={cardId} />
                  </HoloCard>
                </PictureSizeContext.Provider>
                <CardShine />

                {/* Energy Amount Badge */}
                <div className={`absolute -right-3 -top-3 z-30 flex items-center gap-1.5 ${b && b.pools !== "team" ? "[filter:drop-shadow(0_1px_3px_rgb(0_0_0/0.9))]" : "rounded-full border-2 border-white bg-slate-900/95 px-3 py-1 shadow-xl"}`}>
                  {b && b.pools !== "team" ? (
                    cardEffect(kind, amount, b.pools, cardId).disc ? (
                      <EnergyDisc kind={cardEffect(kind, amount, b.pools, cardId).disc!} className="h-12 w-12 text-3xl">
                        {cardEffect(kind, amount, b.pools, cardId).text}
                      </EnergyDisc>
                    ) : (
                      <span className="text-xs font-black text-amber-200">{cardEffect(kind, amount, b.pools, cardId).icon} {cardEffect(kind, amount, b.pools, cardId).text}</span>
                    )
                  ) : (
                    <>
                      <EnergyIcon kind={kind} className="h-4.5 w-4.5 sm:h-5.5 sm:w-5.5 object-contain" />
                      <span className="text-xs font-black text-amber-200">+{amount} {t(`v2.energy.${kind}.name`)}</span>
                    </>
                  )}
                </div>

                {/* Close button on card corner matching character card */}
                <button
                  onClick={() => setViewingScripture(null)}
                  aria-label={t("v3.ui.close")}
                  className="absolute -left-[0.5em] -top-[0.5em] z-30 flex h-[1.4em] w-[1.4em] items-center justify-center rounded-full border-2 border-white bg-slate-700 text-[0.8em] text-white shadow-lg hover:bg-slate-600"
                >
                  ✕
                </button>
              </motion.div>

              {/* Side action panel (比照角色卡技能面板) */}
              <div onClick={(e) => e.stopPropagation()} className="flex w-full max-w-md flex-col items-stretch gap-2.5 lg:w-80 lg:justify-center short:w-80">
                {inHand && b && b.pools !== "team" && (
                  <div className="flex flex-col gap-1.5">
                    <p className="text-center text-xs font-bold text-amber-200">{t("v3.pool.giveTo")} · {cardEffect(kind, amount, b.pools, cardId).disc ? <EnergyDisc kind={cardEffect(kind, amount, b.pools, cardId).disc!} className="mx-0.5 h-3.5 w-3.5 align-[-0.15em]" /> : cardEffect(kind, amount, b.pools, cardId).icon} {cardEffect(kind, amount, b.pools, cardId).text}{b.pools === "table" ? ` · ${t("v3.pool.attached", { n: b.attached, m: R.table.attachPerTurn })}` : ""}</p>
                    {b.lineup.filter((cid) => isAlive(b, cid)).map((cid) => {
                      const ch = b.party[cid];
                      const room = b.pools === "table" ? energyRoom(b, cid) - cardValue(cardId) + 1 : kind === "attack" ? R.pools.spCap - ch.sp : kind === "faith" ? mpCap(cid) - ch.mp : Infinity;
                      // The tabletop rules: a colour only goes to someone with a skill of that colour.
                      const useless = b.pools === "table" && !hasSkillOfColor(cid, kind);
                      return (
                        <button
                          key={cid}
                          disabled={!playable || (b.pools === "table" && (room <= 0 || useless))}
                          onClick={() => {
                            if (viewingScripture.uid !== undefined && playable) {
                              play(viewingScripture.uid, cid);
                              setViewingScripture(null);
                            }
                          }}
                          className="flex items-center justify-between gap-2 rounded-lg border-2 border-white bg-gradient-to-b from-slate-50 to-slate-300 px-3 py-1.5 text-left text-slate-900 shadow-[0_6px_16px_rgb(0_0_0/0.5)] transition enabled:hover:-translate-y-0.5 disabled:opacity-50"
                        >
                          <span className="text-sm font-black">{t(`char.${cid}.name`)}</span>
                          <span className="flex items-center gap-1 text-[11px] font-bold tabular-nums text-slate-600">
                            {/* What is missing comes first, in the colour of the energy that cannot be used. */}
                            {useless ? <span className={kind === "attack" ? "text-[#9b1e23]" : kind === "guard" ? "text-[#15733f]" : "text-[#205ec0]"}>{t(`v3.pool.noSkill.${kind}`)}</span> : room <= 0 && <span className="text-red-700">{t("v3.pool.full")}</span>}
                            {b.pools === "table" ? `🔴${ch.sp} 🟢${cardsOf(b, cid).green.reduce((n, v) => n + v, 0)} 🔵${ch.mp} · ${attachedTotal(b, cid)}/${energyCap(cid)}` : `MP ${ch.mp}/${mpCap(cid)} · SP ${ch.sp}/${R.pools.spCap}`}
                          </span>
                        </button>
                      );
                    })}
                    {blocked && <span className="block text-center text-[11px] font-semibold text-red-300">{t(blocked)}</span>}
                  </div>
                )}
                {inHand && b?.pools === "team" && (
                  <button
                    onClick={() => {
                      if (viewingScripture.uid !== undefined && playable) {
                        play(viewingScripture.uid);
                        setViewingScripture(null);
                      }
                    }}
                    disabled={!playable}
                    title={blocked ? t(blocked) : t(`v2.card.${cardId}.name`)}
                    className="group flex items-center gap-2.5 rounded-lg border-2 border-white bg-gradient-to-b from-slate-50 to-slate-300 px-3 py-2 text-left text-slate-900 shadow-[0_6px_16px_rgb(0_0_0/0.5)] transition enabled:hover:-translate-y-0.5 enabled:hover:from-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="text-sm font-black">{t("v3.deck.play")} · {t(`v2.card.${cardId}.name`)}</span>
                        <span className="flex items-center gap-1 rounded-full bg-slate-900/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-800">
                          <EnergyIcon kind={kind} className="h-3 w-3 object-contain" />
                          <span>{t(`v2.energy.${kind}.name`)}</span>
                        </span>
                      </span>
                      <span className="block text-[11px] leading-snug text-slate-600">
                        {t("v3.deck.play")} {t(`v2.card.${cardId}.name`)} (+{amount} {t(`v2.energy.${kind}.name`)})
                      </span>
                      {blocked && <span className="block text-[11px] font-semibold text-red-700">{t(blocked)}</span>}
                    </span>
                    <span className="text-xl font-black leading-none text-slate-900">
                      +{amount}
                    </span>
                  </button>
                )}

                <button
                  onClick={() => setViewingScripture(null)}
                  className={`self-center ${button("secondary", "sm")}`}
                >
                  ✕ {t("v3.ui.close")}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Enlarged full card (比照角色卡比例) */}
      {viewing && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setViewing(null);
          }}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative shrink-0 ${VIEWER_WIDTH}`}
            style={viewerStyle(scale)}
          >
            <PictureSizeContext.Provider value="full">
              <HoloCard element={CHARACTER_ELEMENT[viewing]} rarity={CARD_RARITY[viewing]} figure={figureArea(viewing)}>
                <CharacterCardFace id={viewing} />
              </HoloCard>
            </PictureSizeContext.Provider>
            <button
              onClick={() => setViewing(null)}
              aria-label={t("v3.ui.close")}
              className="absolute -left-[0.5em] -top-[0.5em] z-30 flex h-[1.4em] w-[1.4em] items-center justify-center rounded-full border-2 border-white bg-slate-700 text-[0.8em] text-white shadow-lg hover:bg-slate-600"
            >
              ✕
            </button>
          </div>
          <button onClick={() => setViewing(null)} className={button("secondary")}>
            ✕ {t("v3.ui.close")}
          </button>
        </div>
      )}

      {/* Enlarged enemy card (比照角色卡比例) */}
      {viewingEnemy && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setViewingEnemy(null);
          }}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-black/85 p-4"
        >
          <motion.div
            initial={{ scale: 0.55, y: -60, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative shrink-0 ${VIEWER_WIDTH}`}
            style={viewerStyle(scale)}
          >
            <PictureSizeContext.Provider value="full">
              <HoloCard element={ENEMY_ELEMENT[viewingEnemy]} rarity={CARD_RARITY[baseEnemy(viewingEnemy)]}>
                <EnemyCardFace id={viewingEnemy} />
              </HoloCard>
            </PictureSizeContext.Provider>
            {lookOf(baseEnemy(viewingEnemy)).shine && <CardShine />}
            <div className="absolute -right-4 -top-6 z-30">
              <HpBadge hp={b.enemies[viewingEnemy].hp} max={enemyMaxHp(b, viewingEnemy)} big />
            </div>
            <button
              onClick={() => setViewingEnemy(null)}
              aria-label={t("v3.ui.close")}
              className="absolute -left-[0.5em] -top-[0.5em] z-30 flex h-[1.4em] w-[1.4em] items-center justify-center rounded-full border-2 border-white bg-slate-700 text-[0.8em] text-white shadow-lg hover:bg-slate-600"
            >
              ✕
            </button>
          </motion.div>
          <button onClick={() => setViewingEnemy(null)} className={button("secondary")}>
            ✕ {t("v3.ui.close")}
          </button>
        </div>
      )}

      {/* Battle log */}
      {showLog && (
        <div
          ref={logRef}
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-16 left-3 right-3 z-40 max-h-[50vh] overflow-y-auto rounded-xl border border-stone-600 bg-stone-950/95 p-3 text-xs sm:bottom-4 sm:left-auto sm:right-48 sm:w-80"
        >
          {b.log.map((l) => (
            <div key={l.id} className={l.kind === "enemy" ? "text-red-300" : l.kind === "player" ? "text-amber-100" : "text-stone-400"}>
              {t(l.key, l.params)}
            </div>
          ))}
        </div>
      )}

      {b.result !== "ongoing" && showResult && (
        <ResultPanel
          won={b.result === "victory"}
          title={interlude && b.result === "victory" ? t("v3.round.cleared") : b.result === "victory" ? t("v2.ui.victory") : t("v2.ui.defeat")}
          eyebrow={t(`v3.campaign.${resultStage.id}.name`)}
          hint={interlude && b.result === "victory" ? t(`v3.round.${resultStage.id}.hint`) : canHell ? t(`v3.round.${resultStage.id}.hellHint`) : inHell && b.result === "defeat" ? t(`v3.round.${resultStage.id}.hellLost`) : undefined}
          facts={[t("v2.ui.resultTurns", { n: b.turn }), ...(isDuel(board) ? [t("v3.lineup.solo")] : [])]}
          art={resultStage.art}
          artFocus={resultStage.artFocus}
          sections={!!drop || newAchievements.length > 0}
          actions={
            <>
              {interlude && b.result === "victory" && (
                <button
                  onClick={() => {
                    setPending(null);
                    nextRound();
                  }}
                  className={resultButton(true)}
                >
                  {t(`v3.round.${resultStage.id}.go`)} →
                </button>
              )}
              {canHell && (
                <button
                  onClick={() => {
                    setPending(null);
                    hellRound();
                  }}
                  className={resultButton(false)}
                >
                  🔥 {t(`v3.round.${resultStage.id}.hellGo`)}
                </button>
              )}
              {campaign && b.result === "victory" && !interlude && next && (
                <Link href={`/campaign/${next}`} className={resultButton(true)}>
                  {t("v3.campaign.next")} →
                </Link>
              )}
              <button
                onClick={() => {
                  setPending(null);
                  restart();
                }}
                className={resultButton(!((campaign && b.result === "victory") || interlude))}
              >
                {t("v2.ui.playAgain")}
              </button>
              <button
                onClick={() => {
                  setPending(null);
                  setShowResult(true);
                  pickLineup();
                }}
                className={resultButton(false)}
              >
                {t("v3.lineup.change")}
              </button>
              <button onClick={() => setShowResult(false)} className={resultButton(false)}>
                {t("v2.ui.viewBattlefield")}
              </button>
              <Link href={campaign ? "/campaign" : "/"} className={resultButton(false)}>
                {campaign ? t("v3.campaign.list") : t("v2.ui.backHome")}
              </Link>
            </>
          }
        >
          {drop && (
            <ResultNote label={t("v3.campaign.drop")}>
              {/* The card stands in a soft pool of light, with no box around it; its name and tier are written under it */}
              <div className="relative mt-1 flex flex-col items-center gap-2">
                <div aria-hidden className="absolute -inset-x-6 top-2 bottom-8 -z-10 rounded-full blur-2xl" style={{ background: "radial-gradient(ellipse at center, rgb(244 200 80 / 0.4), transparent 70%)" }} />
                <HoloCard element={CHARACTER_ELEMENT[drop]} rarity={CARD_RARITY[drop]} touchTilt={false} figure={figureArea(drop)} className="w-[176px] text-[8.2px] shadow-[0_10px_30px_rgb(0_0_0/0.6)]">
                  <CharacterCardFace id={drop} />
                </HoloCard>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#f4c850] px-2.5 py-0.5 text-xs font-black tracking-wider text-stone-950">{CARD_RARITY[drop]}</span>
                  <span className="text-xl font-black tracking-wide text-amber-50">{t(`char.${drop}.name`)}</span>
                </div>
                {/* The collection already held as many of this card as it may: blessing points instead. */}
                {dropPoints > 0 && <p className="text-sm font-semibold text-amber-200">{t("v3.campaign.dropFull", { max: COPY_LIMIT, n: dropPoints })}</p>}
              </div>
            </ResultNote>
          )}
          {drop && !inHell && <GuideTip step="reward" params={CLEAR_POINTS} className="mt-4" />}
          {newAchievements.map((id) => (
            <ResultNote key={id} label={t("v3.ach.unlocked")}>
              <div className="text-lg font-black tracking-wide text-amber-50">🏆 {t(`v3.ach.${id}.name`)}</div>
              <div className="-mt-1 text-xs text-stone-300">{t(`v3.ach.${id}.desc`)}</div>
            </ResultNote>
          ))}
        </ResultPanel>
      )}
      {b.result !== "ongoing" && !showResult && (
        <button onClick={() => setShowResult(true)} className={`${button("primary")} fixed bottom-14 right-3 z-40`}>
          {b.result === "victory" ? t("v2.ui.victory") : t("v2.ui.defeat")} · {t("v2.ui.playAgain")}
        </button>
      )}
    </div>
    </BattleFxContext.Provider>
    </PoolModeContext.Provider>
  );
}
