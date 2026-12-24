"use client";

// The GR cards given for collecting many different characters (game/v3/milestones.ts): how far each one is, and the
// button that takes it once it is reached. Saves that were past a milestone before it existed can take it here too.
import { useState } from "react";
import { useT } from "@/game/locale";
import { COPY_LIMIT } from "@/game/v3/gacha";
import { MILESTONES, kindsCollected } from "@/game/v3/milestones";
import { useProgressStore, type Gained } from "@/game/v3/progress";
import { GrCeremony } from "@/components/cards/GrCeremony";
import { button } from "@/components/ui/buttons";

/** `ready`: the save has been read (until then nothing is known, as on the prerendered page). */
export function MilestonePanel({ ready }: { ready: boolean }) {
  const t = useT();
  const kinds = useProgressStore((s) => kindsCollected(s.collection));
  const claimed = useProgressStore((s) => s.milestones);
  const claim = useProgressStore((s) => s.claim);
  const [got, setGot] = useState<Gained | null>(null);
  const [arriving, setArriving] = useState(false);
  const take = (n: number) => {
    const card = claim(n);
    if (!card) return; // another tab was first; the row now says so
    setGot(card);
    setArriving(true);
  };
  return (
    <section aria-label={t("v3.milestone.title")} className="flex w-full max-w-md flex-col gap-2 rounded-2xl bg-stone-900/70 p-4">
      <h2 className="text-center text-sm font-bold text-amber-100">{t("v3.milestone.title")}</h2>
      <p className="text-center text-xs text-stone-400">{t("v3.milestone.hint")}</p>
      <p className="text-center text-xs tabular-nums text-stone-300">{ready ? t("v3.milestone.count", { n: kinds }) : " "}</p>
      <ul className="flex flex-col gap-1">
        {MILESTONES.map((m) => (
          <li key={m.kinds} className="flex min-h-9 items-center gap-3 text-sm">
            <span className="w-14 shrink-0 tabular-nums text-stone-400">{t("v3.milestone.kinds", { n: m.kinds })}</span>
            <span className="flex-1 font-bold text-stone-100">{t(`v3.milestone.${m.card}`)}</span>
            {!ready ? null : claimed.includes(m.kinds) ? (
              <span className="text-xs text-stone-400">✓ {t("v3.milestone.claimed")}</span>
            ) : kinds >= m.kinds ? (
              <button onClick={() => take(m.kinds)} className={button("primary", "sm")}>
                {t("v3.milestone.claim")}
              </button>
            ) : (
              <span className="text-xs tabular-nums text-stone-400">{t("v3.milestone.left", { n: m.kinds - kinds })}</span>
            )}
          </li>
        ))}
      </ul>
      {!!got?.overflow && (
        <p role="status" className="text-center text-xs text-amber-100">
          {t("v3.campaign.dropFull", { max: COPY_LIMIT, n: got.overflow })}
        </p>
      )}
      {arriving && got && <GrCeremony id={got.card} onClose={() => setArriving(false)} />}
    </section>
  );
}
