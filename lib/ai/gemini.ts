import { ApiError, GoogleGenAI, type Part } from "@google/genai";
import { z } from "zod";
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

// Alias that always points at the latest Flash-Lite: fast (1-2 s) and available on the free tier.
// `gemini-flash-latest` also works but is several times slower because it thinks first.
// Set GEMINI_MODEL to pin a specific model.
const DEFAULT_MODEL = "gemini-flash-lite-latest";
const model = () => process.env.GEMINI_MODEL || DEFAULT_MODEL;

const REQUEST_TIMEOUT_MS = 20_000;
const RETRY_DELAY_MS = 500;

let client: GoogleGenAI | null = null;
function getClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new AiError("no_api_key", "Gemini: GEMINI_API_KEY is not set");
  const baseUrl = process.env.GEMINI_BASE_URL; // for proxies and tests
  // Structured output (responseJsonSchema) and the -latest aliases are served on v1beta, so pin it.
  const apiVersion = process.env.GEMINI_API_VERSION || "v1beta";
  client ??= new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion, timeout: REQUEST_TIMEOUT_MS, ...(baseUrl ? { baseUrl } : {}) },
  });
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
    if (e.status === 429 || e.status === 503 || e.status === 504) {
      return new AiError("upstream_busy", `${msg} (quota, overloaded or timed out)`, { cause: e });
    }
    if (e.status >= 500) return new AiError("upstream_unreachable", msg, { cause: e });
    return new AiError("generation_failed", msg, { cause: e });
  }
  // The fetch itself failed (offline, aborted by the timeout, ...)
  if (e instanceof TypeError || (e instanceof Error && e.name === "AbortError")) {
    return new AiError("upstream_unreachable", "Gemini: connection failed", { cause: e });
  }
  return new AiError("generation_failed", undefined, { cause: e });
}

const BLOCKED_FINISH = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "IMAGE_SAFETY", "RECITATION"]);

/** Turns a zod schema into a JSON Schema Gemini accepts (drops the unneeded $schema key). */
export function toGeminiSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  void $schema;
  return rest;
}

type JsonResult<T> = { ok: true; value: T } | { ok: false; reason: "refusal" | "parse_failed" };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function generateJson<T>(
  schema: z.ZodType<T>,
  args: { system: string; parts: Part[]; maxOutputTokens: number },
): Promise<JsonResult<T>> {
  const call = () =>
    getClient().models.generateContent({
      model: model(),
      contents: [{ role: "user", parts: args.parts }],
      config: {
        systemInstruction: args.system,
        responseMimeType: "application/json",
        responseJsonSchema: toGeminiSchema(schema),
        // Thinking tokens count toward the output limit, so leave room to keep the JSON from being cut off.
        maxOutputTokens: args.maxOutputTokens,
      },
    });

  let res;
  try {
    try {
      res = await call();
    } catch (e) {
      // 503 "high demand" is usually gone within a moment: retry once.
      if (e instanceof ApiError && e.status === 503) {
        await sleep(RETRY_DELAY_MS);
        res = await call();
      } else {
        throw e;
      }
    }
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

export async function generateCharacter(imageBase64: string, mediaType: ImageMediaType, lang: Lang = "en"): Promise<CharacterResult> {
  const r = await generateJson(CharacterSchema, {
    system: withLanguage(CHARACTER_SYSTEM, lang),
    parts: [{ inlineData: { mimeType: mediaType, data: imageBase64 } }, { text: CHARACTER_USER_TEXT }],
    maxOutputTokens: 4096,
  });
  return r.ok ? { ok: true, character: sanitizeCharacter(r.value) } : r;
}

export async function generateSpeech(req: SpeakRequest): Promise<SpeechResult> {
  const { text } = buildSpeakUserText(req);
  const r = await generateJson(SpeechSchema, { system: withLanguage(SPEAK_SYSTEM, req.lang), parts: [{ text }], maxOutputTokens: 2048 });
  return r.ok ? { ok: true, speech: clipSpeech(r.value) } : r;
}

export async function generateCatSpeak(req: CatSpeakRequest): Promise<CatSpeakResult> {
  const r = await generateJson(CatSpeakSchema, {
    system: withLanguage(CATSPEAK_SYSTEM, req.lang),
    parts: [{ text: buildCatSpeakUserText(req) }],
    maxOutputTokens: 2048,
  });
  if (!r.ok) return r;
  const cleaned = cleanCatSpeak(r.value);
  return cleaned ? { ok: true, catSpeak: cleaned } : { ok: false, reason: "parse_failed" };
}
