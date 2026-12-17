/** Rewards unlocked by bond level (accessories and backgrounds). */

export type AccessoryId = "none" | "ribbon" | "bell" | "flower";
export type BackgroundId = "milk" | "sunset" | "night" | "garden";

export type Unlock =
  | { kind: "accessory"; id: Exclude<AccessoryId, "none">; name: string; level: number }
  | { kind: "background"; id: Exclude<BackgroundId, "milk">; name: string; level: number };

export const UNLOCKS: Unlock[] = [
  { kind: "accessory", id: "ribbon", name: "Ribbon", level: 2 },
  { kind: "background", id: "sunset", name: "Sunset", level: 3 },
  { kind: "accessory", id: "bell", name: "Bell collar", level: 4 },
  { kind: "background", id: "night", name: "Moonlit night", level: 5 },
  { kind: "accessory", id: "flower", name: "Flower crown", level: 6 },
  { kind: "background", id: "garden", name: "Sunny garden", level: 8 },
];

export const ACCESSORY_NAMES: Record<AccessoryId, string> = {
  none: "None",
  ribbon: "Ribbon",
  bell: "Bell collar",
  flower: "Flower crown",
};

export const BACKGROUNDS: Record<BackgroundId, { name: string; css: string }> = {
  milk: { name: "Milk", css: "#f6e9d7" },
  sunset: { name: "Sunset", css: "linear-gradient(160deg,#ffd9b8,#f7a9a0)" },
  night: { name: "Moonlit night", css: "linear-gradient(160deg,#4b4a78,#8a7fb0)" },
  garden: { name: "Sunny garden", css: "linear-gradient(160deg,#dff0c8,#f7e9a8)" },
};

export function isUnlocked(u: Unlock, level: number) {
  return level >= u.level;
}

/** Everything newly unlocked going from fromLevel up to toLevel. */
export function newlyUnlocked(fromLevel: number, toLevel: number) {
  return UNLOCKS.filter((u) => u.level > fromLevel && u.level <= toLevel);
}

export function isAccessoryId(v: unknown): v is AccessoryId {
  return v === "none" || UNLOCKS.some((u) => u.kind === "accessory" && u.id === v);
}

export function isBackgroundId(v: unknown): v is BackgroundId {
  return v === "milk" || UNLOCKS.some((u) => u.kind === "background" && u.id === v);
}

/** Whether an equipped ID is unlocked (used to reset locked or unknown values to the default). */
export function accessoryAvailable(id: AccessoryId, level: number) {
  return id === "none" || UNLOCKS.some((u) => u.kind === "accessory" && u.id === id && isUnlocked(u, level));
}

export function backgroundAvailable(id: BackgroundId, level: number) {
  return id === "milk" || UNLOCKS.some((u) => u.kind === "background" && u.id === id && isUnlocked(u, level));
}
