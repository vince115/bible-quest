"use client";

// One tip of the first-steps guide (game/v3/guide.ts), placed in the page beside what it is about. It takes its own room
// and never lies over the game, so the player can do what it says straight away.
import { useT } from "@/game/locale";
import type { Params } from "@/game/i18n";
import { useGuideStore, type GuideStep } from "@/game/v3/guide";
import { button } from "./buttons";

export function GuideTip({ step, params, className = "", small = false }: { step: GuideStep; params?: Params; className?: string; small?: boolean }) {
  const t = useT();
  const shown = useGuideStore((s) => s.status === "active" && !s.seen.includes(step));
  const see = useGuideStore((s) => s.see);
  const skip = useGuideStore((s) => s.skip);
  if (!shown) return null;
  return (
    <section
      aria-label={t("v3.guide.title")}
      aria-live="polite"
      onClick={(e) => e.stopPropagation()}
      className={`flex flex-col gap-1.5 rounded-xl bg-stone-950/85 text-left font-normal text-[#efe2bd] shadow-lg ${small ? "px-3 py-2 text-xs leading-snug sm:text-sm short:px-2 short:text-[11px]" : "px-4 py-3 text-sm leading-relaxed"} ${className}`}
    >
      <p>{t(`v3.guide.${step}`, params)}</p>
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <button onClick={skip} className="rounded-full px-2 py-1 text-xs text-stone-400 hover:text-stone-200">
          {t("v3.guide.skip")}
        </button>
        <button onClick={() => see(step)} className={button("primary", "sm")}>
          {t("v3.guide.ok")}
        </button>
      </div>
    </section>
  );
}
