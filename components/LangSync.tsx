"use client";

import { useEffect } from "react";
import { useLang } from "@/lib/i18n/useLang";

/** Keeps <html lang> in step with the chosen language (for screen readers and font selection). */
export default function LangSync() {
  const { lang } = useLang();
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}
