"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_LANG, format, isLang, pickLang, type Lang } from "./lang";
import { MESSAGES, type MessageKey } from "./messages";

const KEY = "catalk:lang:v1";
const EVENT = "catalk:lang";

function read(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (isLang(saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  return pickLang(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

export function setStoredLang(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** Looks a message up for a language; any key can be passed as a string (returns null when unknown). */
export function lookup(lang: Lang, key: string, vars?: Record<string, string | number>): string | null {
  const template = (MESSAGES[lang] as Record<string, string>)[key];
  return template === undefined ? null : format(template, vars);
}

/** The current language (saved choice, else the browser's), a translator, and a setter. */
export function useLang() {
  const lang = useSyncExternalStore(subscribe, read, () => DEFAULT_LANG);
  const t: Translate = useCallback((key, vars) => lookup(lang, key, vars) ?? key, [lang]);
  return { lang, t, setLang: setStoredLang };
}
