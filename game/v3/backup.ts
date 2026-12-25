"use client";

// The player's save as a file: everything the game keeps in this browser, checked and put into one JSON file, and read
// back from such a file. Nothing is sent anywhere. The file is plain text that anyone can edit: the checks here keep a
// broken or foreign file from harming a save, they do not make a save proof of anything (docs/alpha/save-backup.md).
import { SCALE_KEY, STORY_KEY, BATTLE_STORY_KEY } from "@/components/cards/viewer";
import { useAudioStore } from "../audio";
import { useLocaleStore } from "../locale";
import { baseCharacter, copyNumber, copyOf } from "../v2/copies";
import { CHARACTER_ELEMENT } from "../v2/data";
import type { CharacterId } from "../v2/types";
import { ACHIEVEMENTS, ACHIEVEMENTS_KEY, useAchievementStore, type AchievementId } from "./achievements";
import { CAMPAIGN, type CampaignStageId } from "./campaign";
import { MAX_LINEUP, SLOTS, type Slots } from "./engine";
import { COLLECTIBLE, COPY_LIMIT, PACKS, STARTING_POINTS } from "./gacha";
import { GUIDE_KEY, GUIDE_STEPS, useGuideStore, type GuideStep } from "./guide";
import { LINEUPS_KEY, tooManyGR, useLineupStore, type LineupPlace, type SavedLineup } from "./lineups";
import { MILESTONES, kindsCollected } from "./milestones";
import { PROGRESS_KEY, useProgressStore, type Drop } from "./progress";

export const BACKUP_FORMAT = "bible-quest-save";
/** Goes up when the shape of `BackupData` changes; add the step from the old shape to MIGRATIONS then. */
export const BACKUP_SCHEMA = 1;
/** The largest file read: the browser itself keeps no more than about this for a site. */
export const BACKUP_MAX_BYTES = 5_000_000;

const MAX_POINTS = 1_000_000_000;
const MAX_CLEARS = 1_000_000;
const MAX_TIME = 8_640_000_000_000_000; // the last moment a JavaScript date can hold

const SPEED_KEY = "bible-quest-auto-speed";
const PACK_KEY = "bible-quest-gacha-pack";
const NAV_KEY = "bq-nav-collapsed";
const GALLERY_FILTER_KEY = "bq-card-demo-rarity";
const GALLERY_LAYOUT_KEY = "bq-card-demo-layout";
const LOCALE_KEY = "bible-quest-locale";
const AUDIO_KEY = "bible-quest-audio";

/** The settings kept as bare words, and what each may be. A setting never touched is not in the file. */
const inRange = (low: number, high: number) => (v: string) => v.trim() !== "" && Number(v) >= low && Number(v) <= high;
const oneOf = (...words: string[]) => (v: string) => words.includes(v);
const PLAIN_SETTINGS: Record<string, { key: string; ok: (v: string) => boolean }> = {
  autoSpeed: { key: SPEED_KEY, ok: oneOf("1", "2") },
  pack: { key: PACK_KEY, ok: oneOf(...PACKS.map((p) => p.id)) },
  menu: { key: NAV_KEY, ok: oneOf("open", "closed") },
  cardScale: { key: SCALE_KEY, ok: inRange(0.5, 4) },
  cardStory: { key: STORY_KEY, ok: oneOf("on", "off") },
  battleStory: { key: BATTLE_STORY_KEY, ok: oneOf("on", "off") },
  galleryRarity: { key: GALLERY_FILTER_KEY, ok: oneOf("all", "N", "R", "SR", "SSR", "UR", "GR") },
  galleryLayout: { key: GALLERY_LAYOUT_KEY, ok: oneOf("grid", "timeline", "trinity", "disciples", "satan") },
};

/** Every place in localStorage the game writes to. A new one belongs here and in the file (a test compares). */
export const SAVE_KEYS = [PROGRESS_KEY, ACHIEVEMENTS_KEY, LINEUPS_KEY, GUIDE_KEY, LOCALE_KEY, AUDIO_KEY, ...Object.values(PLAIN_SETTINGS).map((s) => s.key)];

