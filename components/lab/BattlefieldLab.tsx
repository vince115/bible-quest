"use client";

// The battlefield perspective Lab: the real battle screen in a wrapper that adds depth with CSS (battlefield.css).
// Nothing a battle does here is saved, and nothing in the game links here.
import { MotionConfig } from "framer-motion";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { BattleV3Screen } from "@/components/battle-v3/BattleV3Screen";
import { button, chip } from "@/components/ui/buttons";
import { useBattleV3Store } from "@/game/v3/store";
import "./battlefield.css";
import { makeBoard, SCENARIOS, STATES, type StateId } from "./scenarios";

/** The settings of a version; the sliders' names are also used in the address. lean: how far the cards themselves lie down, and the ground with them. */
const VERSIONS = [
  { id: "V0", note: "現有平面", on: false, strength: 0, tilt: 0, lean: 0, camera: 10, gap: 0, middle: 0, shadow: 0 },
  { id: "V1", note: "輕微", on: true, strength: 8, tilt: 30, lean: 0, camera: 10, gap: 0, middle: 0, shadow: 55 },
  { id: "V2", note: "平衡", on: true, strength: 12, tilt: 40, lean: 0, camera: 10, gap: 0, middle: 0, shadow: 65 },
  { id: "V2.1-8", note: "V2，卡牌傾斜 8°", on: true, strength: 12, tilt: 8, lean: 8, camera: 10, gap: 0, middle: 0, shadow: 65 },
  { id: "V2.1-15", note: "V2，卡牌傾斜 15°", on: true, strength: 12, tilt: 15, lean: 15, camera: 10, gap: 0, middle: 0, shadow: 65 },
  { id: "V2.1-22", note: "V2，卡牌傾斜 22°", on: true, strength: 12, tilt: 22, lean: 22, camera: 10, gap: 0, middle: 0, shadow: 65 },
  { id: "V3", note: "明顯", on: true, strength: 18, tilt: 50, lean: 0, camera: 10, gap: 0, middle: 0, shadow: 75 },
];
type Settings = Omit<(typeof VERSIONS)[number], "id" | "note">;

const SLIDERS: { key: Exclude<keyof Settings, "on">; label: string; min?: number; max: number; unit: string }[] = [
  { key: "strength", label: "透視強度", max: 25, unit: "%" },
  { key: "tilt", label: "地面俯視角度", max: 60, unit: "°" },
  { key: "lean", label: "卡牌傾斜角度", max: 30, unit: "°" },
  { key: "camera", label: "攝影機距離", min: 5, max: 20, unit: " 張卡" },
  { key: "gap", label: "遠近卡牌間距", max: 32, unit: "px" },
  { key: "middle", label: "戰場中央留白", max: 48, unit: "px" },
  { key: "shadow", label: "卡牌陰影強度", max: 100, unit: "%" },
];

/** Puts a battle on the screen, past the line-up picker: the store's own `start` would play a stage's first round first. */
function load(scenario: string, state: StateId) {
  const s = SCENARIOS.find((x) => x.id === scenario) ?? SCENARIOS[0];
  const board = makeBoard(s, state);
  useBattleV3Store.setState((st) => ({
    board,
    campaign: s.campaign,
    freePick: false,
    resolving: false,
    auto: false,
    runId: st.runId + 1,
    newAchievements: [],
    drop: null,
    interlude: null,
    lastLineup: { lineup: s.lineup, slots: board.slots, stage: s.stage, mode: "table" },
  }));
  return s;
}

/** The page may read the save but never write it: a battle won here must not give cards. It holds until the page is left. */
function neverSave() {
  Storage.prototype.setItem = () => {};
  Storage.prototype.removeItem = () => {};
}

