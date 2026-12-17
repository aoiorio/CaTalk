import { describe, expect, it } from "vitest";
import {
  INITIAL_BOND,
  PET_DAILY_CAP,
  applyPet,
  applyTalk,
  currentStreak,
  dayKey,
  levelFromXp,
  levelProgress,
  talkedToday,
} from "./bond";
import { newlyUnlocked } from "./unlocks";

const day = (s: string) => new Date(`${s}T12:00:00`);

describe("level", () => {
  it("XPからレベルを決める", () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(29)).toBe(1);
    expect(levelFromXp(30)).toBe(2);
    expect(levelFromXp(149)).toBe(3);
    expect(levelFromXp(99999)).toBe(10);
  });

  it("次のレベルまでの進み具合を返す", () => {
    expect(levelProgress(55)).toMatchObject({ level: 2, current: 25, needed: 50, max: false });
    expect(levelProgress(55).ratio).toBeCloseTo(0.5);
    expect(levelProgress(5000)).toMatchObject({ level: 10, ratio: 1, max: true });
  });
});

describe("applyTalk", () => {
  it("初回の会話はデイリーボーナス込みで 10 + 15", () => {
    const r = applyTalk(INITIAL_BOND, day("2026-12-17"));
    expect(r.gained).toBe(25);
    expect(r.dailyBonus).toBe(15);
    expect(r.bond).toMatchObject({ xp: 25, talks: 1, streak: 1, lastTalkDay: "2026-12-17" });
  });

  it("同じ日の2回目はボーナスなし", () => {
    const first = applyTalk(INITIAL_BOND, day("2026-12-17")).bond;
    const r = applyTalk(first, day("2026-12-17"));
    expect(r.gained).toBe(10);
    expect(r.dailyBonus).toBe(0);
    expect(r.bond.streak).toBe(1);
    expect(r.bond.talks).toBe(2);
  });

  it("翌日に続けると連続日数が増え、ボーナスも増える", () => {
    const d1 = applyTalk(INITIAL_BOND, day("2026-12-17")).bond;
    const r = applyTalk(d1, day("2026-12-18"));
    expect(r.bond.streak).toBe(2);
    expect(r.dailyBonus).toBe(15 + 2);
  });

  it("1日あいたら連続は1に戻る", () => {
    const d1 = applyTalk(INITIAL_BOND, day("2026-12-17")).bond;
    const r = applyTalk(d1, day("2026-12-19"));
    expect(r.bond.streak).toBe(1);
  });

  it("月またぎでも連続になる", () => {
    const d1 = applyTalk(INITIAL_BOND, day("2026-12-31")).bond;
    expect(applyTalk(d1, day("2027-01-01")).bond.streak).toBe(2);
  });

  it("レベルアップを検出する", () => {
    const r = applyTalk({ ...INITIAL_BOND, xp: 10 }, day("2026-12-17"));
    expect(r.fromLevel).toBe(1);
    expect(r.toLevel).toBe(2);
  });
});

describe("applyPet", () => {
  it("1回で+1、1日の上限で止まる", () => {
    let bond = INITIAL_BOND;
    let total = 0;
    for (let i = 0; i < PET_DAILY_CAP + 5; i++) {
      const r = applyPet(bond, day("2026-12-17"));
      bond = r.bond;
      total += r.gained;
    }
    expect(total).toBe(PET_DAILY_CAP);
    expect(bond.xp).toBe(PET_DAILY_CAP);
  });

  it("日が変わると上限がリセットされる", () => {
    let bond = INITIAL_BOND;
    for (let i = 0; i < PET_DAILY_CAP; i++) bond = applyPet(bond, day("2026-12-17")).bond;
    expect(applyPet(bond, day("2026-12-18")).gained).toBe(1);
  });
});

describe("helpers", () => {
  it("talkedToday / currentStreak", () => {
    const bond = applyTalk(INITIAL_BOND, day("2026-12-17")).bond;
    expect(talkedToday(bond, day("2026-12-17"))).toBe(true);
    expect(talkedToday(bond, day("2026-12-18"))).toBe(false);
    expect(currentStreak(bond, day("2026-12-18"))).toBe(1); // 昨日話した → まだ続いている
    expect(currentStreak(bond, day("2026-12-20"))).toBe(0);
  });

  it("dayKey はローカル日付", () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("newlyUnlocked は区間内のレベルだけ返す", () => {
    expect(newlyUnlocked(1, 2).map((u) => u.id)).toEqual(["ribbon"]);
    expect(newlyUnlocked(1, 4).map((u) => u.id)).toEqual(["ribbon", "sunset", "bell"]);
    expect(newlyUnlocked(2, 2)).toEqual([]);
  });
});
