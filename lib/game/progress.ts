import { cleanName, type Speech } from "../schema";
import { VOICE_LIMIT, type SavedCat, type VoiceEntry } from "../storage";
import { applyPet, applyTalk } from "./bond";
import { newlyUnlocked, type Unlock } from "./unlocks";

export type Reward = {
  gained: number;
  dailyBonus: number;
  fromLevel: number;
  toLevel: number;
  unlocked: Unlock[];
  /** This is the first time they got this mood card. */
  newMood: boolean;
};

const LOG_LIMIT = 30;

/** Update applied when a conversation happens (bond XP, chat log, collection). */
export function recordTalk(cat: SavedCat, speech: Speech, now: Date = new Date()) {
  const change = applyTalk(cat.bond, now);
  const prev = cat.moods[speech.mood];
  const at = now.getTime();

  const next: SavedCat = {
    ...cat,
    bond: change.bond,
    log: [{ line: speech.line, mood: speech.mood, meaning: speech.meaning, at }, ...cat.log].slice(0, LOG_LIMIT),
    moods: {
      ...cat.moods,
      [speech.mood]: prev
        ? { ...prev, count: prev.count + 1 }
        : { line: speech.line, meaning: speech.meaning, firstAt: at, count: 1 },
    },
  };
  const result: Reward = {
    gained: change.gained,
    dailyBonus: change.dailyBonus,
    fromLevel: change.fromLevel,
    toLevel: change.toLevel,
    unlocked: newlyUnlocked(change.fromLevel, change.toLevel),
    newMood: !prev,
  };
  return { cat: next, result };
}

/** One petting stroke. */
export function recordPet(cat: SavedCat, now: Date = new Date()) {
  const change = applyPet(cat.bond, now);
  const result = {
    gained: change.gained,
    fromLevel: change.fromLevel,
    toLevel: change.toLevel,
    unlocked: newlyUnlocked(change.fromLevel, change.toLevel),
  };
  return { cat: change.gained ? { ...cat, bond: change.bond } : cat, result };
}

export function equip(cat: SavedCat, patch: Partial<SavedCat["equipped"]>): SavedCat {
  return { ...cat, equipped: { ...cat.equipped, ...patch } };
}

/** Renames the character. An empty or unusable name leaves the old one in place. */
export function renameCat(cat: SavedCat, rawName: string): SavedCat {
  const name = cleanName(rawName);
  return name ? { ...cat, character: { ...cat.character, name } } : cat;
}

/** Adds a saved recording (newest first). Returns the ids of recordings pushed out by the limit. */
export function addVoice(cat: SavedCat, entry: VoiceEntry) {
  const all = [entry, ...cat.voices.filter((v) => v.id !== entry.id)];
  return { cat: { ...cat, voices: all.slice(0, VOICE_LIMIT) }, dropped: all.slice(VOICE_LIMIT).map((v) => v.id) };
}

export function removeVoice(cat: SavedCat, id: string): SavedCat {
  return { ...cat, voices: cat.voices.filter((v) => v.id !== id) };
}
