"use client";

import { motion } from "framer-motion";
import type { Speech } from "@/lib/schema";

export const MOOD_LABEL: Record<Speech["mood"], { emoji: string; text: string }> = {
  happy: { emoji: "😺", text: "Happy" },
  sleepy: { emoji: "😴", text: "Sleepy" },
  hungry: { emoji: "🍙", text: "Hungry" },
  annoyed: { emoji: "😾", text: "Grumpy" },
  playful: { emoji: "🧶", text: "Playful" },
  curious: { emoji: "👀", text: "Curious" },
  lonely: { emoji: "🥺", text: "Lonely" },
  proud: { emoji: "😼", text: "Proud" },
};

type Props = {
  speech: Speech;
  demo?: boolean;
};

/** A speech bubble that types out the line word by word. The full text goes in aria-label for screen readers. */
export default function SpeechBubble({ speech, demo }: Props) {
  const mood = MOOD_LABEL[speech.mood];
  const words = speech.line.split(" ");

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 200, damping: 18 }}
      className="relative w-full rounded-3xl bg-white px-5 py-4 text-left shadow-sm"
    >
      <span className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rotate-45 bg-white" />
      <p className="relative leading-relaxed" aria-label={speech.line}>
        “
        {words.map((w, i) => (
          <motion.span
            key={i}
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 + i * 0.07, duration: 0.12 }}
          >
            {w}
            {i < words.length - 1 ? " " : ""}
          </motion.span>
        ))}
        ”
      </p>
      <div className="relative mt-3 flex flex-wrap items-center gap-2 text-xs text-cocoa-soft">
        <span className="rounded-full bg-milk px-2.5 py-1">
          {mood.emoji} {mood.text}
        </span>
        <span>What they really mean: “{speech.meaning}”</span>
        {demo && <span className="rounded-full bg-butter/60 px-2 py-0.5">Demo</span>}
      </div>
    </motion.div>
  );
}
