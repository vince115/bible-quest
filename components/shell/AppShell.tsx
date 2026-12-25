"use client";

// The site around every page that is not a battle: a top bar (menu button, where you are, blessing points, sound and
// language) and a left menu: a narrow icon rail that opens to labels on a desktop, a drawer that slides in on a phone.
// Styling is kept plain and in this file, so the look can be redone without touching what the pages do.
import { BookOpen, Crown, Gift, GraduationCap, Home, LayoutGrid, Library, Menu, PanelLeftClose, PanelLeftOpen, Save, Swords, X } from "lucide-react";
import { MotionConfig } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AudioToggle } from "@/components/AudioToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { safeStorage, useT } from "@/game/locale";
import { ACHIEVEMENTS_KEY, useAchievementStore } from "@/game/v3/achievements";
import { GUIDE_KEY, useGuideStore } from "@/game/v3/guide";
import { LINEUPS_KEY, useLineupStore } from "@/game/v3/lineups";
import { PROGRESS_KEY, useProgressStore } from "@/game/v3/progress";
import { isUnfinished, useBattleV3Store } from "@/game/v3/store";
import { FREE_PICK_ENABLED } from "@/game/v3/vip";
import { PageBackground } from "./PageBackground";

const COLLAPSED_KEY = "bq-nav-collapsed";

/**
 * The scene picture behind a page with a theme (none has one yet: the lists, the collection and the gacha are not about
 * one place); give a page one with an entry like `"/gacha": "/stages/eden.jpg"`. Battle pages draw their own backdrop
 * with their stage's scene.
 */
const PAGE_ART: Record<string, string> = {};

/**
 * The picture the pointer's glow uncovers on a page without a theme: not a scene, only light and texture. Three were
 * drawn (night, light, glass in /public/backgrounds); swap the name to change it.
 */
const DEFAULT_ART = "/backgrounds/night.jpg";

interface Item {
  href: string;
  label: string;
  icon: typeof Home;
  /** The page counts as this item when its path starts with `match` (the home page only when it is exactly "/"). */
  match: string;
}

const ITEMS: Item[] = [
  { href: "/", label: "nav.home", icon: Home, match: "/" },
  { href: "/campaign", label: "nav.campaign", icon: BookOpen, match: "/campaign" },
  { href: "/collection", label: "nav.collection", icon: Library, match: "/collection" },
  { href: "/gacha", label: "nav.gacha", icon: Gift, match: "/gacha" },
  { href: "/battle-v3", label: "nav.free", icon: Swords, match: "/battle-v3" },
  // Free pick: every card, one of each, for VIPs and developers only.
  ...(FREE_PICK_ENABLED ? [{ href: "/free-pick", label: "nav.freePick", icon: Crown, match: "/free-pick" }] : []),
  { href: "/card-demo", label: "nav.cards", icon: LayoutGrid, match: "/card-demo" },
  { href: "/save", label: "nav.save", icon: Save, match: "/save" },
];

const isActive = (item: Item, path: string) => (item.match === "/" ? path === "/" : path === item.match || path.startsWith(`${item.match}/`));

