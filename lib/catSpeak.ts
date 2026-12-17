import type { Lang } from "./i18n/lang";
import type { CatSpeak, Speech } from "./schema";

const MAX_LEN = 120;

/**
 * Keep only cat-like characters (letters, spaces and a little punctuation).
 * The model is told to write sounds only, but we never trust that blindly: this strips
 * digits, markup and anything else that doesn't belong in a meow.
 */
export function sanitizeCatSpeak(raw: string): string {
  const cleaned = raw
    .replace(/<[^>]*>/g, " ") // drop markup like <b>...</b> entirely, not just its symbols
    .replace(/[^A-Za-z~!?.,'*\-\s…♪]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, MAX_LEN).trim();
}

type Rule = { test: RegExp; sounds: string[]; mood: Speech["mood"] };

// Order matters: the first rule that matches a sentence wins.
const RULES: Rule[] = [
  { test: /\b(no|stop|bad|down|off|don'?t|not allowed|naughty)\b/i, sounds: ["Hsss... mrp.", "Mrrp! Hsst.", "Mrow. Mrow."], mood: "annoyed" },
  { test: /\b(food|eat|dinner|breakfast|lunch|treat|treats|hungry|fish|tuna|snack|feed)\b/i, sounds: ["Mrrow-mrrow!", "Mew mew mrrow!", "Mrrp! Mrrow-mrrow!"], mood: "hungry" },
  { test: /\b(play|toy|ball|chase|run|laser|string|zoomies)\b/i, sounds: ["Brrrp! Mew!", "Mrrrp-mew-mew!", "Brrt! Mrow!"], mood: "playful" },
  { test: /\b(sleep|nap|bed|night|tired|rest|cozy|blanket)\b/i, sounds: ["Prrr... mrrp.", "Mew... prrrr.", "Mrrp... prrrt."], mood: "sleepy" },
  { test: /\b(love|cute|good|best|sweet|pet|cuddle|hug|kiss|adorable|beautiful|pretty)\b/i, sounds: ["Prrrrr~", "Prrr-prrr mew~", "Mrrrp~ prrrr."], mood: "happy" },
  { test: /\b(hello|hi|hey|morning|welcome|back|home)\b/i, sounds: ["Mrrp!", "Mrrow!", "Prrt! Mew!"], mood: "happy" },
  { test: /\b(come|here|where|kitty|puss|psps)\b/i, sounds: ["Mrrow?", "Mrrp? Mew?", "Mrow-ow?"], mood: "curious" },
  { test: /\b(sorry|miss|alone|lonely|away)\b/i, sounds: ["Mew... mew...", "Mrrrow... mew.", "Mew. Mrrp..."], mood: "lonely" },
];

// Japanese has no word boundaries, so these match substrings.
const RULES_JA: Rule[] = [
  { test: /(だめ|ダメ|駄目|やめ|こら|いたずら|ちがう|いや)/, sounds: ["Hsss... mrp.", "Mrrp! Hsst.", "Mrow. Mrow."], mood: "annoyed" },
  { test: /(ごはん|ご飯|食べ|おやつ|ちゅーる|チュール|おなか|お腹|魚|エサ|えさ|ご馳走)/, sounds: ["Mrrow-mrrow!", "Mew mew mrrow!", "Mrrp! Mrrow-mrrow!"], mood: "hungry" },
  { test: /(あそ|遊|おもちゃ|ボール|ねこじゃらし|走|追い)/, sounds: ["Brrrp! Mew!", "Mrrrp-mew-mew!", "Brrt! Mrow!"], mood: "playful" },
  { test: /(ねむ|眠|寝|おやすみ|ねんね|ふとん|布団|昼寝)/, sounds: ["Prrr... mrrp.", "Mew... prrrr.", "Mrrp... prrrt."], mood: "sleepy" },
  { test: /(すき|好き|大好き|かわいい|可愛い|いい子|えらい|なで|だっこ|抱|ぎゅ|愛)/, sounds: ["Prrrrr~", "Prrr-prrr mew~", "Mrrrp~ prrrr."], mood: "happy" },
  { test: /(おはよう|こんにちは|こんばんは|ただいま|おかえり|やあ|ようこそ)/, sounds: ["Mrrp!", "Mrrow!", "Prrt! Mew!"], mood: "happy" },
  { test: /(おいで|こっち|どこ|ねこちゃん|にゃんこ)/, sounds: ["Mrrow?", "Mrrp? Mew?", "Mrow-ow?"], mood: "curious" },
  { test: /(ごめん|さみしい|寂しい|ひとり|留守|いない)/, sounds: ["Mew... mew...", "Mrrrow... mew.", "Mew. Mrrp..."], mood: "lonely" },
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function sentences(text: string) {
  return text
    .split(/(?<=[.!?。！？])\s+|(?<=[。！？])|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);
}

/**
 * Rule-based cat translator, used when no AI is available.
 * Same input always gives the same output, so it feels like a consistent "language".
 */
export function fallbackCatSpeak(text: string, lang: Lang = "en"): CatSpeak {
  const ja = lang === "ja";
  const parts = sentences(text.trim());
  const moods: Speech["mood"][] = [];
  const out = parts.map((s) => {
    const rule = (ja ? [...RULES_JA, ...RULES] : RULES).find((r) => r.test.test(s));
    if (rule) {
      moods.push(rule.mood);
      return rule.sounds[hash(s) % rule.sounds.length];
    }
    // Japanese has no spaces: judge the length by characters instead
    const words = ja && !/\s/.test(s) ? Math.ceil(s.length / 4) : s.split(/\s+/).length;
    const question = /[?？]$/.test(s) || (ja && /か[。]?$/.test(s));
    const excited = /[!！]$/.test(s);
    moods.push(question ? "curious" : excited ? "playful" : "happy");
    const base = words <= 3 ? "Mew" : words <= 8 ? "Mrrp mew" : "Mrrow mew mew mrrp";
    return question ? `${base}?` : excited ? `${base}!` : `${base}.`;
  });

  const last = text.trim();
  const asks = /[?？]$/.test(last);
  const shouts = /[!！]$/.test(last);
  const tone = ja
    ? asks
      ? "やさしく語尾を上げて、首をかしげながら"
      : shouts
        ? "明るく弾むように、しっぽをぴんと立てて"
        : "おだやかに低く、ゆっくりまばたきしながら"
    : asks
      ? "soft and rising, with a tilted head"
      : shouts
        ? "bright and bouncy, tail up"
        : "calm and low, with a slow blink";
  return {
    catSpeak: sanitizeCatSpeak(out.join(" ")) || "Mew.",
    tone,
    mood: moods[0] ?? "happy",
  };
}
