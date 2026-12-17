import { describe, expect, it } from "vitest";
import { MOCK_CHARACTER } from "../mock";
import { newCat, normalizeCat, type SavedCat } from "../storage";
import { recordTalk } from "./progress";
import { BADGES, QUESTS, dailyFor, trackEvent, type EventKind } from "./quests";

const day1 = new Date("2026-12-17T10:00:00");
const day2 = new Date("2026-12-18T10:00:00");

function run(cat: SavedCat, kind: EventKind, times: number, now = day1) {
  let c = cat;
  const all = { quests: [] as string[], badges: [] as string[], xp: 0 };
  for (let i = 0; i < times; i++) {
    const r = trackEvent(c, kind, now);
    c = r.cat;
    all.quests.push(...r.result.quests);
    all.badges.push(...r.result.badges);
    all.xp += r.result.xp;
  }
  return { cat: c, ...all };
}

describe("daily quests", () => {
  it("completes a quest exactly once, when its goal is reached, and pays XP", () => {
    const base = newCat(MOCK_CHARACTER, null);
    const r = run(base, "talk", 5);
    expect(r.quests).toEqual(["talk3"]);
    expect(r.xp).toBe(20);
    expect(r.cat.bond.xp).toBe(20);
    expect(dailyFor(r.cat, day1).counts.talk).toBe(5);
  });

  it("other kinds don't progress a quest", () => {
    expect(run(newCat(MOCK_CHARACTER, null), "pet", 4).quests).toEqual([]);
    expect(run(newCat(MOCK_CHARACTER, null), "pet", 5).quests).toEqual(["pet5"]);
  });

  it("starts fresh on a new day", () => {
    const r = run(newCat(MOCK_CHARACTER, null), "talk", 3);
    const next = dailyFor(r.cat, day2);
    expect(next.counts.talk).toBe(0);
    expect(next.done).toEqual([]);
    const again = run(r.cat, "talk", 3, day2);
    expect(again.quests).toEqual(["talk3"]);
    expect(again.cat.stats.quests).toBe(2);
  });

  it("reports level-ups caused by quest XP", () => {
    const base = newCat(MOCK_CHARACTER, null);
    const cat = { ...base, bond: { ...base.bond, xp: 20 } };
    const r = trackEvent(run(cat, "talk", 2).cat, "talk", day1);
    expect(r.result.fromLevel).toBe(1);
    expect(r.result.toLevel).toBe(2); // 20 + 20 = 40 >= 30
  });
});

describe("badges", () => {
  it("awards badges once, with the time", () => {
    const r = run(recordTalk(newCat(MOCK_CHARACTER, null), { line: "hi", mood: "happy", meaning: "hi" }, day1).cat, "talk", 1);
    expect(r.badges).toEqual(["first_words"]);
    expect(r.cat.badges.first_words).toBe(day1.getTime());
    expect(run(r.cat, "talk", 1).badges).toEqual([]);
  });

  it("counts saved meows, translations and strokes", () => {
    expect(run(newCat(MOCK_CHARACTER, null), "save", 1).badges).toContain("first_meow");
    expect(run(newCat(MOCK_CHARACTER, null), "tell", 10).badges).toContain("translator");
    expect(run(newCat(MOCK_CHARACTER, null), "pet", 30).badges).toContain("petter");
  });

  it("finishing every quest in a day earns quest_hero", () => {
    let c = newCat(MOCK_CHARACTER, null);
    c = run(c, "talk", 3).cat;
    c = run(c, "tell", 2).cat;
    c = run(c, "pet", 5).cat;
    const r = run(c, "save", 1);
    expect(r.badges).toContain("quest_hero");
    expect(r.cat.stats.perfectDays).toBe(1);
  });

  it("every quest and badge id is unique", () => {
    expect(new Set(QUESTS.map((q) => q.id)).size).toBe(QUESTS.length);
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
  });
});

describe("saved data", () => {
  it("old saves load with empty quests, stats and badges; junk is dropped", () => {
    const old = { ...newCat(MOCK_CHARACTER, null) } as Partial<SavedCat>;
    delete old.daily;
    delete old.stats;
    delete old.badges;
    const n = normalizeCat(old)!;
    expect(n.stats).toEqual({ pets: 0, tells: 0, saves: 0, quests: 0, perfectDays: 0 });
    expect(n.badges).toEqual({});
    const messy = normalizeCat({ ...newCat(MOCK_CHARACTER, null), badges: { first_words: 5, nope: 3, chatterbox: "x" }, stats: { pets: -4, tells: "9" } })!;
    expect(messy.badges).toEqual({ first_words: 5 });
    expect(messy.stats.pets).toBe(0);
    expect(messy.stats.tells).toBe(0);
  });
});
