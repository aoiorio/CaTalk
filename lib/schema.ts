import { z } from "zod";
import { LANGS } from "./i18n/lang";

export const PATTERNS = ["solid", "tabby", "bicolor", "calico", "pointed"] as const;
export const HAIR_STYLES = ["short", "bob", "long", "twintail"] as const;

/** Character design that the AI creates from a photo of the cat. */
export const CharacterSchema = z.object({
  name: z.string().describe("The character's name: one or two short words, inspired by the cat's look or vibe"),
  catSummary: z
    .string()
    .describe("One sentence on what you see in the photo (e.g. A tabby with white socks and yellow-green eyes)"),
  personality: z.string().describe("Short personality (e.g. Clingy, but a little shy)"),
  speechStyle: z.string().describe("Short description of how they talk (e.g. Polite, but gets sleepy at the end of sentences)"),
  quirk: z.string().describe("A small verbal quirk (e.g. swaps 'perhaps' for 'purr-haps'). Keep it under 60 characters"),
  catchphrase: z.string().describe("Catchphrase, 30 characters or fewer"),
  greeting: z.string().describe("The first thing they say to their owner when they meet. 120 characters or fewer"),
  coatColor: z.string().describe("Hex color for the cat's main coat color (e.g. #c98b5a)"),
  secondaryColor: z.string().describe("Hex color for the secondary fur color (markings, socks, belly)"),
  eyeColor: z.string().describe("Hex color for the cat's eye color"),
  outfitColor: z.string().describe("Hex color for the outfit: a soft color that goes well with the coat"),
  pattern: z
    .enum(PATTERNS)
    .describe("Coat pattern: solid, tabby (tabby/mackerel), bicolor (white plus one color), calico, or pointed (darker face and ears)"),
  hairStyle: z.enum(HAIR_STYLES).describe("The character's hairstyle, matched to the cat's fur length and vibe"),
});

export type Character = z.infer<typeof CharacterSchema>;

const HEX = /^#[0-9a-fA-F]{6}$/;

function hex(value: string, fallback: string) {
  return HEX.test(value) ? value : fallback;
}

/** Clamp colors and lengths from model output into a safe range so nothing odd reaches the UI. */
export function sanitizeCharacter(c: Character): Character {
  const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);
  return {
    ...c,
    name: clip(c.name, 24),
    catSummary: clip(c.catSummary, 140),
    personality: clip(c.personality, 100),
    speechStyle: clip(c.speechStyle, 120),
    quirk: clip(c.quirk ?? "", 80),
    catchphrase: clip(c.catchphrase, 50),
    greeting: clip(c.greeting, 200),
    coatColor: hex(c.coatColor, "#c98b5a"),
    secondaryColor: hex(c.secondaryColor, "#f3e6d3"),
    eyeColor: hex(c.eyeColor, "#8fb35a"),
    outfitColor: hex(c.outfitColor, "#f4a28c"),
  };
}

// ---- Conversation (meow -> speech) ----

export const MOODS = [
  "happy",
  "sleepy",
  "hungry",
  "annoyed",
  "playful",
  "curious",
  "lonely",
  "proud",
] as const;

/** The line the AI returns when translating a cat's voice. */
export const SpeechSchema = z.object({
  line: z.string().describe("The character's line: one or two sentences, 120 characters or fewer, in their voice"),
  mood: z.enum(MOODS).describe("The mood that comes across in the line"),
  meaning: z
    .string()
    .describe("What the cat really means, in a few words (e.g. Where's my dinner?). 40 characters or fewer"),
});
export type Speech = z.infer<typeof SpeechSchema>;

/** Voice features sent from the browser (the shape is validated on the server too). */
export const VoiceFeaturesSchema = z.object({
  durationSec: z.number().min(0).max(30),
  voicedSec: z.number().min(0).max(30),
  burstCount: z.number().int().min(0).max(50),
  longestBurstSec: z.number().min(0).max(30),
  pitchHz: z.number().min(50).max(2000).nullable(),
  pitchBand: z.enum(["low", "mid", "high"]).nullable(),
  contour: z.enum(["rising", "falling", "flat", "wavy"]).nullable(),
  loudness: z.enum(["quiet", "medium", "loud"]),
  silent: z.boolean(),
});

export const SpeakRequestSchema = z.object({
  character: CharacterSchema,
  features: VoiceFeaturesSchema,
  bondLevel: z.number().int().min(1).max(99).default(1),
  /** Language for the character's lines. */
  lang: z.enum(LANGS).default("en"),
  /** Recent lines, so the character doesn't repeat itself. At most 3. */
  recent: z.array(z.string().max(200)).max(3).default([]),
});
export type SpeakRequest = z.infer<typeof SpeakRequestSchema>;

// ---- Human -> cat language ----

/** The owner's words, translated into cat language. */
export const CatSpeakSchema = z.object({
  catSpeak: z
    .string()
    .describe(
      "The translation written ONLY as cat sounds: meows, mrrps, purrs, chirps, trills, hisses (e.g. Mrrrow? Prrr-prrt! Mew mew~). No human words. 3 to 12 sounds, 80 characters or fewer",
    ),
  tone: z.string().describe("A short stage direction for how to say it (e.g. soft and rising, with a slow blink). 40 characters or fewer"),
  mood: z.enum(MOODS).describe("The mood of the message"),
});
export type CatSpeak = z.infer<typeof CatSpeakSchema>;

export const CatSpeakRequestSchema = z.object({
  character: CharacterSchema,
  text: z.string().trim().min(1).max(200),
  bondLevel: z.number().int().min(1).max(99).default(1),
  /** Language of the owner's message and of the stage direction in the reply. */
  lang: z.enum(LANGS).default("en"),
});
export type CatSpeakRequest = z.infer<typeof CatSpeakRequestSchema>;

/** Cleans a name typed by the user: no control characters, single spaces, at most 24 characters. */
export const NAME_MAX = 24;
export function cleanName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX)
    .trim();
}
