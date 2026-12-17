/** Supported UI / AI languages. Pure helpers only (safe to import from server code). */
export const LANGS = ["en", "ja"] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_LABEL: Record<Lang, string> = { en: "English", ja: "日本語" };

export const DEFAULT_LANG: Lang = "en";

export function isLang(v: unknown): v is Lang {
  return v === "en" || v === "ja";
}

/** Picks the first supported language from a browser language list (e.g. ["ja-JP", "en-US"]). */
export function pickLang(browserLanguages: readonly string[] | undefined): Lang {
  for (const l of browserLanguages ?? []) {
    const code = l.toLowerCase();
    if (code.startsWith("ja")) return "ja";
    if (code.startsWith("en")) return "en";
  }
  return DEFAULT_LANG;
}

/** Replaces {name}-style placeholders. Missing values become an empty string. */
export function format(template: string, vars?: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars?.[k] ?? ""));
}