export interface BackupData {
  progress: {
    cleared: Partial<Record<CampaignStageId, number>>;
    collection: Partial<Record<CharacterId, number>>;
    history: Drop[];
    points: number;
    milestones: number[];
  };
  achievements: AchievementId[];
  lineups: Partial<Record<LineupPlace, SavedLineup>>;
  guide: { status: "active" | "done"; seen: GuideStep[] };
  settings: { locale: "zh" | "en"; muted: boolean; volume: number; plain: Record<string, string> };
}

export interface Backup {
  format: typeof BACKUP_FORMAT;
  schema: number;
  exportedAt: string;
  data: BackupData;
}

export type BackupProblem = "tooBig" | "notJson" | "notBackup" | "newer" | "badData";
export class BackupError extends Error {
  constructor(
    readonly problem: BackupProblem,
    /** Where in the file the first wrong value is. */
    readonly where = "",
  ) {
    super(where ? `${problem}: ${where}` : problem);
  }
}

type Rec = Record<string, unknown>;
const isRecord = (x: unknown): x is Rec => typeof x === "object" && x !== null && !Array.isArray(x);
const isInt = (x: unknown, low: number, high: number): x is number => Number.isSafeInteger(x) && (x as number) >= low && (x as number) <= high;
const STAGES = CAMPAIGN.map((c) => c.id) as string[];
const PLACES = [...STAGES, "own", "freePick"];
const isCard = (x: unknown): x is CharacterId => typeof x === "string" && (COLLECTIBLE as string[]).includes(x);
/** A fighter in a party: a card of the game, or one of its copies written the way the game writes them. */
const isFighter = (x: unknown): x is CharacterId => {
  if (typeof x !== "string") return false;
  const card = baseCharacter(x as CharacterId);
  const n = copyNumber(x as CharacterId);
  return Object.hasOwn(CHARACTER_ELEMENT, card) && isInt(n, 1, COPY_LIMIT) && copyOf(card, n) === x;
};

/** What reading something wrong does: a file is refused at once; the game's own save goes on without that part. */
type Bad = (where: string) => void;

/**
 * Goes through a save and keeps only what the rules of the game allow, reporting everything else to `bad`. A `strict`
 * reading (a file) also reports what is missing or unknown; the browser's own save may be from an older version, so
 * there a missing part takes its starting value.
 */
