"use client";

// One campaign stage: the battle screen in campaign mode, once progress says the stage is open.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/game/locale";
import { isPlayable, type CampaignStageId } from "@/game/v3/campaign";
import { useLineupStore } from "@/game/v3/lineups";
import { useProgressStore } from "@/game/v3/progress";
import { BattleV3Screen } from "@/components/battle-v3/BattleV3Screen";
import { button } from "@/components/ui/buttons";

export function CampaignBattle({ id }: { id: CampaignStageId }) {
  const t = useT();
  const open = useProgressStore((s) => isPlayable(id, s.cleared));
  // Progress and the last line-ups live in localStorage; read them after mount so the prerendered page matches.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.all([useProgressStore.persist.rehydrate(), useLineupStore.persist.rehydrate()]).then(() => setReady(true));
  }, []);
  if (!ready) return null;
  // Reached by its address (a bookmark, a shared link) before its turn.
  if (!open)
    return (
      <main className="flex min-h-[calc(100dvh-var(--bar))] flex-1 flex-col items-center justify-center gap-4 px-4 py-8 text-center">
        <h1 className="text-2xl font-bold sm:text-3xl">{t(`v3.campaign.${id}.name`)}</h1>
        <p className="text-sm text-stone-300">{t("v3.campaign.locked")}</p>
        <Link href="/campaign" className={button("primary")}>
          {t("v3.campaign.list")}
        </Link>
      </main>
    );

  return <BattleV3Screen campaign={id} />;
}
