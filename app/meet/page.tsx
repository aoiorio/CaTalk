"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Camera, ImagePlus, RotateCcw } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import PawIcon from "@/components/PawIcon";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import { resizeImage, type ResizedImage } from "@/lib/image";
import { clearClips } from "@/lib/voiceClips";
import type { MessageKey } from "@/lib/i18n/messages";
import { useLang } from "@/lib/i18n/useLang";
import { mockCharacter } from "@/lib/mock";
import type { Character } from "@/lib/schema";
import { newCat, readRawCat, saveCat, subscribeCat } from "@/lib/storage";

type Phase =
  | { name: "pick" }
  | { name: "analyzing"; photo: ResizedImage }
  | { name: "reveal"; photo: ResizedImage | null; character: Character }
  | { name: "error"; photo: ResizedImage | null; messageKey: MessageKey };

/** Error codes from the API that have a message of their own (everything else uses a generic one). */
const KNOWN_ERRORS = ["rate_limited", "no_api_key", "ai_unavailable", "image_too_large", "upstream_busy", "upstream_unreachable"];

export default function MeetPage() {
  const { t, lang } = useLang();
  const [phase, setPhase] = useState<Phase>({ name: "pick" });
  const hasCat = useSyncExternalStore(subscribeCat, () => readRawCat() !== null, () => false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    let photo: ResizedImage;
    try {
      photo = await resizeImage(file);
    } catch {
      setPhase({ name: "error", photo: null, messageKey: "err.photoRead" });
      return;
    }
    setPhase({ name: "analyzing", photo });

    try {
      const res = await fetch("/api/character", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: photo.base64, mediaType: photo.mediaType, lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPhase({
          name: "error",
          photo,
          messageKey: KNOWN_ERRORS.includes(data.error) ? `err.${data.error}` as MessageKey : "err.characterFailed",
        });
        return;
      }
      reveal(data.character as Character, photo);
    } catch {
      setPhase({ name: "error", photo, messageKey: "err.upstream_unreachable" });
    }
  }

  function reveal(character: Character, photo: ResizedImage | null) {
    saveCat(newCat(character, photo?.dataUrl ?? null));
    clearClips().catch(() => {}); // a new cat starts with an empty meow collection
    setPhase({ name: "reveal", photo, character });
  }

  const reset = () => setPhase({ name: "pick" });

  return (
    <main className="flex flex-1 flex-col px-6 pb-10 pt-6">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label={t("common.back")} className="icon-btn">
          <ArrowLeft className="size-5" />
        </Link>
        <span className="text-sm tracking-[0.3em] text-cocoa-soft">CaTalk</span>
        <span className="size-10" />
      </header>

      <AnimatePresence mode="wait">
        {phase.name === "pick" && (
          <motion.section
            key="pick"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex flex-1 flex-col items-center justify-center gap-8 text-center"
          >
            <div className="animate-breathe grid size-44 place-items-center rounded-full bg-milk">
              <PawIcon className="size-20 text-salmon" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{t("meet.pickTitle")}</h1>
              <p className="mt-3 text-sm leading-relaxed text-cocoa-soft">
                {t("meet.pickHint1")}
                <br />
                {t("meet.pickHint2")}
              </p>
            </div>

            <div className="flex w-full flex-col gap-3">
              <button
                onClick={() => cameraRef.current?.click()}
                className="btn-primary flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-lg font-bold"
              >
                <Camera className="size-5" />
                {t("meet.take")}
              </button>
              <button
                onClick={() => libraryRef.current?.click()}
                className="btn-soft flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 font-bold text-cocoa"
              >
                <ImagePlus className="size-5" />
                {t("meet.library")}
              </button>
            </div>
            {hasCat && (
              <p className="rounded-2xl bg-butter/40 px-4 py-2 text-xs leading-relaxed">
                {t("meet.resetWarn")}
              </p>
            )}
            <p className="text-xs leading-relaxed text-cocoa-soft">
              {t("meet.privacy1")}
              <br />
              {t("meet.privacy2")}
            </p>

            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <input
              ref={libraryRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </motion.section>
        )}

        {phase.name === "analyzing" && (
          <motion.section
            key="analyzing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-1 flex-col items-center justify-center gap-8 text-center"
          >
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={phase.photo.dataUrl}
                alt={t("meet.photoAlt")}
                className="size-52 rounded-[2.5rem] object-cover shadow-lg"
              />
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="absolute -bottom-4 text-salmon"
                  style={{ left: `${10 + i * 32}%` }}
                  animate={{ opacity: [0, 1, 0], y: [6, -6, 6] }}
                  transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.5, ease: "easeInOut" }}
                >
                  <PawIcon className="size-6" />
                </motion.span>
              ))}
            </div>
            <div>
              <p className="text-lg font-bold">{t("meet.analyzing")}</p>
              <p className="mt-2 text-sm text-cocoa-soft">{t("meet.analyzingSub")}</p>
            </div>
          </motion.section>
        )}

        {phase.name === "reveal" && (
          <motion.section
            key="reveal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-1 flex-col items-center justify-between gap-6 pt-6 text-center"
          >
            <p className="text-sm text-cocoa-soft">{phase.character.catSummary}</p>

            <div className="relative flex flex-col items-center">
              <motion.div
                initial={{ scale: 0.6, opacity: 0, y: 24 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 120, damping: 12, delay: 0.1 }}
                className="rounded-full bg-gradient-to-br from-milk to-butter/50 p-4 shadow-inner ring-4 ring-white/70"
              >
                <CharacterAvatar character={phase.character} className="h-60 w-52" />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 }}
                className="surface relative mt-5 max-w-[19rem] bg-white px-5 py-4 text-left"
              >
                <span className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rotate-45 bg-white" />
                <p className="relative leading-relaxed">“{phase.character.greeting}”</p>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.1 }}
              className="w-full"
            >
              <h2 className="text-2xl font-bold">{phase.character.name}</h2>
              <p className="mt-1 text-sm text-cocoa-soft">
                {phase.character.personality} · {t("meet.catchphrase")}: “{phase.character.catchphrase}”
              </p>
              <Link
                href="/talk"
                className="btn-primary mt-6 flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-lg font-bold"
              >
                <PawIcon className="size-5" />
                {t("common.talkTo", { name: phase.character.name })}
              </Link>
              <button onClick={reset} className="mt-4 text-sm text-cocoa-soft underline underline-offset-4">
                {t("meet.tryOther")}
              </button>
            </motion.div>
          </motion.section>
        )}

        {phase.name === "error" && (
          <motion.section
            key="error"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-1 flex-col items-center justify-center gap-6 text-center"
          >
            <div className="grid size-32 place-items-center rounded-full bg-milk">
              <PawIcon className="size-14 text-cocoa-soft/60" />
            </div>
            <p className="max-w-[18rem] leading-relaxed">{t(phase.messageKey)}</p>
            <div className="flex w-full flex-col gap-3">
              <button
                onClick={reset}
                className="btn-primary flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 font-bold"
              >
                <RotateCcw className="size-4" />
                {t("meet.retry")}
              </button>
              <button
                onClick={() => reveal(mockCharacter(lang), phase.photo)}
                className="btn-soft w-full rounded-full px-6 py-4 font-bold text-cocoa"
              >
                {t("meet.demoCharacter")}
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  );
}
