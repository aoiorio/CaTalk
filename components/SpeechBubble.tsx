"use client";

import { motion } from "framer-motion";
import { Check, Heart, Loader2 } from "lucide-react";
import MoodChip from "@/components/MoodChip";
import { useLang } from "@/lib/i18n/useLang";
import type { Speech } from "@/lib/schema";

export type SaveState = "idle" | "saving" | "saved" | "failed";

type Props = {
  speech: Speech;
  demo?: boolean;
  /** When given, shows a button to keep the recording (and its meaning) in the collection. */
  save?: { state: SaveState; onSave: () => void };
};

/** A speech bubble that types out the line word by word. The full text goes in aria-label for screen readers. */
export default function SpeechBubble({ speech, demo, save }: Props) {
  const { t } = useLang();
  // English reveals word by word; Japanese has no spaces, so it reveals character by character
  const spaced = /\s/.test(speech.line);
  const words = spaced ? speech.line.split(" ") : Array.from(speech.line);
  const step = spaced ? 0.07 : 0.03;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 200, damping: 18 }}
      className="surface relative w-full bg-white px-5 py-4 text-left"
    >
      <span className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rotate-45 rounded-sm border-l border-t border-cocoa/5 bg-white" />
      <p className="relative text-[1.05rem] leading-relaxed" aria-label={speech.line}>
        “
        {words.map((w, i) => (
          <motion.span
            key={i}
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 + i * step, duration: 0.12 }}
          >
            {w}
            {spaced && i < words.length - 1 ? " " : ""}
          </motion.span>
        ))}
        ”
      </p>
      <div className="relative mt-3 flex flex-wrap items-center gap-2 text-xs text-cocoa-soft">
        <MoodChip mood={speech.mood} label={t(`mood.${speech.mood}`)} />
        <span>{t("bubble.meaning", { meaning: speech.meaning })}</span>
        {demo && <span className="rounded-full bg-butter/60 px-2 py-0.5">{t("common.demo")}</span>}
      </div>
      {save && (
        <div className="relative mt-3 flex items-center gap-2">
          <button
            onClick={save.onSave}
            disabled={save.state === "saving" || save.state === "saved"}
            className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold"
          >
            {save.state === "saved" ? (
              <Check className="size-3.5" />
            ) : save.state === "saving" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Heart className="size-3.5" />
            )}
            {save.state === "saved" ? t("bubble.savedVoice") : save.state === "saving" ? t("bubble.saving") : t("bubble.saveVoice")}
          </button>
          {save.state === "failed" && (
            <span role="alert" className="text-xs text-salmon-deep">
              {t("bubble.saveFailed")}
            </span>
          )}
        </div>
      )}
    </motion.div>
  );
}
