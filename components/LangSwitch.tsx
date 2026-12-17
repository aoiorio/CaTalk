"use client";

import { Languages } from "lucide-react";
import { LANGS, LANG_LABEL } from "@/lib/i18n/lang";
import { useLang } from "@/lib/i18n/useLang";

/** English / 日本語 toggle. */
export default function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, t, setLang } = useLang();
  return (
    <div role="group" aria-label={t("lang.label")} className={`inline-flex items-center gap-1 rounded-full bg-white/80 p-0.5 pl-2.5 text-xs font-bold shadow-sm ${className}`}>
      <Languages aria-hidden className="size-3.5 text-cocoa-soft" />
      {LANGS.map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          lang={l}
          className={`rounded-full px-3 py-1 transition ${lang === l ? "bg-salmon-deep text-white shadow-sm" : "text-cocoa-soft"}`}
        >
          {LANG_LABEL[l]}
        </button>
      ))}
    </div>
  );
}
