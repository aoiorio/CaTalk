"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy, Play, Square } from "lucide-react";
import MoodChip from "@/components/MoodChip";
import { useLang } from "@/lib/i18n/useLang";
import { playCatSpeak, type Playback } from "@/lib/audio/catVoice";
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
  const { t } = useLang();
  const words = result.catSpeak.split(" ");
  const [playing, setPlaying] = useState(true); // the reply meows once on arrival
  const playback = useRef<Playback | null>(null);

  const start = useCallback(() => {
    playback.current?.stop();
    const p = playCatSpeak(result.catSpeak, { mood: result.mood });
    playback.current = p;
    p.done.then(() => {
      if (playback.current === p) setPlaying(false);
    });
  }, [result.catSpeak, result.mood]);

  function toggle() {
    if (playing) {
      playback.current?.stop();
      setPlaying(false);
    } else {
      setPlaying(true);
      start();
    }
  }

  // Meow once as soon as the reply appears (audio was unlocked by the tap that sent the message),
  // and stop if the bubble goes away.
  useEffect(() => {
    start();
    return () => playback.current?.stop();
  }, [start]);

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
        {t("bubble.youSaid", { text: original.length > 80 ? `${original.slice(0, 80)}…` : original })}
      </p>
      <div className="surface relative bg-gradient-to-br from-salmon/30 to-butter/30 px-5 py-4">
        <p className="relative text-xl font-bold leading-snug tracking-wide text-cocoa" aria-label={t("bubble.catAria", { text: result.catSpeak })}>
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
          <MoodChip mood={result.mood} label={t(`mood.${result.mood}`)} />
          {demo && <span className="rounded-full bg-butter/60 px-2 py-0.5">{t("common.demo")}</span>}
          <button
            onClick={toggle}
            aria-label={playing ? t("bubble.stopAria") : t("bubble.playAria")}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-cocoa px-3 py-1.5 font-bold text-cream transition active:scale-95"
          >
            {playing ? <Square className="size-3.5 fill-current" /> : <Play className="size-3.5 fill-current" />}
            {playing ? t("bubble.stop") : t("bubble.play")}
          </button>
          <button
            onClick={copy}
            className="btn-soft inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-bold text-cocoa"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? t("common.copied") : t("common.copy")}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
