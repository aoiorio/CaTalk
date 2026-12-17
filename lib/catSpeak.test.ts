import { describe, expect, it } from "vitest";
import { fallbackCatSpeak, sanitizeCatSpeak } from "./catSpeak";

describe("sanitizeCatSpeak", () => {
  it("keeps cat sounds and light punctuation", () => {
    expect(sanitizeCatSpeak("Mrrrow? Prrr-prrt! Mew mew~")).toBe("Mrrrow? Prrr-prrt! Mew mew~");
  });

  it("strips markup tags, digits and symbols", () => {
    expect(sanitizeCatSpeak("Mew <b>mrrp</b> 42 #!")).toBe("Mew mrrp !");
    // Letters inside tags survive, but no symbol that could form markup or code does
    expect(sanitizeCatSpeak("<script>alert(1)</script>Mew")).not.toMatch(/[<>()\/]/);
  });

  it("collapses whitespace and caps the length", () => {
    expect(sanitizeCatSpeak("  Mew   \n  mew  ")).toBe("Mew mew");
    expect(sanitizeCatSpeak("Mew ".repeat(100)).length).toBeLessThanOrEqual(120);
  });

  it("returns an empty string when nothing cat-like is left", () => {
    expect(sanitizeCatSpeak("12345 ###")).toBe("");
  });
});

describe("fallbackCatSpeak", () => {
  it("is deterministic", () => {
    expect(fallbackCatSpeak("Dinner is ready!")).toEqual(fallbackCatSpeak("Dinner is ready!"));
  });

  it("maps keywords to a matching sound and mood", () => {
    expect(fallbackCatSpeak("Dinner is ready!").mood).toBe("hungry");
    expect(fallbackCatSpeak("I love you").mood).toBe("happy");
    expect(fallbackCatSpeak("Do you want to play?").mood).toBe("playful");
    expect(fallbackCatSpeak("Time for a nap").mood).toBe("sleepy");
    expect(fallbackCatSpeak("No, stop that!").mood).toBe("annoyed");
  });

  it("uses a question sound for plain questions and picks a tone from the ending", () => {
    const q = fallbackCatSpeak("What is the weather like today?");
    expect(q.catSpeak.endsWith("?")).toBe(true);
    expect(q.mood).toBe("curious");
    expect(q.tone).toContain("rising");
    expect(fallbackCatSpeak("Wow!").tone).toContain("bouncy");
  });

  it("translates each sentence separately", () => {
    const r = fallbackCatSpeak("Hello. Dinner is ready! Do you want to play?");
    expect(r.catSpeak.split(/(?<=[.!?~])\s+/).length).toBeGreaterThanOrEqual(3);
  });

  it("only ever outputs cat-like characters", () => {
    for (const t of ["x", "你好 12345", "Please be quiet at night!!!", "a".repeat(500)]) {
      const r = fallbackCatSpeak(t);
      expect(r.catSpeak).toBe(sanitizeCatSpeak(r.catSpeak));
      expect(r.catSpeak.length).toBeGreaterThan(0);
    }
  });
});
