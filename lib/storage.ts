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
/** 図鑑に載った気分カード(その気分で初めて出たセリフを残す) */
export type MoodEntry = { line: string; meaning: string; firstAt: number; count: number };

export type SavedCat = {
  character: Character;
  /** 縮小済みの猫写真(data URL)。端末内にのみ保存する */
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

/** 古い形式(フェーズ2までの保存データ)や壊れた値を、安全な形に整える */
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
    character: r.character,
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
    // 容量超過時は写真を落として保存し直す
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...cat, photo: null }));
    } catch {
      /* 保存できない環境では何もしない */
    }
  }
  // 同じタブの画面も更新する('storage' イベントは別タブにしか飛ばない)
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** 保存済みの生データ(useSyncExternalStore 用) */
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

/** 最新の保存データを読んで更新し、保存する。保存がなければ何もしない */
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
