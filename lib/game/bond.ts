/** Bond XP and level calculations: pure functions only, independent of the UI and storage. */

/** Cumulative XP needed to reach level N (array index = level - 1). */
export const LEVEL_XP = [0, 30, 80, 150, 250, 400, 600, 850, 1150, 1500];
export const MAX_LEVEL = LEVEL_XP.length;

export const TALK_XP = 10;
export const DAILY_BONUS_XP = 15; // first conversation of the day
export const STREAK_STEP_XP = 2; // extra per day of streak
export const STREAK_CAP = 5;
export const PET_DAILY_CAP = 10; // petting adds at most 10 XP per day

export type Bond = {
  xp: number;
  talks: number;
  streak: number;
  lastTalkDay: string | null;
  petDay: string | null;
  petXpToday: number;
};

export const INITIAL_BOND: Bond = {
  xp: 0,
  talks: 0,
  streak: 0,
  lastTalkDay: null,
  petDay: null,
  petXpToday: 0,
};

export function levelFromXp(xp: number) {
  let level = 1;
  for (let i = 0; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]) level = i + 1;
  return level;
}

export function levelProgress(xp: number) {
  const level = levelFromXp(xp);
  if (level >= MAX_LEVEL) return { level, current: 0, needed: 0, ratio: 1, max: true };
  const base = LEVEL_XP[level - 1];
  const next = LEVEL_XP[level];
  return { level, current: xp - base, needed: next - base, ratio: (xp - base) / (next - base), max: false };
}

/** The device's local date (YYYY-MM-DD). The daily bonus follows the player's own day. */
export function dayKey(d: Date = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function dayDiff(from: string, to: string) {
  const parse = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((parse(to) - parse(from)) / 86_400_000);
}

export type BondChange = {
  bond: Bond;
  gained: number;
  dailyBonus: number;
  fromLevel: number;
  toLevel: number;
};

export function applyTalk(bond: Bond, now: Date = new Date()): BondChange {
  const today = dayKey(now);
  const first = bond.lastTalkDay !== today;

  let streak = bond.streak;
  if (first) {
    streak = bond.lastTalkDay && dayDiff(bond.lastTalkDay, today) === 1 ? bond.streak + 1 : 1;
  }
  const dailyBonus = first ? DAILY_BONUS_XP + STREAK_STEP_XP * Math.min(streak - 1, STREAK_CAP) : 0;
  const gained = TALK_XP + dailyBonus;

  return {
    bond: { ...bond, xp: bond.xp + gained, talks: bond.talks + 1, streak, lastTalkDay: today },
    gained,
    dailyBonus,
    fromLevel: levelFromXp(bond.xp),
    toLevel: levelFromXp(bond.xp + gained),
  };
}

/** One petting stroke (+1). Adds nothing once the daily cap is reached. */
export function applyPet(bond: Bond, now: Date = new Date()): BondChange {
  const today = dayKey(now);
  const petXpToday = bond.petDay === today ? bond.petXpToday : 0;
  const fromLevel = levelFromXp(bond.xp);
  if (petXpToday >= PET_DAILY_CAP) {
    return { bond: { ...bond, petDay: today, petXpToday }, gained: 0, dailyBonus: 0, fromLevel, toLevel: fromLevel };
  }
  return {
    bond: { ...bond, xp: bond.xp + 1, petDay: today, petXpToday: petXpToday + 1 },
    gained: 1,
    dailyBonus: 0,
    fromLevel,
    toLevel: levelFromXp(bond.xp + 1),
  };
}

/** Whether they have already talked today (daily bonus claimed). */
export function talkedToday(bond: Bond, now: Date = new Date()) {
  return bond.lastTalkDay === dayKey(now);
}

/** Streak length. Shown as 0 if it broke before yesterday. */
export function currentStreak(bond: Bond, now: Date = new Date()) {
  if (!bond.lastTalkDay) return 0;
  return dayDiff(bond.lastTalkDay, dayKey(now)) <= 1 ? bond.streak : 0;
}
