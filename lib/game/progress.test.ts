import { describe, expect, it } from "vitest";
import { MOCK_CHARACTER } from "../mock";
import type { Speech } from "../schema";
import { newCat, normalizeCat } from "../storage";
import { recordPet, recordTalk } from "./progress";

const speech = (mood: Speech["mood"], line = "こんにちは"): Speech => ({ line, mood, meaning: "あいさつ" });
const at = new Date("2026-12-17T12:00:00");

describe("recordTalk", () => {
  it("XP・ログ・図鑑が更新される", () => {
    const { cat, result } = recordTalk(newCat(MOCK_CHARACTER, null), speech("happy"), at);
    expect(cat.bond.xp).toBe(25);
    expect(cat.log).toHaveLength(1);
    expect(cat.moods.happy).toMatchObject({ line: "こんにちは", count: 1 });
    expect(result.newMood).toBe(true);
    expect(result.gained).toBe(25);
  });

  it("同じ気分は初回のセリフを残してカウントだけ増える", () => {
    const first = recordTalk(newCat(MOCK_CHARACTER, null), speech("happy", "一回目"), at).cat;
    const { cat, result } = recordTalk(first, speech("happy", "二回目"), at);
    expect(cat.moods.happy).toMatchObject({ line: "一回目", count: 2 });
    expect(result.newMood).toBe(false);
  });

  it("会話ログは最新30件まで", () => {
    let cat = newCat(MOCK_CHARACTER, null);
    for (let i = 0; i < 35; i++) cat = recordTalk(cat, speech("curious", `n${i}`), at).cat;
    expect(cat.log).toHaveLength(30);
    expect(cat.log[0].line).toBe("n34");
  });

  it("レベルアップで解放されたごほうびを返す", () => {
    const base = newCat(MOCK_CHARACTER, null);
    const { result } = recordTalk({ ...base, bond: { ...base.bond, xp: 10 } }, speech("happy"), at);
    expect(result.toLevel).toBe(2);
    expect(result.unlocked.map((u) => u.id)).toEqual(["ribbon"]);
  });
});

describe("recordPet", () => {
  it("上限に達すると保存データを変えない", () => {
    let cat = newCat(MOCK_CHARACTER, null);
    for (let i = 0; i < 10; i++) cat = recordPet(cat, at).cat;
    expect(cat.bond.xp).toBe(10);
    expect(recordPet(cat, at).cat).toBe(cat);
  });
});

describe("normalizeCat", () => {
  it("フェーズ2までの旧データに既定値を補う", () => {
    const cat = normalizeCat({ character: MOCK_CHARACTER, photo: null, createdAt: 1 });
    expect(cat?.bond.xp).toBe(0);
    expect(cat?.equipped).toEqual({ accessory: "none", background: "milk" });
    expect(cat?.log).toEqual([]);
  });

  it("未解放・不明な装備は既定に戻す", () => {
    const base = newCat(MOCK_CHARACTER, null);
    const cat = normalizeCat({ ...base, equipped: { accessory: "flower", background: "hack" } });
    expect(cat?.equipped).toEqual({ accessory: "none", background: "milk" });
  });

  it("壊れたデータは null", () => {
    expect(normalizeCat(null)).toBeNull();
    expect(normalizeCat({ photo: "x" })).toBeNull();
  });
});
