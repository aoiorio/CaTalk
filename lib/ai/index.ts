import type { CatSpeakRequest, SpeakRequest } from "../schema";
import type { Lang } from "../i18n/lang";
import * as anthropic from "./anthropic";
import * as gemini from "./gemini";
import type { CatSpeakResult, CharacterResult, ImageMediaType, SpeechResult } from "./types";

export type AiProvider = "anthropic" | "gemini";

/**
 * Decides which AI to use.
 * - Set AI_PROVIDER=anthropic|gemini to choose explicitly.
 * - Otherwise: Gemini if a Gemini key is present, else Anthropic.
 */
export function activeProvider(): AiProvider {
  const explicit = process.env.AI_PROVIDER?.toLowerCase();
  if (explicit === "anthropic" || explicit === "gemini") return explicit;
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY ? "gemini" : "anthropic";
}

const provider = () => (activeProvider() === "gemini" ? gemini : anthropic);

export function generateCharacter(image: string, mediaType: ImageMediaType, lang: Lang = "en"): Promise<CharacterResult> {
  return provider().generateCharacter(image, mediaType, lang);
}

export function generateSpeech(req: SpeakRequest): Promise<SpeechResult> {
  return provider().generateSpeech(req);
}

export function generateCatSpeak(req: CatSpeakRequest): Promise<CatSpeakResult> {
  return provider().generateCatSpeak(req);
}
