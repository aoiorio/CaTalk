import type { Character } from "./schema";

const KEY = "catalk:character:v1";

export type SavedCat = {
  character: Character;
  /** 縮小済みの猫写真(data URL)。端末内にのみ保存する */
  photo: string | null;
  createdAt: number;
};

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
}

export function loadCat(): SavedCat | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SavedCat) : null;
  } catch {
    return null;
  }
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
    return raw ? (JSON.parse(raw) as SavedCat) : null;
  } catch {
    return null;
  }
}

export function subscribeCat(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}
