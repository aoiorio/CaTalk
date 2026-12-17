import { describe, expect, it } from "vitest";
import { format, pickLang } from "./lang";
import { MESSAGES, type MessageKey } from "./messages";

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("messages", () => {
  const keys = Object.keys(MESSAGES.en) as MessageKey[];

  it("Japanese defines exactly the same keys as English", () => {
    expect(Object.keys(MESSAGES.ja).sort()).toEqual([...keys].sort());
  });

  it("no message is empty, and placeholders match between languages", () => {
    for (const k of keys) {
      expect(MESSAGES.en[k].length, `en ${k}`).toBeGreaterThan(0);
      expect(MESSAGES.ja[k].length, `ja ${k}`).toBeGreaterThan(0);
      expect(placeholders(MESSAGES.ja[k]), k).toEqual(placeholders(MESSAGES.en[k]));
    }
  });

  it("the example chips have the same count in both languages", () => {
    expect(MESSAGES.ja["talk.examples"].split("|")).toHaveLength(MESSAGES.en["talk.examples"].split("|").length);
  });

  it("has a name for every toy, badge and rank", async () => {
    const { TOYS } = await import("../game/toys");
    const { BADGES } = await import("../game/quests");
    for (const t of TOYS) expect(`toy.${t.id}` in MESSAGES.en, t.id).toBe(true);
    for (const b of BADGES) {
      expect(`badge.${b.id}.name` in MESSAGES.en, b.id).toBe(true);
      expect(`badge.${b.id}.desc` in MESSAGES.en, b.id).toBe(true);
    }
    for (let i = 1; i <= 10; i++) expect(`rank.${i}` in MESSAGES.en).toBe(true);
  });

  it("has a name for every reward and mood", () => {
    for (const id of ["none", "ribbon", "bell", "flower", "milk", "sunset", "night", "garden"]) {
      expect(`item.${id}` in MESSAGES.en).toBe(true);
    }
    for (const m of ["happy", "sleepy", "hungry", "annoyed", "playful", "curious", "lonely", "proud"]) {
      expect(`mood.${m}` in MESSAGES.en).toBe(true);
    }
  });
});

describe("language helpers", () => {
  it("picks Japanese or English from the browser's list, in order", () => {
    expect(pickLang(["ja-JP", "en-US"])).toBe("ja");
    expect(pickLang(["fr-FR", "en-GB"])).toBe("en");
    expect(pickLang(["fr-FR"])).toBe("en");
    expect(pickLang(undefined)).toBe("en");
  });

  it("fills placeholders", () => {
    expect(format("Hi {name}, {n} left", { name: "Mochi", n: 3 })).toBe("Hi Mochi, 3 left");
    expect(format("Hi {name}")).toBe("Hi ");
  });
});
