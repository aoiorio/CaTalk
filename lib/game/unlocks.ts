/** 絆レベルで解放されるごほうび(アクセサリー・背景) */

export type AccessoryId = "none" | "ribbon" | "bell" | "flower";
export type BackgroundId = "milk" | "sunset" | "night" | "garden";

export type Unlock =
  | { kind: "accessory"; id: Exclude<AccessoryId, "none">; name: string; level: number }
  | { kind: "background"; id: Exclude<BackgroundId, "milk">; name: string; level: number };

export const UNLOCKS: Unlock[] = [
  { kind: "accessory", id: "ribbon", name: "リボン", level: 2 },
  { kind: "background", id: "sunset", name: "ゆうやけ", level: 3 },
  { kind: "accessory", id: "bell", name: "すずの首輪", level: 4 },
  { kind: "background", id: "night", name: "おつきみ", level: 5 },
  { kind: "accessory", id: "flower", name: "はなかんむり", level: 6 },
  { kind: "background", id: "garden", name: "ひだまりの庭", level: 8 },
];

export const ACCESSORY_NAMES: Record<AccessoryId, string> = {
  none: "なし",
  ribbon: "リボン",
  bell: "すずの首輪",
  flower: "はなかんむり",
};

export const BACKGROUNDS: Record<BackgroundId, { name: string; css: string }> = {
  milk: { name: "ミルク", css: "#f6e9d7" },
  sunset: { name: "ゆうやけ", css: "linear-gradient(160deg,#ffd9b8,#f7a9a0)" },
  night: { name: "おつきみ", css: "linear-gradient(160deg,#4b4a78,#8a7fb0)" },
  garden: { name: "ひだまりの庭", css: "linear-gradient(160deg,#dff0c8,#f7e9a8)" },
};

export function isUnlocked(u: Unlock, level: number) {
  return level >= u.level;
}

/** fromLevel を超えて toLevel までに新しく解放されたもの */
export function newlyUnlocked(fromLevel: number, toLevel: number) {
  return UNLOCKS.filter((u) => u.level > fromLevel && u.level <= toLevel);
}

export function isAccessoryId(v: unknown): v is AccessoryId {
  return v === "none" || UNLOCKS.some((u) => u.kind === "accessory" && u.id === v);
}

export function isBackgroundId(v: unknown): v is BackgroundId {
  return v === "milk" || UNLOCKS.some((u) => u.kind === "background" && u.id === v);
}

/** 装備IDが解放済みか(未解放や不明な値は既定に戻すために使う) */
export function accessoryAvailable(id: AccessoryId, level: number) {
  return id === "none" || UNLOCKS.some((u) => u.kind === "accessory" && u.id === id && isUnlocked(u, level));
}

export function backgroundAvailable(id: BackgroundId, level: number) {
  return id === "milk" || UNLOCKS.some((u) => u.kind === "background" && u.id === id && isUnlocked(u, level));
}
