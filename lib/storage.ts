import { INITIAL_BOND, levelFromXp, type Bond } from "./game/bond";
import {
  accessoryAvailable,
  backgroundAvailable,
  isAccessoryId,
  isBackgroundId,
  type AccessoryId,
  type BackgroundId,
} from "./game/unlocks";
import type { Character, Speech } from "./schema";

const KEY = "catalk:character:v1";
const CHANGE_EVENT = "catalk:cat";

export type LogEntry = { line: string; mood: Speech["mood"]; meaning: string; at: number };
/** A mood card in the collection (keeps the first line that showed that mood). */
export type MoodEntry = { line: string; meaning: string; firstAt: number; count: number };

export type SavedCat = {
  character: Character;
  /** Downscaled cat photo (data URL). Stored on this device only. */
  photo: string | null;
  createdAt: number;
  bond: Bond;
  equipped: { accessory: AccessoryId; background: BackgroundId };
  log: LogEntry[];
  moods: Partial<Record<Speech["mood"], MoodEntry>>;
};

export function newCat(character: Character, photo: string | null, now = Date.now()): SavedCat {
  return {
    character,
    photo,
    createdAt: now,
    bond: { ...INITIAL_BOND },
    equipped: { accessory: "none", background: "milk" },
    log: [],
    moods: {},
  };
}

/** Fills in defaults for data saved in older formats, and repairs broken values. */
export function normalizeCat(input: unknown): SavedCat | null {
  if (!input || typeof input !== "object") return null;
  const r = input as Partial<SavedCat>;
  if (!r.character || typeof r.character !== "object") return null;

  const bond: Bond = { ...INITIAL_BOND, ...(r.bond ?? {}) };
  if (!Number.isFinite(bond.xp) || bond.xp < 0) bond.xp = 0;
  const level = levelFromXp(bond.xp);

  const accessory = isAccessoryId(r.equipped?.accessory) ? r.equipped.accessory : "none";
  const background = isBackgroundId(r.equipped?.background) ? r.equipped.background : "milk";

  return {
    // Older saves have no `quirk` (they had a Japanese-style first-person field instead)
    character: { ...r.character, quirk: typeof r.character.quirk === "string" ? r.character.quirk : "" },
    photo: typeof r.photo === "string" ? r.photo : null,
    createdAt: typeof r.createdAt === "number" ? r.createdAt : Date.now(),
    bond,
    equipped: {
      accessory: accessoryAvailable(accessory, level) ? accessory : "none",
      background: backgroundAvailable(background, level) ? background : "milk",
    },
    log: Array.isArray(r.log) ? r.log.slice(0, 30) : [],
    moods: r.moods && typeof r.moods === "object" ? r.moods : {},
  };
}

export function saveCat(cat: SavedCat) {
  try {
    localStorage.setItem(KEY, JSON.stringify(cat));
  } catch {
    // If storage is full, drop the photo and save again
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...cat, photo: null }));
    } catch {
      /* Do nothing in environments that cannot save */
    }
  }
  // Update screens in this tab too (the 'storage' event only fires in other tabs)
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** The raw saved data (for useSyncExternalStore). */
export function readRawCat(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function parseCat(raw: string | null): SavedCat | null {
  try {
    return raw ? normalizeCat(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function loadCat(): SavedCat | null {
  return parseCat(readRawCat());
}

/** Reads the latest saved data, updates it and saves it. Does nothing if nothing is saved. */
export function updateCat<T>(fn: (cat: SavedCat) => { cat: SavedCat; result: T }): T | null {
  const current = loadCat();
  if (!current) return null;
  const { cat, result } = fn(current);
  saveCat(cat);
  return result;
}

export function subscribeCat(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}
