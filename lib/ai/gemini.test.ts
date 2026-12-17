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
  lang: "en",
  recent: ["the previous line"],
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
  gemini = await import("./gemini"); // import only after the environment variables are set
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => {
  captured = [];
});

describe("toGeminiSchema", () => {
  it("drops $schema and keeps enums and descriptions", () => {
    const s = gemini.toGeminiSchema(CharacterSchema) as Json;
    expect(s.$schema).toBeUndefined();
    expect(s.properties.pattern.enum).toContain("tabby");
    expect(s.properties.name.description).toContain("name");
    expect(s.required).toContain("hairStyle");
    const speech = gemini.toGeminiSchema(SpeechSchema) as Json;
    expect(speech.properties.mood.enum).toContain("happy");
  });
});

describe("generateSpeech", () => {
  it("sends a well-formed request and returns the result", async () => {
    respond = ok({ line: "Hey, pet me?", mood: "curious", meaning: "Pet me?" });
    const r = await gemini.generateSpeech(speakReq);
    expect(r).toEqual({ ok: true, speech: { line: "Hey, pet me?", mood: "curious", meaning: "Pet me?" } });

    const { url, body } = captured[0];
    expect(url).toContain("/v1beta/models/");
    expect(url).toContain(":generateContent");
    expect(url).toContain("gemini-flash-lite-latest");
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseJsonSchema.properties.line).toBeDefined();
    expect(body.generationConfig.responseJsonSchema.$schema).toBeUndefined();
    expect(JSON.stringify(body.systemInstruction)).toContain("CaTalk");
    const userText = body.contents[0].parts[0].text as string;
    expect(userText).toContain("<bond_level>3</bond_level>");
    expect(userText).toContain("the previous line");
    expect(userText).toContain('"burstCount":1');
  });

  it("a safety block becomes refusal", async () => {
    respond = (res) => {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ promptFeedback: { blockReason: "SAFETY" } }));
    };
    expect(await gemini.generateSpeech(speakReq)).toEqual({ ok: false, reason: "refusal" });
  });

  it("non-JSON or a schema violation becomes parse_failed", async () => {
    respond = (res) => {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Sorry, this is not JSON" }] }, finishReason: "STOP" }] }));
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
  ])("HTTP %i (%s) -> %s", async (code, message, expected) => {
    respond = status(code as number, message as string);
    await expect(gemini.generateSpeech(speakReq)).rejects.toMatchObject({ code: expected });
    await expect(gemini.generateSpeech(speakReq)).rejects.toBeInstanceOf(AiError);
  });
});

describe("retry on 503", () => {
  it("retries once and succeeds when the first call is overloaded", async () => {
    let calls = 0;
    respond = (res) => {
      calls++;
      if (calls === 1) return status(503, "The model is overloaded")(res);
      return ok({ line: "Hi!", mood: "happy", meaning: "Hello" })(res);
    };
    const r = await gemini.generateSpeech(speakReq);
    expect(calls).toBe(2);
    expect(r.ok).toBe(true);
  });
});

describe("generateCatSpeak", () => {
  it("sends the owner's message and returns cleaned cat sounds", async () => {
    respond = ok({ catSpeak: "Mrrrow? Prrr 123 <b>mew</b>!", tone: "soft and rising", mood: "curious" });
    const r = await gemini.generateCatSpeak({ character: MOCK_CHARACTER, text: "Where are you?", bondLevel: 2, lang: "en" });
    expect(r).toEqual({ ok: true, catSpeak: { catSpeak: "Mrrrow? Prrr mew !", tone: "soft and rising", mood: "curious" } });
    const text = captured[0].body.contents[0].parts[0].text as string;
    expect(text).toContain("<owner_message>");
    expect(text).toContain("Where are you?");
    expect(JSON.stringify(captured[0].body.systemInstruction)).toContain("cat language");
  });

  it("treats a reply with no cat sounds as parse_failed", async () => {
    respond = ok({ catSpeak: "12345", tone: "flat", mood: "happy" });
    expect(await gemini.generateCatSpeak({ character: MOCK_CHARACTER, text: "hi", bondLevel: 1, lang: "en" })).toEqual({
      ok: false,
      reason: "parse_failed",
    });
  });
});

describe("generateCharacter", () => {
  it("sends the image as inlineData and tidies the colors", async () => {
    respond = ok({ ...MOCK_CHARACTER, coatColor: "not-a-color" });
    const r = await gemini.generateCharacter("QUJD", "image/jpeg");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.character.coatColor).toBe("#c98b5a"); // an invalid color falls back to the default
    const part = captured[0].body.contents[0].parts[0];
    expect(part.inlineData).toEqual({ mimeType: "image/jpeg", data: "QUJD" });
  });
});

describe("activeProvider", () => {
  it("explicit setting wins, then the presence of GEMINI_API_KEY", () => {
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