function readData(raw: unknown, strict: boolean, bad: Bad): BackupData {
  const rec = (x: unknown, where: string, keys?: readonly string[]): Rec => {
    if (!isRecord(x)) {
      if (strict || x !== undefined) bad(where);
      return {};
    }
    if (strict && keys) for (const k of [...keys.filter((key) => !Object.hasOwn(x, key)), ...Object.keys(x).filter((key) => !keys.includes(key))]) bad(`${where}.${k}`);
    return x;
  };
  const list = (x: unknown, where: string): unknown[] => {
    if (Array.isArray(x)) return x;
    if (strict || x !== undefined) bad(where);
    return [];
  };
  const value = <T>(x: unknown, ok: (x: unknown) => boolean, otherwise: T, where: string): T => {
    if (ok(x)) return x as T;
    if (strict || x !== undefined) bad(where);
    return otherwise;
  };
  /** The known words of a list, each once. */
  const words = <T>(x: unknown, known: readonly T[], where: string): T[] => {
    const out: T[] = [];
    for (const w of list(x, where)) if (known.includes(w as T) && !out.includes(w as T)) out.push(w as T);
      else bad(`${where}: ${String(w)}`);
    return out;
  };

  const data = rec(raw, "data", ["progress", "achievements", "lineups", "guide", "settings"]);

  const p = rec(data.progress, "progress", ["cleared", "collection", "history", "points", "milestones"]);
  const cleared: BackupData["progress"]["cleared"] = {};
  for (const [stage, n] of Object.entries(rec(p.cleared, "cleared")))
    if (STAGES.includes(stage) && isInt(n, 0, MAX_CLEARS)) cleared[stage as CampaignStageId] = n;
    else bad(`cleared.${stage}`);
  const collection: BackupData["progress"]["collection"] = {};
  for (const [card, n] of Object.entries(rec(p.collection, "collection"))) {
    if (isCard(card) && isInt(n, 1, COPY_LIMIT)) collection[card] = n;
    else {
      bad(`collection.${card}`);
      if (isCard(card) && isInt(n, COPY_LIMIT, MAX_CLEARS)) collection[card] = COPY_LIMIT; // from before there was a limit
    }
  }
  const history: Drop[] = [];
  list(p.history, "history").forEach((d, i) => {
    if (isRecord(d) && isCard(d.card) && STAGES.includes(d.stage as string) && isInt(d.at, 0, MAX_TIME) && (!strict || Object.keys(d).length === 3)) history.push({ card: d.card, stage: d.stage as CampaignStageId, at: d.at });
    else bad(`history[${i}]`);
  });
  const milestones = words(p.milestones, MILESTONES.map((m) => m.kinds), "milestones").filter((kinds) => {
    // The card and its record are always written together, and the card cannot be thrown away.
    if (collection[MILESTONES.find((m) => m.kinds === kinds)!.card]) return true;
    bad(`milestones: ${kinds}`);
    return false;
  });
  const points = value(p.points, (x) => isInt(x, 0, MAX_POINTS), STARTING_POINTS, "points");

  const lineups: BackupData["lineups"] = {};
  for (const [place, saved] of Object.entries(rec(data.lineups, "lineups"))) {
    const { lineup, slots } = isRecord(saved) ? saved : ({} as Rec);
    const fine =
      PLACES.includes(place) &&
      Array.isArray(lineup) && lineup.length > 0 && lineup.length <= MAX_LINEUP && lineup.every(isFighter) && new Set(lineup).size === lineup.length &&
      !(place === "own" && tooManyGR(lineup)) &&
      Array.isArray(slots) && slots.length <= SLOTS && slots.every((id) => id === null || lineup.includes(id)) && new Set(slots.filter(Boolean)).size === slots.filter(Boolean).length &&
      (!strict || Object.keys(saved as Rec).length === 2);
    if (fine) lineups[place as LineupPlace] = { lineup: lineup as CharacterId[], slots: slots as Slots };
    else bad(`lineups.${place}`);
  }

  const g = rec(data.guide, "guide", ["status", "seen"]);
  const s = rec(data.settings, "settings", ["locale", "muted", "volume", "plain"]);
  const plain: Record<string, string> = {};
  for (const [name, v] of Object.entries(rec(s.plain, "settings")))
    if (Object.hasOwn(PLAIN_SETTINGS, name) && typeof v === "string" && PLAIN_SETTINGS[name].ok(v)) plain[name] = v;
    else bad(`settings.${name}`);

  return {
    progress: { cleared, collection, history, points, milestones },
    achievements: words(data.achievements, ACHIEVEMENTS, "achievements"),
    lineups,
    // A backup is made by someone who has played: the guide is not forced on them again elsewhere.
    guide: { status: value(g.status, (x) => x === "active" || x === "done", "done" as const, "guide.status"), seen: words(g.seen, GUIDE_STEPS, "guide.seen") },
    settings: {
      locale: value(s.locale, (x) => x === "zh" || x === "en", "zh" as const, "settings.locale"),
      muted: value(s.muted, (x) => typeof x === "boolean", true, "settings.muted"),
      volume: value(s.volume, (x) => typeof x === "number" && x >= 0 && x <= 1, 0.45, "settings.volume"),
      plain,
    },
  };
}

/** The save in this browser, as data for a file, and what could not go in (cards past the limit, or no longer in the game). */
export function currentSave(storage: Pick<Storage, "getItem"> = localStorage): { data: BackupData; leftOut: string[] } {
  /** The state zustand keeps under a key; undefined when there is none or it cannot be read (the game starts anew then). */
  const state = (key: string): Rec | undefined => {
    try {
      const parsed: unknown = JSON.parse(storage.getItem(key) ?? "null");
      return isRecord(parsed) && isRecord(parsed.state) ? parsed.state : undefined;
    } catch {
      return undefined;
    }
  };
  const plain: Record<string, string> = {};
  for (const [name, { key, ok }] of Object.entries(PLAIN_SETTINGS)) {
    const v = storage.getItem(key);
    if (v !== null && ok(v)) plain[name] = v;
  }
  const audio = state(AUDIO_KEY);
  const guide = state(GUIDE_KEY);
  const leftOut: string[] = [];
  const data = readData(
    {
      progress: state(PROGRESS_KEY),
      achievements: state(ACHIEVEMENTS_KEY)?.unlocked,
      lineups: state(LINEUPS_KEY)?.saved,
      guide: guide?.status === "unset" ? undefined : guide,
      settings: { locale: state(LOCALE_KEY)?.locale, muted: audio?.muted, volume: audio?.volume, plain },
    },
    false,
    (where) => leftOut.push(where),
  );
  return { data, leftOut };
}

