"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { MOOD_LABEL } from "@/components/SpeechBubble";
import type { CatSpeak } from "@/lib/schema";

type Props = {
  /** What the owner said. */
  original: string;
  result: CatSpeak;
  demo?: boolean;
};

/** Shows the owner's words translated into cat language, with a stage direction on how to "say" it. */
export default function CatSpeakBubble({ original, result, demo }: Props) {
  const [copied, setCopied] = useState(false);
  const mood = MOOD_LABEL[result.mood];
  const words = result.catSpeak.split(" ");

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.catSpeak);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard may be unavailable (insecure context); ignore */
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 200, damping: 18 }}
      className="w-full text-left"
    >
      <p className="mb-2 px-1 text-xs text-cocoa-soft">
        You said: “{original.length > 80 ? `${original.slice(0, 80)}…` : original}”
      </p>
      <div className="relative rounded-3xl bg-salmon/25 px-5 py-4 shadow-sm">
        <p className="relative text-xl font-bold leading-snug tracking-wide text-cocoa" aria-label={`In cat language: ${result.catSpeak}`}>
          {words.map((w, i) => (
            <motion.span
              key={i}
              aria-hidden
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.12, duration: 0.15 }}
              className="inline-block"
            >
              {w}
              {i < words.length - 1 ? "\u00a0" : ""}
            </motion.span>
          ))}
        </p>
        <p className="relative mt-2 text-xs italic text-cocoa-soft">({result.tone})</p>
        <div className="relative mt-3 flex flex-wrap items-center gap-2 text-xs text-cocoa-soft">
          <span className="rounded-full bg-white/80 px-2.5 py-1">
            {mood.emoji} {mood.text}
          </span>
          {demo && <span className="rounded-full bg-butter/60 px-2 py-0.5">Demo</span>}
          <button
            onClick={copy}
            className="ml-auto rounded-full bg-white/80 px-3 py-1 font-bold text-cocoa transition active:scale-95"
          >
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
