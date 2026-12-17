/** Daily quests, badges and lifetime stats. Pure functions only (no UI, no storage). */
import { MOODS } from "../schema";
import type { SavedCat } from "../storage";
import { dayKey, levelFromXp, MAX_LEVEL } from "./bond";
import { newToys, type ToyId } from "./toys";
import { newlyUnlocked, type Unlock } from "./unlocks";

export type EventKind = "talk" | "tell" | "pet" | "save";

export const QUESTS = [
  { id: "talk3", kind: "talk", goal: 3, xp: 20 },
  { id: "tell2", kind: "tell", goal: 2, xp: 15 },
  { id: "pet5", kind: "pet", goal: 5, xp: 10 },
  { id: "save1", kind: "save", goal: 1, xp: 15 },
] as const satisfies readonly { id: string; kind: EventKind; goal: number; xp: number }[];

export type QuestId = (typeof QUESTS)[number]["id"];

export type Daily = { day: string; counts: Record<EventKind, number>; done: QuestId[] };
export type Stats = { pets: number; tells: number; saves: number; quests: number; perfectDays: number };

export const BADGES = [
  { id: "first_words", test: (c) => c.bond.talks >= 1 },
  { id: "chatterbox", test: (c) => c.bond.talks >= 20 },
  { id: "streak3", test: (c) => c.bond.streak >= 3 },
  { id: "streak7", test: (c) => c.bond.streak >= 7 },
  { id: "mood_hunter", test: (c) => foundMoods(c) >= 4 },
  { id: "mood_master", test: (c) => foundMoods(c) >= MOODS.length },
  { id: "first_meow", test: (c) => c.stats.saves >= 1 },
  { id: "meow_archive", test: (c) => c.stats.saves >= 5 },
  { id: "translator", test: (c) => c.stats.tells >= 10 },
  { id: "petter", test: (c) => c.stats.pets >= 30 },
  { id: "quest_hero", test: (c) => c.stats.perfectDays >= 1 },
  { id: "bonded", test: (c) => levelFromXp(c.bond.xp) >= 5 },
  { id: "soulmate", test: (c) => levelFromXp(c.bond.xp) >= MAX_LEVEL },
] as const satisfies readonly { id: string; test: (cat: SavedCat) => boolean }[];

export type BadgeId = (typeof BADGES)[number]["id"];

export const BADGE_IDS: readonly BadgeId[] = BADGES.map((b) => b.id);
const isBadgeId = (v: string): v is BadgeId => (BADGE_IDS as readonly string[]).includes(v);
const isQuestId = (v: unknown): v is QuestId => QUESTS.some((q) => q.id === v);

export function foundMoods(cat: Pick<SavedCat, "moods">) {
  return MOODS.filter((m) => cat.moods[m]).length;
}

export const INITIAL_STATS: Stats = { pets: 0, tells: 0, saves: 0, quests: 0, perfectDays: 0 };

export const emptyDaily = (day: string): Daily => ({ day, counts: { talk: 0, tell: 0, pet: 0, save: 0 }, done: [] });

const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export function normalizeStats(input: unknown): Stats {
  const r = (input && typeof input === "object" ? input : {}) as Partial<Stats>;
  return {
    pets: count(r.pets),
    tells: count(r.tells),
    saves: count(r.saves),
    quests: count(r.quests),
    perfectDays: count(r.perfectDays),
  };
}

export function normalizeDaily(input: unknown): Daily {
  const r = (input && typeof input === "object" ? input : {}) as Partial<Daily>;
  const c = (r.counts ?? {}) as Partial<Daily["counts"]>;
  return {
    day: typeof r.day === "string" ? r.day : "",
    counts: { talk: count(c.talk), tell: count(c.tell), pet: count(c.pet), save: count(c.save) },
    done: Array.isArray(r.done) ? r.done.filter(isQuestId) : [],
  };
}

export function normalizeBadges(input: unknown): Partial<Record<BadgeId, number>> {
  const out: Partial<Record<BadgeId, number>> = {};
  if (input && typeof input === "object") {
    for (const [k, v] of Object.entries(input)) if (isBadgeId(k) && typeof v === "number") out[k] = v;
  }
  return out;
}

/** Today's quest progress (a fresh sheet if the saved one is from another day). */
export function dailyFor(cat: Pick<SavedCat, "daily">, now: Date = new Date()): Daily {
  const today = dayKey(now);
  return cat.daily.day === today ? cat.daily : emptyDaily(today);
}

export type TrackResult = {
  /** Quests completed by this action. */
  quests: QuestId[];
  /** Bonus XP from those quests. */
  xp: number;
  badges: BadgeId[];
  /** Cat toys newly earned by this action (translations only). */
  toys: ToyId[];
  fromLevel: number;
  toLevel: number;
  unlocked: Unlock[];
};

/** Records one action (a chat, a translation, a stroke, a saved meow): progresses quests, awards badges. */
export function trackEvent(cat: SavedCat, kind: EventKind, now: Date = new Date()): { cat: SavedCat; result: TrackResult } {
  const fromLevel = levelFromXp(cat.bond.xp);
  const before = dailyFor(cat, now);
  const counts = { ...before.counts, [kind]: before.counts[kind] + 1 };

  const completed = QUESTS.filter((q) => q.kind === kind && counts[kind] >= q.goal && !before.done.includes(q.id));
  const done = [...before.done, ...completed.map((q) => q.id)];
  const xp = completed.reduce((sum, q) => sum + q.xp, 0);

  const stats: Stats = { ...cat.stats };
  if (kind === "pet") stats.pets++;
  if (kind === "tell") stats.tells++;
  if (kind === "save") stats.saves++;
  stats.quests += completed.length;
  if (completed.length > 0 && done.length === QUESTS.length) stats.perfectDays++;

  let next: SavedCat = {
    ...cat,
    daily: { day: before.day, counts, done },
    stats,
    bond: { ...cat.bond, xp: cat.bond.xp + xp },
  };
  const earned = BADGES.filter((b) => !next.badges[b.id] && b.test(next));
  if (earned.length) {
    next = { ...next, badges: { ...next.badges, ...Object.fromEntries(earned.map((b) => [b.id, now.getTime()])) } };
  }
  const toLevel = levelFromXp(next.bond.xp);
  return {
    cat: next,
    result: {
      quests: completed.map((q) => q.id),
      xp,
      badges: earned.map((b) => b.id),
      toys: newToys(cat.stats.tells, stats.tells).map((t) => t.id),
      fromLevel,
      toLevel,
      unlocked: newlyUnlocked(fromLevel, toLevel),
    },
  };
}
