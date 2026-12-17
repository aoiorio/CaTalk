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

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function sentences(text: string) {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);
}

/**
 * Rule-based cat translator, used when no AI is available.
 * Same input always gives the same output, so it feels like a consistent "language".
 */
export function fallbackCatSpeak(text: string): CatSpeak {
  const parts = sentences(text.trim());
  const moods: Speech["mood"][] = [];
  const out = parts.map((s) => {
    const rule = RULES.find((r) => r.test.test(s));
    if (rule) {
      moods.push(rule.mood);
      return rule.sounds[hash(s) % rule.sounds.length];
    }
    const words = s.split(/\s+/).length;
    const question = s.endsWith("?");
    const excited = s.endsWith("!");
    moods.push(question ? "curious" : excited ? "playful" : "happy");
    const base = words <= 3 ? "Mew" : words <= 8 ? "Mrrp mew" : "Mrrow mew mew mrrp";
    return question ? `${base}?` : excited ? `${base}!` : `${base}.`;
  });

  const last = text.trim();
  const tone = last.endsWith("?")
    ? "soft and rising, with a tilted head"
    : last.endsWith("!")
      ? "bright and bouncy, tail up"
      : "calm and low, with a slow blink";
  return {
    catSpeak: sanitizeCatSpeak(out.join(" ")) || "Mew.",
    tone,
    mood: moods[0] ?? "happy",
  };
}
