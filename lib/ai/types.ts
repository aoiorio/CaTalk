import type { CatSpeak, Character, Speech } from "../schema";

export type ImageMediaType = "image/jpeg" | "image/png" | "image/webp";

export type CharacterResult =
  | { ok: true; character: Character }
  | { ok: false; reason: "refusal" | "parse_failed" };

export type SpeechResult =
  | { ok: true; speech: Speech }
  | { ok: false; reason: "refusal" | "parse_failed" };

export type CatSpeakResult =
  | { ok: true; catSpeak: CatSpeak }
  | { ok: false; reason: "refusal" | "parse_failed" };
