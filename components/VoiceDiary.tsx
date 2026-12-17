"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Play, Square, Trash2 } from "lucide-react";
import { MoodBadge } from "@/components/MoodChip";
import { formatDate } from "@/lib/formatDate";
import { removeVoice } from "@/lib/game/progress";
import { useLang } from "@/lib/i18n/useLang";
import { VOICE_LIMIT, updateCat, type VoiceEntry } from "@/lib/storage";
import { deleteClips, getClip } from "@/lib/voiceClips";

/** Saved meow recordings, each with its meaning. Audio is read from IndexedDB when played. */
export default function VoiceDiary({ voices }: { voices: VoiceEntry[] }) {
  const { t } = useLang();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [missingId, setMissingId] = useState<string | null>(null);
  const audio = useRef<{ el: HTMLAudioElement; url: string } | null>(null);

  const stop = useCallback(() => {
    if (audio.current) {
      audio.current.el.pause();
      URL.revokeObjectURL(audio.current.url);
      audio.current = null;
    }
    setPlayingId(null);
  }, []);
  useEffect(() => stop, [stop]);

  async function toggle(v: VoiceEntry) {
    if (playingId === v.id) return stop();
    stop();
    setMissingId(null);
    try {
      const blob = await getClip(v.id);
      if (!blob) return setMissingId(v.id);
      const url = URL.createObjectURL(blob);
      const el = new Audio(url);
      el.onended = stop;
      audio.current = { el, url };
      setPlayingId(v.id);
      await el.play();
    } catch {
      stop();
      setMissingId(v.id);
    }
  }

  function remove(v: VoiceEntry) {
    if (playingId === v.id) stop();
    updateCat((c) => ({ cat: removeVoice(c, v.id), result: null }));
    deleteClips([v.id]).catch(() => {});
  }

  if (voices.length === 0) {
    return <p className="surface px-4 py-5 text-sm leading-relaxed text-cocoa-soft">{t("col.voicesEmpty")}</p>;
  }

  return (
    <div>
      <ul className="space-y-2">
        {voices.map((v) => (
          <li key={v.id} className="surface flex items-center gap-3 px-3 py-3 text-sm">
            <button
              onClick={() => toggle(v)}
              aria-label={playingId === v.id ? t("col.voiceStop") : t("col.voicePlay")}
              className="btn-primary grid size-11 shrink-0 place-items-center rounded-full"
            >
              {playingId === v.id ? <Square className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
            </button>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-bold leading-snug">
                <MoodBadge mood={v.mood} className="size-6" />
                <span className="min-w-0">{v.meaning}</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-cocoa-soft">“{v.line}”</p>
              <p className="mt-0.5 text-[0.7rem] text-cocoa-soft">
                {t("col.voiceSeconds", { n: v.durationSec })} · {formatDate(v.at)}
              </p>
              {missingId === v.id && (
                <p role="alert" className="mt-1 text-xs text-salmon-deep">
                  {t("col.voiceMissing")}
                </p>
              )}
            </div>
            <button onClick={() => remove(v)} aria-label={t("col.voiceDelete")} className="shrink-0 rounded-full p-2 text-cocoa-soft transition active:scale-90">
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[0.7rem] text-cocoa-soft">{t("col.voiceLimit", { n: VOICE_LIMIT })}</p>
    </div>
  );
}
