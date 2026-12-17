import { describe, expect, it } from "vitest";
import { MOCK_CHARACTER } from "../mock";
import type { Speech } from "../schema";
import { newCat, normalizeCat } from "../storage";
import { recordPet, recordTalk } from "./progress";

const speech = (mood: Speech["mood"], line = "Hello"): Speech => ({ line, mood, meaning: "A greeting" });
const at = new Date("2026-12-17T12:00:00");

describe("recordTalk", () => {
  it("updates XP, the chat log and the collection", () => {
    const { cat, result } = recordTalk(newCat(MOCK_CHARACTER, null), speech("happy"), at);
    expect(cat.bond.xp).toBe(25);
    expect(cat.log).toHaveLength(1);
    expect(cat.moods.happy).toMatchObject({ line: "Hello", count: 1 });
    expect(result.newMood).toBe(true);
    expect(result.gained).toBe(25);
  });

  it("a repeated mood keeps the first line and only bumps the count", () => {
    const first = recordTalk(newCat(MOCK_CHARACTER, null), speech("happy", "first"), at).cat;
    const { cat, result } = recordTalk(first, speech("happy", "second"), at);
    expect(cat.moods.happy).toMatchObject({ line: "first", count: 2 });
    expect(result.newMood).toBe(false);
  });

  it("the chat log keeps the latest 30 entries", () => {
    let cat = newCat(MOCK_CHARACTER, null);
    for (let i = 0; i < 35; i++) cat = recordTalk(cat, speech("curious", `n${i}`), at).cat;
    expect(cat.log).toHaveLength(30);
    expect(cat.log[0].line).toBe("n34");
  });

  it("returns rewards unlocked by a level up", () => {
    const base = newCat(MOCK_CHARACTER, null);
    const { result } = recordTalk({ ...base, bond: { ...base.bond, xp: 10 } }, speech("happy"), at);
    expect(result.toLevel).toBe(2);
    expect(result.unlocked.map((u) => u.id)).toEqual(["ribbon"]);
  });
});

describe("recordPet", () => {
  it("leaves the saved data untouched once the cap is reached", () => {
    let cat = newCat(MOCK_CHARACTER, null);
    for (let i = 0; i < 10; i++) cat = recordPet(cat, at).cat;
    expect(cat.bond.xp).toBe(10);
    expect(recordPet(cat, at).cat).toBe(cat);
  });
});

describe("normalizeCat", () => {
  it("fills defaults into data saved by older versions", () => {
    const cat = normalizeCat({ character: MOCK_CHARACTER, photo: null, createdAt: 1 });
    expect(cat?.bond.xp).toBe(0);
    expect(cat?.equipped).toEqual({ accessory: "none", background: "milk" });
    expect(cat?.log).toEqual([]);
  });

  it("adds an empty quirk to characters saved before the field existed", () => {
    const { quirk, ...legacy } = MOCK_CHARACTER;
    void quirk;
    const cat = normalizeCat({ character: { ...legacy, firstPerson: "boku" }, photo: null, createdAt: 1 });
    expect(cat?.character.quirk).toBe("");
  });

  it("resets locked or unknown equipment to the default", () => {
    const base = newCat(MOCK_CHARACTER, null);
    const cat = normalizeCat({ ...base, equipped: { accessory: "flower", background: "hack" } });
    expect(cat?.equipped).toEqual({ accessory: "none", background: "milk" });
  });

  it("broken data becomes null", () => {
    expect(normalizeCat(null)).toBeNull();
    expect(normalizeCat({ photo: "x" })).toBeNull();
  });
});