export function BattlefieldLab() {
  const [version, setVersion] = useState("V2");
  const [settings, setSettings] = useState<Settings>(VERSIONS[2]);
  const [battle, setBattle] = useState<{ scenario: string; state: StateId; run: number } | null>(null);
  const [panel, setPanel] = useState(false);

  const show = (scenario: string, state: StateId) => {
    const s = load(scenario, state);
    setBattle((b) => ({ scenario: s.id, state, run: (b?.run ?? 0) + 1 }));
  };
  const choose = (id: string) => {
    const v = VERSIONS.find((x) => x.id === id) ?? VERSIONS[0];
    setVersion(v.id);
    setSettings(v);
  };
  // ?v=V2&scene=lions&state=mid opens a certain picture; a slider's name sets it.
  useEffect(() => {
    neverSave();
    const q = new URLSearchParams(window.location.search);
    const v = VERSIONS.find((x) => x.id === q.get("v")) ?? VERSIONS[2];
    const given = Object.fromEntries(SLIDERS.filter((s) => q.has(s.key)).map((s) => [s.key, Math.min(s.max, Math.max(s.min ?? 0, Number(q.get(s.key)) || 0))]));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is read once, after mount, so the prerendered page matches
    setVersion(v.id);
    setSettings({ ...v, ...given });
    const state = q.get("state") ?? "";
    show(q.get("scene") ?? "", state in STATES ? (state as StateId) : "mid");
  }, []);

  const scenario = SCENARIOS.find((s) => s.id === battle?.scenario);
  const style = {
    "--s": settings.strength / 100,
    "--tilt": `${settings.tilt}deg`,
    "--lean": `${settings.lean}deg`,
    "--camera": settings.camera,
    "--gap": `${settings.gap}px`,
    "--middle": `${settings.middle}px`,
    "--shadow": settings.shadow / 100,
  } as CSSProperties;
  const select = "min-w-0 rounded-lg bg-stone-800 px-2 py-1 text-xs text-stone-100";

  return (
    <MotionConfig reducedMotion="user">
      {/* As tall and as wide around the battle as the game's own top bar and menu rail, so the battle gets the same room. */}
      <header className="sticky top-0 z-40 flex h-[var(--bar)] shrink-0 items-center gap-1.5 border-b border-stone-800 bg-stone-950/90 px-2 pt-[env(safe-area-inset-top,0px)]">
        <div role="group" aria-label="版本" className="hidden shrink-0 gap-1 sm:flex">
          {VERSIONS.map((v) => (
            <button key={v.id} onClick={() => choose(v.id)} aria-pressed={version === v.id} title={v.note} className={`${chip(version === v.id, "sm")} !px-2`}>
              {v.id}
            </button>
          ))}
        </div>
        <select aria-label="版本" value={version} onChange={(e) => choose(e.target.value)} className={`${select} sm:hidden`}>
          {VERSIONS.map((v) => (
            <option key={v.id}>{v.id}</option>
          ))}
        </select>
        <select aria-label="戰鬥情境" value={battle?.scenario ?? ""} onChange={(e) => show(e.target.value, battle!.state)} className={`${select} flex-1 sm:flex-none`}>
          {SCENARIOS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select aria-label="戰況" value={battle?.state ?? "mid"} onChange={(e) => show(battle!.scenario, e.target.value as StateId)} className={`${select} max-sm:w-16`}>
          {Object.entries(STATES).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <button onClick={() => setPanel(!panel)} aria-expanded={panel} aria-label="實驗控制項" className={`${button("secondary", "sm")} ml-auto shrink-0 !px-2`}>
          <SlidersHorizontal size={16} aria-hidden />
        </button>
      </header>
      {panel && (
        <section aria-label="實驗控制項" className="fixed right-2 top-[calc(var(--bar)+0.5rem)] z-[45] grid max-h-[70dvh] w-64 gap-2 overflow-y-auto rounded-xl bg-stone-950/95 p-3 text-xs text-stone-200 shadow-2xl">
          <label className="flex items-center justify-between font-bold">
            透視效果
            <input type="checkbox" checked={settings.on} onChange={(e) => setSettings({ ...settings, on: e.target.checked })} className="h-5 w-5 accent-[#d4b35f]" />
          </label>
          {/* With the cards lying down there is one angle, for them and for the ground. */}
          {SLIDERS.filter((s) => !(settings.lean > 0 && s.key === "tilt") && !(!settings.lean && s.key === "camera")).map((s) => (
            <label key={s.key} className="grid gap-1">
              <span className="flex justify-between">
                {s.label}
                <span className="tabular-nums text-amber-200">
                  {settings[s.key]}
                  {s.unit}
                </span>
              </span>
              <input type="range" min={s.min ?? 0} max={s.max} value={settings[s.key]} onChange={(e) => setSettings({ ...settings, on: true, [s.key]: Number(e.target.value) })} className="accent-[#d4b35f]" />
            </label>
          ))}
          <button onClick={() => choose(version)} className={button("secondary", "sm")}>
            回到 {version} 的預設值
          </button>
          <p className="text-stone-400">這裡的戰鬥不會存檔，也不會給獎勵。</p>
        </section>
      )}
      <div
        className="bfp flex min-h-0 flex-1 lg:pl-16"
        data-on={settings.on || undefined}
        data-card={settings.lean > 0 || undefined}
        style={style}
        // The battle's own links lead into the game: load it afresh, so that nothing from here comes along.
        onClickCapture={(e) => {
          const link = (e.target as Element).closest("a[href]");
          if (!link) return;
          e.preventDefault();
          e.stopPropagation();
          window.location.assign(link.getAttribute("href")!);
        }}
      >
        <div className="flex min-w-0 flex-1 flex-col pl-[var(--safe-l)] pr-[var(--safe-r)]">{battle && scenario && <BattleV3Screen key={battle.run} campaign={scenario.campaign ?? undefined} />}</div>
      </div>
    </MotionConfig>
  );
}