export function AppShell({ children }: { children: ReactNode }) {
  const t = useT();
  const path = usePathname();
  const points = useProgressStore((s) => s.points);
  const [ready, setReady] = useState(false); // saved settings are read after mount, so the prerendered page matches
  const [collapsed, setCollapsed] = useState(true); // desktop rail: icons only until opened
  const [open, setOpen] = useState(false); // phone drawer
  const [prevPath, setPrevPath] = useState(path);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore of the saved menu state
    setCollapsed(safeStorage.getItem(COLLAPSED_KEY) !== "open");
    void Promise.all([useProgressStore, useLineupStore, useGuideStore].map((s) => s.persist.rehydrate())).then(() => {
      setReady(true);
      useGuideStore.getState().begin(); // opens the guide for someone who has never played
    });
  }, []);
  // Another tab saved: read its save, or this tab's next save would undo it.
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === PROGRESS_KEY) void useProgressStore.persist.rehydrate();
      if (e.key === GUIDE_KEY) void useGuideStore.persist.rehydrate();
      if (e.key === LINEUPS_KEY) void useLineupStore.persist.rehydrate();
      if (e.key === ACHIEVEMENTS_KEY) void useAchievementStore.persist.rehydrate();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  // The browser asks before it closes or reloads a page with an unfinished battle in it, and only then: going to another
  // page of the game keeps the battle. (Safari on iPhone and iPad may never ask: docs/alpha/battle-interruption.md.)
  const unfinished = useBattleV3Store(isUnfinished);
  useEffect(() => {
    if (!unfinished) return;
    const ask = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true; // older browsers
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unfinished]);
  // The drawer closes when you go to another page.
  if (path !== prevPath) {
    setPrevPath(path);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      safeStorage.setItem(COLLAPSED_KEY, c ? "open" : "closed");
      return !c;
    });
  const here = ITEMS.find((i) => isActive(i, path));

  const menu = (wide: boolean) => (
    <nav aria-label={t("nav.menu")} className="flex flex-col gap-1 p-2">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item, path);
        return (
          <Link
            key={item.href}
            href={item.href}
            title={t(item.label)}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-[#d4b35f] text-[#2b1d07]" : "text-stone-300 hover:bg-[#d4b35f]/15"}`}
          >
            <Icon size={20} aria-hidden className="shrink-0" />
            {wide && <span className="truncate">{t(item.label)}</span>}
          </Link>
        );
      })}
      <Link
        href="/campaign"
        onClick={() => {
          useGuideStore.getState().restart();
          setOpen(false);
        }}
        title={t("v3.guide.again")}
        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-stone-300 transition hover:bg-[#d4b35f]/15"
      >
        <GraduationCap size={20} aria-hidden className="shrink-0" />
        {wide && <span className="truncate">{t("v3.guide.again")}</span>}
      </Link>
    </nav>
  );

  return (
    // "user": framer-motion drops movement (not fading) for a player whose device asks for less motion.
    <MotionConfig reducedMotion="user">
    <div
      onPointerMove={(e) => {
        // The backdrop is fixed to the screen, so the pointer is tracked in screen coordinates.
        e.currentTarget.style.setProperty("--mouse-x", `${e.clientX}px`);
        e.currentTarget.style.setProperty("--mouse-y", `${e.clientY}px`);
      }}
      className="relative flex min-h-[100dvh] flex-1 flex-col"
    >
      <PageBackground art={PAGE_ART[path] ?? DEFAULT_ART} />
      <header className="sticky top-0 z-40 flex h-[var(--bar)] shrink-0 items-center gap-3 border-b border-stone-800 bg-stone-950/80 pl-[calc(0.75rem+var(--safe-l))] pr-[calc(0.75rem+var(--safe-r))] pt-[env(safe-area-inset-top,0px)] backdrop-blur">
        <button
          onClick={() => setOpen(true)}
          aria-label={t("nav.open")}
          className="rounded-lg p-2 text-stone-200 hover:bg-white/10 lg:hidden"
        >
          <Menu size={22} aria-hidden />
        </button>
        <button
          onClick={toggleCollapsed}
          aria-label={collapsed ? t("nav.expand") : t("nav.collapse")}
          className="hidden rounded-lg p-2 text-stone-200 hover:bg-white/10 lg:block"
        >
          {collapsed ? <PanelLeftOpen size={22} aria-hidden /> : <PanelLeftClose size={22} aria-hidden />}
        </button>
        <Link href="/" className="whitespace-nowrap text-sm font-black tracking-wide text-amber-300 max-[359px]:hidden">
          Bible Quest
        </Link>
        {here && here.href !== "/" && <span className="hidden truncate text-sm text-stone-400 sm:block">/ {t(here.label)}</span>}
        <div className="ml-auto flex items-center gap-2">
          <Link href="/gacha" title={t("v3.gacha.points")} className="flex items-baseline gap-1.5 rounded-full bg-[#d4b35f]/15 px-3 py-1 transition hover:bg-[#d4b35f]/25">
            <span className="hidden text-xs text-stone-400 sm:inline">{t("v3.gacha.points")}</span>
            <span className="text-sm font-black tabular-nums text-[#f2d27a]">{ready ? points : "–"}</span>
          </Link>
          <AudioToggle inline />
          <LanguageToggle inline />
        </div>
      </header>

      <div className="relative z-10 flex min-h-0 flex-1">
        <aside className={`sticky top-[var(--bar)] z-30 hidden h-[calc(100dvh-var(--bar))] shrink-0 overflow-y-auto border-r border-stone-800 bg-stone-950/70 backdrop-blur transition-[width] lg:block ${collapsed ? "w-16" : "w-56"}`}>
          {menu(!collapsed)}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col pl-[var(--safe-l)] pr-[var(--safe-r)]">{children}</div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t("nav.menu")}>
          <button aria-label={t("nav.close")} onClick={() => setOpen(false)} className="absolute inset-0 bg-black/70" />
          <div className="absolute inset-y-0 left-0 w-64 max-w-[85vw] overflow-y-auto border-r border-stone-700 bg-stone-950 pl-[var(--safe-l)] pt-[env(safe-area-inset-top,0px)] shadow-2xl">
            <div className="flex h-12 items-center justify-between border-b border-stone-800 px-3">
              <span className="text-sm font-black tracking-wide text-amber-300">Bible Quest</span>
              <button onClick={() => setOpen(false)} aria-label={t("nav.close")} className="rounded-lg p-2 text-stone-200 hover:bg-white/10">
                <X size={22} aria-hidden />
              </button>
            </div>
            {menu(true)}
          </div>
        </div>
      )}
    </div>
    </MotionConfig>
  );
}
