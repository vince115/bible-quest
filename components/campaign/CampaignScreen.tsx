"use client";

// /campaign: the main stages in Bible order, which are open, and the cards collected so far.
import Link from "next/link";
import { useEffect, useState } from "react";
import { CHARACTER_ELEMENT, ENEMY_ELEMENT, baseEnemy } from "@/game/v2/data";
import { useT } from "@/game/locale";
import { CAMPAIGN, TESTAMENTS, campaignBoss, isPlayable } from "@/game/v3/campaign";
import { ownedCards, useProgressStore } from "@/game/v3/progress";
import { EnemyCardFace } from "@/components/cards/EnemyCardFace";
import { HoloCard } from "@/components/cards/HoloCard";
import { CARD_RARITY } from "@/components/cards/rarity";
import { TIMELINE } from "@/components/cards/timeline";
import { OrnateFrame } from "@/components/cards/viewer";
import { GuideTip } from "@/components/ui/GuideTip";
import type { CharacterId } from "@/game/v2/types";
import { picture } from "@/game/images";

/** The picture's left end melts away in steps (eased, not a straight line), into the ground behind the text. */
const STAGE_FADE = "linear-gradient(to left, #000 0%, #000 40%, rgb(0 0 0 / 0.82) 55%, rgb(0 0 0 / 0.55) 70%, rgb(0 0 0 / 0.25) 85%, transparent 100%)";

export function CampaignScreen() {
  const t = useT();
  const cleared = useProgressStore((s) => s.cleared);
  const collection = useProgressStore((s) => s.collection);
  // Progress lives in localStorage; read it after mount so the prerendered page matches.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.resolve(useProgressStore.persist.rehydrate()).then(() => setReady(true));
  }, []);
  const owned = ownedCards(collection, TIMELINE.filter((id): id is CharacterId => id in CHARACTER_ELEMENT));
  const copies = owned.reduce((n, c) => n + c.count, 0);

  return (
    <main className="flex min-h-[calc(100dvh-var(--bar))] flex-1 flex-col items-center gap-6 px-4 py-8">
      <div className="max-w-xl text-center">
        <h1 className="text-2xl font-bold sm:text-3xl">{t("v3.campaign.title")}</h1>
        <p className="mt-2 text-sm text-stone-400">{t("v3.campaign.hint")}</p>
      </div>

      <GuideTip step="start" className="w-full max-w-2xl" />

      {/* Old Testament, then New Testament; stages numbered straight through */}
      {TESTAMENTS.map(({ testament, stages }) => (
      <section key={testament} className="w-full max-w-2xl">
      <h2 className="mb-3 text-lg font-bold">{t(`v3.campaign.${testament}`)}</h2>
      <ol className="flex w-full flex-col gap-3">
        {stages.map((stage) => {
          const i = CAMPAIGN.indexOf(stage);
          const boss = campaignBoss(stage);
          const times = cleared[stage.id] ?? 0;
          const open = ready && isPlayable(stage.id, cleared);
          const locked = ready && !open; // before the save is read, a stage is neither open nor marked as locked
          const status = locked ? t("v3.campaign.locked") : times > 0 ? t("v3.campaign.cleared", { n: times }) : null;
          const body = (
            <>
              {/* Without stage art: the boss card, or a placeholder while the boss is still being built (the art itself fills the row's left side, see below) */}
              {!stage.art && (
                <div className="aspect-square h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-stone-800 sm:h-28 sm:w-28 shadow-md">
                  {boss ? (
                    <div className="origin-top-left scale-[0.364] sm:scale-[0.436]">
                      <HoloCard element={ENEMY_ELEMENT[boss]} rarity={CARD_RARITY[baseEnemy(boss)]} effects={false} touchTilt={false} className="w-[220px] text-[10.3px]">
                        <EnemyCardFace id={boss} />
                      </HoloCard>
                    </div>
                  ) : (
                    <div className="flex h-full items-center justify-center text-2xl text-amber-500/70">✦</div>
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300/80">
                  {i + 1} · {t(`v3.campaign.${stage.id}.ref`)}
                </div>
                <h2 className="truncate text-lg font-black sm:text-xl">{t(`v3.campaign.${stage.id}.name`)}</h2>
                <p className="text-sm text-stone-300">
                  {t("v3.campaign.boss")}：{t(`v3.campaign.${stage.id}.boss`)}
                </p>
                {status && <p className={`mt-1 text-xs ${locked ? "text-stone-400" : "text-emerald-300"}`}>{status}</p>}
              </div>
              {/* The call to play, in white where the picture fades into the ground. */}
              {open && <span className="absolute bottom-[16%] right-[calc(40%+14px)] z-10 rounded-full bg-black/50 px-4 py-1 pl-[calc(1rem+0.3em)] ring-1 ring-[#f4c850]/80 text-sm font-bold tracking-[0.3em] text-white/80 [-webkit-text-stroke:3px_rgb(0_0_0/0.8)] [paint-order:stroke_fill]">{t("v3.campaign.play")}</span>}
            </>
          );
          const frame = (art: boolean) => `group relative isolate flex min-h-[140px] items-center gap-4 py-[26px] pl-[26px] transition ${art ? "pr-[calc(40%-20px)]" : "pr-[26px]"}`;
          const row = (
            <>
                {/* The black ground stays inside the frame's line (so it never shows past the scrolled corners). It is darkest behind the
                    text on the left and clears towards the picture on the right, so the scene melts into it. */}
                <span
                  aria-hidden
                  className="absolute inset-[1px] -z-10 rounded-[26px] opacity-90 transition group-hover:opacity-100"
                  style={{ background: "linear-gradient(to right, rgb(0 0 0 / 0.58) 0%, rgb(0 0 0 / 0.66) 38%, rgb(0 0 0 / 0.5) 54%, rgb(0 0 0 / 0.28) 68%, rgb(0 0 0 / 0.08) 82%, rgb(0 0 0 / 0) 100%)" }}
                />
                {/* The stage's picture fills the right of the row, edge to edge, and its left end fades away into the ground. */}
                {stage.art && (
                  <div
                    aria-hidden
                    className="absolute inset-y-[1px] right-[1px] z-0 w-[40%] overflow-hidden rounded-r-[26px]"
                    style={{ WebkitMaskImage: STAGE_FADE, maskImage: STAGE_FADE }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- stage art is a plain file in /public */}
                    <img src={picture(stage.art, "standard")} alt="" loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: stage.artFocus }} />
                  </div>
                )}
                <OrnateFrame size={22} />
                {body}
            </>
          );
          return (
            <li key={stage.id}>
              {open ? (
                <Link href={`/campaign/${stage.id}`} className={frame(!!stage.art)}>
                  {row}
                </Link>
              ) : (
                <div className={`${frame(!!stage.art)} ${locked ? "opacity-60 grayscale" : ""}`}>{row}</div>
              )}
            </li>
          );
        })}
      </ol>
      </section>
      ))}

      {/* The collection has its own page */}
      <section className="w-full max-w-2xl">
        <Link href="/collection" className="flex items-center justify-between rounded-2xl bg-[#d4b35f]/10 p-4 transition hover:bg-[#d4b35f]/20">
          <span className="text-lg font-bold">{t("v3.campaign.collection")}</span>
          <span className="text-sm text-stone-300">{ready ? t("v3.campaign.collectionCount", { n: copies, m: owned.length }) : ""} →</span>
        </Link>
      </section>
    </main>
  );
}
