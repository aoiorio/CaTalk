import { ApiError, GoogleGenAI, type Part } from "@google/genai";
import { z } from "zod";
import { CharacterSchema, SpeechSchema, sanitizeCharacter, type SpeakRequest } from "../schema";
import { AiError } from "./errors";
import { CHARACTER_SYSTEM, CHARACTER_USER_TEXT, SPEAK_SYSTEM, buildSpeakUserText, clipSpeech } from "./prompts";
import type { CharacterResult, ImageMediaType, SpeechResult } from "./types";

// 最新の Flash を指す別名。固定したい場合は GEMINI_MODEL で上書きする
const DEFAULT_MODEL = "gemini-flash-latest";
const model = () => process.env.GEMINI_MODEL || DEFAULT_MODEL;

let client: GoogleGenAI | null = null;
function getClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new AiError("no_api_key", "Gemini: GEMINI_API_KEY is not set");
  const baseUrl = process.env.GEMINI_BASE_URL; // プロキシやテスト用
  // 構造化出力(responseJsonSchema)や -latest 別名は v1beta で提供されるため明示する
  const apiVersion = process.env.GEMINI_API_VERSION || "v1beta";
  client ??= new GoogleGenAI({ apiKey, httpOptions: { apiVersion, ...(baseUrl ? { baseUrl } : {}) } });
  return client;
}

function toAiError(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (e instanceof ApiError) {
    const msg = `Gemini: HTTP ${e.status}`;
    if (e.status === 401 || (e.status === 400 && /api key/i.test(e.message))) {
      return new AiError("no_api_key", `${msg} (invalid API key)`, { cause: e });
    }
    if (e.status === 403) return new AiError("ai_unavailable", `${msg} (permission / region)`, { cause: e });
    if (e.status === 429 || e.status === 503) return new AiError("upstream_busy", `${msg} (quota or overloaded)`, { cause: e });
    if (e.status >= 500) return new AiError("upstream_unreachable", msg, { cause: e });
    return new AiError("generation_failed", msg, { cause: e });
  }
  // fetch 自体の失敗(オフラインなど)
  if (e instanceof TypeError) return new AiError("upstream_unreachable", "Gemini: connection failed", { cause: e });
  return new AiError("generation_failed", undefined, { cause: e });
}

const BLOCKED_FINISH = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "IMAGE_SAFETY", "RECITATION"]);

/** zod スキーマを Gemini に渡せる JSON Schema にする($schema は不要なので外す) */
export function toGeminiSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  void $schema;
  return rest;
}

type JsonResult<T> = { ok: true; value: T } | { ok: false; reason: "refusal" | "parse_failed" };

async function generateJson<T>(
  schema: z.ZodType<T>,
  args: { system: string; parts: Part[]; maxOutputTokens: number },
): Promise<JsonResult<T>> {
  let res;
  try {
    res = await getClient().models.generateContent({
      model: model(),
      contents: [{ role: "user", parts: args.parts }],
      config: {
        systemInstruction: args.system,
        responseMimeType: "application/json",
        responseJsonSchema: toGeminiSchema(schema),
        // 思考トークンも出力上限に含まれるため、JSONが途切れないよう余裕を持たせる
        maxOutputTokens: args.maxOutputTokens,
      },
    });
  } catch (e) {
    throw toAiError(e);
  }

  if (res.promptFeedback?.blockReason) return { ok: false, reason: "refusal" };
  const finish = res.candidates?.[0]?.finishReason;
  if (finish && BLOCKED_FINISH.has(String(finish))) return { ok: false, reason: "refusal" };

  const text = res.text;
  if (!text) return { ok: false, reason: "parse_failed" };
  try {
    const parsed = schema.safeParse(JSON.parse(text));
    return parsed.success ? { ok: true, value: parsed.data } : { ok: false, reason: "parse_failed" };
  } catch {
    return { ok: false, reason: "parse_failed" };
  }
}

export async function generateCharacter(imageBase64: string, mediaType: ImageMediaType): Promise<CharacterResult> {
  const r = await generateJson(CharacterSchema, {
    system: CHARACTER_SYSTEM,
    parts: [{ inlineData: { mimeType: mediaType, data: imageBase64 } }, { text: CHARACTER_USER_TEXT }],
    maxOutputTokens: 4096,
  });
  return r.ok ? { ok: true, character: sanitizeCharacter(r.value) } : r;
}

export async function generateSpeech(req: SpeakRequest): Promise<SpeechResult> {
  const { text } = buildSpeakUserText(req);
  const r = await generateJson(SpeechSchema, {
    system: SPEAK_SYSTEM,
    parts: [{ text }],
    maxOutputTokens: 2048,
  });
  return r.ok ? { ok: true, speech: clipSpeech(r.value) } : r;
}
