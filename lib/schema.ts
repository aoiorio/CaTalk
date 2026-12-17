import { z } from "zod";

export const PATTERNS = ["solid", "tabby", "bicolor", "calico", "pointed"] as const;
export const HAIR_STYLES = ["short", "bob", "long", "twintail"] as const;

/** Claude が写真から設計するキャラクター設定 */
export const CharacterSchema = z.object({
  name: z.string().describe("キャラクターの名前(日本語、2〜6文字程度。猫の見た目や雰囲気にちなんだ名前)"),
  catSummary: z
    .string()
    .describe("写真の猫の見た目の読み取り結果を一文で(例: 白い足先がかわいいキジトラ、目は黄緑)"),
  personality: z.string().describe("性格を短く(例: 甘えん坊だけど少し照れ屋)"),
  speechStyle: z.string().describe("口調の特徴を短く(例: 丁寧だけど語尾がたまにゆるむ)"),
  firstPerson: z.string().describe("一人称(例: ぼく、わたし、われ)"),
  catchphrase: z.string().describe("口ぐせ。15文字以内"),
  greeting: z.string().describe("初対面で飼い主に言う最初のセリフ。60文字以内"),
  coatColor: z.string().describe("猫の主な毛色を表す16進カラー(例: #c98b5a)"),
  secondaryColor: z.string().describe("毛の副色(模様・足先・お腹など)を表す16進カラー"),
  eyeColor: z.string().describe("猫の目の色を表す16進カラー"),
  outfitColor: z.string().describe("服の色。毛色と相性のよいやさしい16進カラー"),
  pattern: z.enum(PATTERNS).describe("毛柄。単色=solid, キジ・サバ=tabby, 白との二色=bicolor, 三毛=calico, 顔や耳が濃い=pointed"),
  hairStyle: z.enum(HAIR_STYLES).describe("キャラの髪型。猫の毛の長さや雰囲気に合わせる"),
});

export type Character = z.infer<typeof CharacterSchema>;

const HEX = /^#[0-9a-fA-F]{6}$/;

function hex(value: string, fallback: string) {
  return HEX.test(value) ? value : fallback;
}

/** モデル出力の色・長さを安全な範囲に整える(スキーマ外の値をUIに流さない) */
export function sanitizeCharacter(c: Character): Character {
  const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);
  return {
    ...c,
    name: clip(c.name, 12),
    catSummary: clip(c.catSummary, 80),
    personality: clip(c.personality, 60),
    speechStyle: clip(c.speechStyle, 60),
    firstPerson: clip(c.firstPerson, 8),
    catchphrase: clip(c.catchphrase, 24),
    greeting: clip(c.greeting, 100),
    coatColor: hex(c.coatColor, "#c98b5a"),
    secondaryColor: hex(c.secondaryColor, "#f3e6d3"),
    eyeColor: hex(c.eyeColor, "#8fb35a"),
    outfitColor: hex(c.outfitColor, "#f4a28c"),
  };
}

// ---- 会話(鳴き声 → セリフ) ----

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

/** Claude が返すセリフ */
export const SpeechSchema = z.object({
  line: z.string().describe("キャラのセリフ。1〜2文、80文字以内。口調・一人称を守る"),
  mood: z.enum(MOODS).describe("セリフから読み取れる気分"),
  meaning: z
    .string()
    .describe("猫が本当に言いたかったことを一言で(例: ごはんまだ?)。30文字以内"),
});
export type Speech = z.infer<typeof SpeechSchema>;

/** ブラウザから送られる鳴き声の特徴量(サーバー側でも形を検証する) */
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
  /** 直近のセリフ(同じことを繰り返さないため)。最大3件 */
  recent: z.array(z.string().max(200)).max(3).default([]),
});
export type SpeakRequest = z.infer<typeof SpeakRequestSchema>;
