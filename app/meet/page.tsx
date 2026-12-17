"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import PawIcon from "@/components/PawIcon";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import { resizeImage, type ResizedImage } from "@/lib/image";
import { MOCK_CHARACTER } from "@/lib/mock";
import type { Character } from "@/lib/schema";
import { newCat, readRawCat, saveCat, subscribeCat } from "@/lib/storage";

type Phase =
  | { name: "pick" }
  | { name: "analyzing"; photo: ResizedImage }
  | { name: "reveal"; photo: ResizedImage | null; character: Character }
  | { name: "error"; photo: ResizedImage | null; message: string };

const ERROR_MESSAGES: Record<string, string> = {
  rate_limited: "It's a bit busy right now. Please wait a moment and try again.",
  no_api_key: "The AI isn't set up yet. You can try a demo character instead.",
  ai_unavailable: "The AI is unavailable right now. You can try a demo character instead.",
  image_too_large: "That photo is too large. Please try a different one.",
  upstream_busy: "The AI is busy. Please wait a moment and try again.",
  upstream_unreachable: "Couldn't connect. Please try again with a better signal.",
  refusal: "We couldn't make a character from this photo. Please try a different one.",
};

export default function MeetPage() {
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
      setPhase({ name: "error", photo: null, message: "Couldn't read that photo. Please try a different one." });
      return;
    }
    setPhase({ name: "analyzing", photo });

    try {
      const res = await fetch("/api/character", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: photo.base64, mediaType: photo.mediaType }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPhase({
          name: "error",
          photo,
          message: ERROR_MESSAGES[data.error] ?? "Your character couldn't be born. Please try again.",
        });
        return;
      }
      reveal(data.character as Character, photo);
    } catch {
      setPhase({ name: "error", photo, message: ERROR_MESSAGES.upstream_unreachable });
    }
  }

  function reveal(character: Character, photo: ResizedImage | null) {
    saveCat(newCat(character, photo?.dataUrl ?? null));
    setPhase({ name: "reveal", photo, character });
  }

  const reset = () => setPhase({ name: "pick" });

  return (
    <main className="flex flex-1 flex-col px-6 pb-10 pt-6">
      <header className="flex items-center justify-between">
        <Link href="/" className="text-sm text-cocoa-soft">
          ← Back
        </Link>
        <span className="text-sm tracking-[0.3em] text-cocoa-soft">CaTalk</span>
        <span className="w-12" />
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
              <h1 className="text-2xl font-bold">Take a photo of your cat</h1>
              <p className="mt-3 text-sm leading-relaxed text-cocoa-soft">
                A photo where the face is clearly visible
                <br />
                makes a character that feels more like them.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3">
              <button
                onClick={() => cameraRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-salmon-deep px-6 py-4 text-lg font-bold text-white shadow-[0_8px_20px_-8px_rgba(232,128,106,0.8)] transition active:scale-[0.98]"
              >
                <PawIcon className="size-5" />
                Take a photo
              </button>
              <button
                onClick={() => libraryRef.current?.click()}
                className="w-full rounded-full bg-milk px-6 py-4 font-bold text-cocoa transition active:scale-[0.98]"
              >
                Choose from library
              </button>
            </div>
            {hasCat && (
              <p className="rounded-2xl bg-butter/40 px-4 py-2 text-xs leading-relaxed">
                Meeting a new cat resets your current cat&rsquo;s bond and collection.
              </p>
            )}
            <p className="text-xs leading-relaxed text-cocoa-soft">
              Your photo is downscaled and used only to create the character.
              <br />
              This app doesn&rsquo;t store it on a server.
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
                alt="The photo of your cat"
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
              <p className="text-lg font-bold">Studying your cat very carefully…</p>
              <p className="mt-2 text-sm text-cocoa-soft">Reading the coat, eye color and vibe</p>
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
                className="rounded-full bg-milk p-4"
              >
                <CharacterAvatar character={phase.character} className="h-60 w-52" />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 }}
                className="relative mt-5 max-w-[19rem] rounded-3xl bg-white px-5 py-4 text-left shadow-sm"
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
                {phase.character.personality} · Catchphrase: “{phase.character.catchphrase}”
              </p>
              <Link
                href="/talk"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-salmon-deep px-6 py-4 text-lg font-bold text-white shadow-[0_8px_20px_-8px_rgba(232,128,106,0.8)] transition active:scale-[0.98]"
              >
                <PawIcon className="size-5" />
                Talk to {phase.character.name}
              </Link>
              <button onClick={reset} className="mt-4 text-sm text-cocoa-soft underline underline-offset-4">
                Try a different photo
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
            <p className="max-w-[18rem] leading-relaxed">{phase.message}</p>
            <div className="flex w-full flex-col gap-3">
              <button
                onClick={reset}
                className="w-full rounded-full bg-salmon-deep px-6 py-4 font-bold text-white transition active:scale-[0.98]"
              >
                Try again
              </button>
              <button
                onClick={() => reveal(MOCK_CHARACTER, phase.photo)}
                className="w-full rounded-full bg-milk px-6 py-4 font-bold text-cocoa transition active:scale-[0.98]"
              >
                Try a demo character
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  );
}
