import { describe, expect, it } from "vitest";
import { CatSpeakRequestSchema, SpeakRequestSchema } from "../schema";
import { MOCK_CHARACTER } from "../mock";
import { CATSPEAK_SYSTEM, withLanguage } from "./prompts";

describe("withLanguage", () => {
  it("leaves English prompts untouched", () => {
    expect(withLanguage(CATSPEAK_SYSTEM, "en")).toBe(CATSPEAK_SYSTEM);
    expect(withLanguage(CATSPEAK_SYSTEM)).toBe(CATSPEAK_SYSTEM);
  });

  it("asks for Japanese text but keeps the cat sounds in Latin letters", () => {
    const p = withLanguage(CATSPEAK_SYSTEM, "ja");
    expect(p.startsWith(CATSPEAK_SYSTEM)).toBe(true);
    expect(p).toMatch(/Japanese/);
    expect(p).toMatch(/Latin-letter cat sounds/);
  });
});

describe("request schemas", () => {
  it("default to English and accept Japanese; reject other languages", () => {
    const base = { character: MOCK_CHARACTER, text: "hi" };
    expect(CatSpeakRequestSchema.parse(base).lang).toBe("en");
    expect(CatSpeakRequestSchema.parse({ ...base, lang: "ja" }).lang).toBe("ja");
    expect(CatSpeakRequestSchema.safeParse({ ...base, lang: "fr" }).success).toBe(false);
    const speak = { character: MOCK_CHARACTER, features: { durationSec: 1, voicedSec: 1, burstCount: 1, longestBurstSec: 1, pitchHz: 500, pitchBand: "mid", contour: "flat", loudness: "medium", silent: false } };
    expect(SpeakRequestSchema.parse(speak).lang).toBe("en");
    expect(SpeakRequestSchema.parse({ ...speak, lang: "ja" }).lang).toBe("ja");
  });
});