export const makeBackup = (data: BackupData, now = new Date()): Backup => ({ format: BACKUP_FORMAT, schema: BACKUP_SCHEMA, exportedAt: now.toISOString(), data });

/** The steps that bring an older file up to date: MIGRATIONS[n] turns the data of schema n into that of schema n + 1. */
type Migrations = Record<number, (data: unknown) => unknown>;
const MIGRATIONS: Migrations = {};

/** Reads a file's text. Throws a BackupError, before anything is changed, unless every part of it is right. */
export function readBackup(text: string, migrations: Migrations = MIGRATIONS, current = BACKUP_SCHEMA): Backup {
  if (text.length > BACKUP_MAX_BYTES) throw new BackupError("tooBig");
  let file: unknown;
  try {
    file = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new BackupError("notJson");
  }
  if (!isRecord(file) || file.format !== BACKUP_FORMAT || !isInt(file.schema, 1, Number.MAX_SAFE_INTEGER)) throw new BackupError("notBackup");
  if (file.schema > current) throw new BackupError("newer");
  const refuse: Bad = (where) => {
    throw new BackupError("badData", where);
  };
  if (typeof file.exportedAt !== "string" || Number.isNaN(Date.parse(file.exportedAt))) refuse("exportedAt");
  let data = file.data;
  for (let n = file.schema; n < current; n++) {
    if (!migrations[n]) refuse("schema");
    data = migrations[n](data);
  }
  return { format: BACKUP_FORMAT, schema: current, exportedAt: file.exportedAt as string, data: readData(data, true, refuse) };
}

/** What a save holds, to compare two of them at a glance. */
export function summary({ progress: p }: BackupData) {
  return {
    stages: Object.values(p.cleared).filter((n) => n! > 0).length,
    kinds: kindsCollected(p.collection),
    cards: Object.values(p.collection).reduce((n, c) => n + c!, 0),
    points: p.points,
    milestones: p.milestones.length,
  };
}

/** Everything the save consists of right now, to notice when another tab changes it. */
export const saveStamp = (storage: Pick<Storage, "getItem"> = localStorage) => JSON.stringify(SAVE_KEYS.map((k) => storage.getItem(k)));

/** Puts `data` in place of the save. All of it or nothing: if the browser refuses any part, the old save is put back and this throws. */
export function replaceSave(data: BackupData, storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> = localStorage): void {
  const kept = (state: unknown) => JSON.stringify({ state, version: 0 });
  const next: Record<string, string | null> = {
    ...Object.fromEntries(SAVE_KEYS.map((k) => [k, null])),
    [PROGRESS_KEY]: kept(data.progress),
    [ACHIEVEMENTS_KEY]: kept({ unlocked: data.achievements }),
    [LINEUPS_KEY]: kept({ saved: data.lineups }),
    [GUIDE_KEY]: kept(data.guide),
    [LOCALE_KEY]: kept({ locale: data.settings.locale }),
    [AUDIO_KEY]: kept({ muted: data.settings.muted, volume: data.settings.volume }),
  };
  for (const [name, v] of Object.entries(data.settings.plain)) next[PLAIN_SETTINGS[name].key] = v;
  const before = SAVE_KEYS.map((k) => [k, storage.getItem(k)] as const);
  const put = (k: string, v: string | null) => (v === null ? storage.removeItem(k) : storage.setItem(k, v));
  try {
    for (const k of SAVE_KEYS) {
      put(k, next[k]);
      if (storage.getItem(k) !== next[k]) throw new Error(`not kept: ${k}`);
    }
  } catch (e) {
    // The new parts go first, so the old ones have the room they had before.
    for (const [k, v] of before) if (storage.getItem(k) !== v) storage.removeItem(k);
    for (const [k, v] of before) if (storage.getItem(k) !== v) put(k, v);
    throw e;
  }
}

/** The stores read the save again after it was replaced. */
export async function rereadStores(): Promise<void> {
  for (const store of [useProgressStore, useAchievementStore, useLineupStore, useGuideStore, useLocaleStore, useAudioStore]) await store.persist.rehydrate();
}
