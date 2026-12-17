import { describe, expect, it } from "vitest";
import { MOCK_CHARACTER } from "../mock";
import type { Speech } from "../schema";
import { VOICE_LIMIT, newCat, normalizeCat, type VoiceEntry } from "../storage";
import { addVoice, recordPet, recordTalk, removeVoice, renameCat } from "./progress";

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

describe("renameCat", () => {
  const base = newCat(MOCK_CHARACTER, null);

  it("renames and tidies the name", () => {
    expect(renameCat(base, "  Mochi   Maru ").character.name).toBe("Mochi Maru");
    expect(renameCat(base, "もち").character.name).toBe("もち");
  });

  it("limits the length and strips markup and control characters", () => {
    expect(renameCat(base, "x".repeat(60)).character.name).toHaveLength(24);
    expect(renameCat(base, "<b>Mochi</b>\n").character.name).toBe("b Mochi /b");
  });

  it("keeps the old name when the new one is empty", () => {
    expect(renameCat(base, "   ").character.name).toBe(MOCK_CHARACTER.name);
    expect(renameCat(base, "").character.name).toBe(MOCK_CHARACTER.name);
  });

  it("does not touch anything else", () => {
    const renamed = renameCat(base, "Mochi");
    expect({ ...renamed, character: { ...renamed.character, name: base.character.name } }).toEqual(base);
  });
});

describe("saved voices", () => {
  const entry = (id: string): VoiceEntry => ({ id, at: 1, durationSec: 2, mood: "hungry", line: "Dinner?", meaning: "Where's my dinner?" });

  it("adds newest first and removes by id", () => {
    let cat = newCat(MOCK_CHARACTER, null);
    cat = addVoice(cat, entry("a")).cat;
    cat = addVoice(cat, entry("b")).cat;
    expect(cat.voices.map((v) => v.id)).toEqual(["b", "a"]);
    expect(removeVoice(cat, "b").voices.map((v) => v.id)).toEqual(["a"]);
  });

  it("keeps at most VOICE_LIMIT and reports the dropped ones", () => {
    let cat = newCat(MOCK_CHARACTER, null);
    let dropped: string[] = [];
    for (let i = 0; i < VOICE_LIMIT + 3; i++) ({ cat, dropped } = addVoice(cat, entry(`v${i}`)));
    expect(cat.voices).toHaveLength(VOICE_LIMIT);
    expect(cat.voices[0].id).toBe(`v${VOICE_LIMIT + 2}`);
    expect(dropped).toEqual(["v2"]);
  });

  it("saving the same id twice does not duplicate it", () => {
    let cat = addVoice(newCat(MOCK_CHARACTER, null), entry("a")).cat;
    cat = addVoice(cat, entry("a")).cat;
    expect(cat.voices).toHaveLength(1);
  });

  it("old saves without voices load with an empty list, and bad entries are dropped", () => {
    const old = { ...newCat(MOCK_CHARACTER, null) } as Partial<ReturnType<typeof newCat>>;
    delete old.voices;
    expect(normalizeCat(old)?.voices).toEqual([]);
    const messy = { ...newCat(MOCK_CHARACTER, null), voices: [entry("ok"), { id: 5 }, null, { ...entry("bad"), mood: "nope" }] };
    expect(normalizeCat(messy)?.voices.map((v) => v.id)).toEqual(["ok"]);
  });
});
