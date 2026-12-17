import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { CharacterSchema, SpeechSchema, sanitizeCharacter, type SpeakRequest } from "../schema";
import { AiError } from "./errors";
import { CHARACTER_SYSTEM, CHARACTER_USER_TEXT, SPEAK_SYSTEM, buildSpeakUserText, clipSpeech } from "./prompts";
import type { CharacterResult, ImageMediaType, SpeechResult } from "./types";

// モデルはプランで決めた Sonnet 5.5(画像理解・速度重視)
export const ANTHROPIC_MODEL = "claude-sonnet-5-5";

let client: Anthropic | null = null;
function getClient() {
  // ANTHROPIC_API_KEY(または ant auth login のプロファイル)から自動解決
  client ??= new Anthropic();
  return client;
}

/** SDKのエラーをプロバイダー共通のエラーに変換する */
function toAiError(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (
    e instanceof Anthropic.AuthenticationError ||
    // キー未設定は SDK が一般 Error(認証方法を解決できない)で投げる
    (e instanceof Error && /authentication|api[_ ]key/i.test(e.message))
  ) {
    return new AiError("no_api_key", "Anthropic: no usable credentials", { cause: e });
  }
  // 残高不足など、こちらでは直せない設定上の問題
  if (e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message)) {
    return new AiError("ai_unavailable", "Anthropic: credit balance too low", { cause: e });
  }
  if (e instanceof Anthropic.RateLimitError) return new AiError("upstream_busy", "Anthropic: rate limited", { cause: e });
  if (e instanceof Anthropic.APIConnectionError) {
    return new AiError("upstream_unreachable", "Anthropic: connection failed", { cause: e });
  }
  return new AiError("generation_failed", undefined, { cause: e });
}

export async function generateCharacter(imageBase64: string, mediaType: ImageMediaType): Promise<CharacterResult> {
  try {
    const response = await getClient().messages.parse({
      model: ANTHROPIC_MODEL,
      max_tokens: 2000,
      system: CHARACTER_SYSTEM,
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
      system: SPEAK_SYSTEM,
      // 短いセリフなので思考は浅くして応答を速くする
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
