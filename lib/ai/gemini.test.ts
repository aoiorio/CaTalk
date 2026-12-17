import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MOCK_CHARACTER } from "../mock";
import { CharacterSchema, SpeechSchema, type SpeakRequest } from "../schema";
import { AiError } from "./errors";
import { activeProvider } from "./index";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Captured = { url: string; body: Json };
let server: Server;
let captured: Captured[] = [];
let respond: (res: import("node:http").ServerResponse) => void;

const speakReq: SpeakRequest = {
  character: MOCK_CHARACTER,
  features: {
    durationSec: 2, voicedSec: 1, burstCount: 1, longestBurstSec: 1,
    pitchHz: 500, pitchBand: "mid", contour: "rising", loudness: "medium", silent: false,
  },
  bondLevel: 3,
  recent: ["前のセリフ"],
};

const ok = (obj: unknown) => (res: import("node:http").ServerResponse) => {
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(obj) }] }, finishReason: "STOP" }] }));
};
const status = (code: number, message: string) => (res: import("node:http").ServerResponse) => {
  res.statusCode = code;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ error: { code, message, status: "ERR" } }));
};

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}

let gemini: typeof import("./gemini");

beforeAll(async () => {
  server = createServer(async (req, res) => {
    captured.push({ url: req.url ?? "", body: await readBody(req) });
    respond(res);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  gemini = await import("./gemini"); // 環境変数を設定してから読み込む
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => {
  captured = [];
});

describe("toGeminiSchema", () => {
  it("$schema を外し、enum・description を保つ", () => {
    const s = gemini.toGeminiSchema(CharacterSchema) as Json;
    expect(s.$schema).toBeUndefined();
    expect(s.properties.pattern.enum).toContain("tabby");
    expect(s.properties.name.description).toContain("名前");
    expect(s.required).toContain("hairStyle");
    const speech = gemini.toGeminiSchema(SpeechSchema) as Json;
    expect(speech.properties.mood.enum).toContain("happy");
  });
});

describe("generateSpeech", () => {
  it("リクエストを正しい形で送り、結果を返す", async () => {
    respond = ok({ line: "ねえ、なでて?", mood: "curious", meaning: "なでて?" });
    const r = await gemini.generateSpeech(speakReq);
    expect(r).toEqual({ ok: true, speech: { line: "ねえ、なでて?", mood: "curious", meaning: "なでて?" } });

    const { url, body } = captured[0];
    expect(url).toContain("/v1beta/models/");
    expect(url).toContain(":generateContent");
    expect(url).toContain("gemini-flash-latest");
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseJsonSchema.properties.line).toBeDefined();
    expect(body.generationConfig.responseJsonSchema.$schema).toBeUndefined();
    expect(JSON.stringify(body.systemInstruction)).toContain("CaTalk");
    const userText = body.contents[0].parts[0].text as string;
    expect(userText).toContain("<bond_level>3</bond_level>");
    expect(userText).toContain("前のセリフ");
    expect(userText).toContain('"burstCount":1');
  });

  it("安全性ブロックは refusal", async () => {
    respond = (res) => {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ promptFeedback: { blockReason: "SAFETY" } }));
    };
    expect(await gemini.generateSpeech(speakReq)).toEqual({ ok: false, reason: "refusal" });
  });

  it("JSONでない・スキーマ違反は parse_failed", async () => {
    respond = (res) => {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: "ごめん、JSONじゃない" }] }, finishReason: "STOP" }] }));
    };
    expect(await gemini.generateSpeech(speakReq)).toEqual({ ok: false, reason: "parse_failed" });
    respond = ok({ line: "x", mood: "not-a-mood", meaning: "y" });
    expect(await gemini.generateSpeech(speakReq)).toEqual({ ok: false, reason: "parse_failed" });
  });

  it.each([
    [429, "quota exceeded", "upstream_busy"],
    [503, "overloaded", "upstream_busy"],
    [401, "unauthorized", "no_api_key"],
    [400, "API key not valid. Please pass a valid API key.", "no_api_key"],
    [403, "User location is not supported", "ai_unavailable"],
    [500, "internal", "upstream_unreachable"],
  ])("HTTP %i は %s → %s", async (code, message, expected) => {
    respond = status(code as number, message as string);
    await expect(gemini.generateSpeech(speakReq)).rejects.toMatchObject({ code: expected });
    await expect(gemini.generateSpeech(speakReq)).rejects.toBeInstanceOf(AiError);
  });
});

describe("generateCharacter", () => {
  it("画像を inlineData で送り、色を整えて返す", async () => {
    respond = ok({ ...MOCK_CHARACTER, coatColor: "not-a-color" });
    const r = await gemini.generateCharacter("QUJD", "image/jpeg");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.character.coatColor).toBe("#c98b5a"); // 不正な色は既定に戻る
    const part = captured[0].body.contents[0].parts[0];
    expect(part.inlineData).toEqual({ mimeType: "image/jpeg", data: "QUJD" });
  });
});

describe("activeProvider", () => {
  it("明示指定 > GEMINI_API_KEY の有無 の順で決める", () => {
    const keep = { ...process.env };
    delete process.env.AI_PROVIDER;
    process.env.GEMINI_API_KEY = "k";
    expect(activeProvider()).toBe("gemini");
    process.env.AI_PROVIDER = "anthropic";
    expect(activeProvider()).toBe("anthropic");
    delete process.env.AI_PROVIDER;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    expect(activeProvider()).toBe("anthropic");
    Object.assign(process.env, keep);
  });
});
