import type { SpeakRequest } from "../schema";
import * as anthropic from "./anthropic";
import * as gemini from "./gemini";
import type { CharacterResult, ImageMediaType, SpeechResult } from "./types";

export type AiProvider = "anthropic" | "gemini";

/**
 * 使うAIを決める。
 * - AI_PROVIDER=anthropic|gemini で明示
 * - 未指定なら、GEMINI_API_KEY があれば Gemini、なければ Anthropic
 */
export function activeProvider(): AiProvider {
  const explicit = process.env.AI_PROVIDER?.toLowerCase();
  if (explicit === "anthropic" || explicit === "gemini") return explicit;
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY ? "gemini" : "anthropic";
}

export function generateCharacter(image: string, mediaType: ImageMediaType): Promise<CharacterResult> {
  return (activeProvider() === "gemini" ? gemini : anthropic).generateCharacter(image, mediaType);
}

export function generateSpeech(req: SpeakRequest): Promise<SpeechResult> {
  return (activeProvider() === "gemini" ? gemini : anthropic).generateSpeech(req);
}
