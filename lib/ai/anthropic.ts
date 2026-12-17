import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import {
  CatSpeakSchema,
  CharacterSchema,
  SpeechSchema,
  sanitizeCharacter,
  type CatSpeakRequest,
  type SpeakRequest,
} from "../schema";
import { AiError } from "./errors";
import {
  CATSPEAK_SYSTEM,
  CHARACTER_SYSTEM,
  CHARACTER_USER_TEXT,
  SPEAK_SYSTEM,
  buildCatSpeakUserText,
  buildSpeakUserText,
  cleanCatSpeak,
  clipSpeech,
  withLanguage,
} from "./prompts";
import type { Lang } from "../i18n/lang";
import type { CatSpeakResult, CharacterResult, ImageMediaType, SpeechResult } from "./types";

// Sonnet 5.5, chosen in the plan for image understanding and speed
export const ANTHROPIC_MODEL = "claude-sonnet-5-5";

let client: Anthropic | null = null;
function getClient() {
  // Credentials resolve automatically from ANTHROPIC_API_KEY (or an `ant auth login` profile)
  client ??= new Anthropic();
  return client;
}

/** Converts SDK errors into the provider-agnostic AiError. */
function toAiError(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (
    e instanceof Anthropic.AuthenticationError ||
    // With no key at all, the SDK throws a plain Error (it cannot resolve an auth method)
    (e instanceof Error && /authentication|api[_ ]key/i.test(e.message))
  ) {
    return new AiError("no_api_key", "Anthropic: no usable credentials", { cause: e });
  }
  // Out of credit and similar: a setup problem we cannot fix from here
  if (e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message)) {
    return new AiError("ai_unavailable", "Anthropic: credit balance too low", { cause: e });
  }
  if (e instanceof Anthropic.RateLimitError) return new AiError("upstream_busy", "Anthropic: rate limited", { cause: e });
  if (e instanceof Anthropic.APIConnectionError) {
    return new AiError("upstream_unreachable", "Anthropic: connection failed", { cause: e });
  }
  return new AiError("generation_failed", undefined, { cause: e });
}

export async function generateCharacter(imageBase64: string, mediaType: ImageMediaType, lang: Lang = "en"): Promise<CharacterResult> {
  try {
    const response = await getClient().messages.parse({
      model: ANTHROPIC_MODEL,
      max_tokens: 2000,
      system: withLanguage(CHARACTER_SYSTEM, lang),
      output_config: { format: zodOutputFormat(CharacterSchema) },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
            { type: "text", text: CHARACTER_USER_TEXT },
          ],
        },
      ],
    });
    if (response.stop_reason === "refusal") return { ok: false, reason: "refusal" };
    if (!response.parsed_output) return { ok: false, reason: "parse_failed" };
    return { ok: true, character: sanitizeCharacter(response.parsed_output) };
  } catch (e) {
    throw toAiError(e);
  }
}

export async function generateSpeech(req: SpeakRequest): Promise<SpeechResult> {
  try {
    const { text } = buildSpeakUserText(req);
    const response = await getClient().messages.parse({
      model: ANTHROPIC_MODEL,
      max_tokens: 1000,
      system: withLanguage(SPEAK_SYSTEM, req.lang),
      // The line is short, so keep thinking shallow to respond faster
      output_config: { effort: "low", format: zodOutputFormat(SpeechSchema) },
      messages: [{ role: "user", content: text }],
    });
    if (response.stop_reason === "refusal") return { ok: false, reason: "refusal" };
    if (!response.parsed_output) return { ok: false, reason: "parse_failed" };
    return { ok: true, speech: clipSpeech(response.parsed_output) };
  } catch (e) {
    throw toAiError(e);
  }
}

export async function generateCatSpeak(req: CatSpeakRequest): Promise<CatSpeakResult> {
  try {
    const response = await getClient().messages.parse({
      model: ANTHROPIC_MODEL,
      max_tokens: 800,
      system: withLanguage(CATSPEAK_SYSTEM, req.lang),
      output_config: { effort: "low", format: zodOutputFormat(CatSpeakSchema) },
      messages: [{ role: "user", content: buildCatSpeakUserText(req) }],
    });
    if (response.stop_reason === "refusal") return { ok: false, reason: "refusal" };
    const cleaned = response.parsed_output && cleanCatSpeak(response.parsed_output);
    return cleaned ? { ok: true, catSpeak: cleaned } : { ok: false, reason: "parse_failed" };
  } catch (e) {
    throw toAiError(e);
  }
}
