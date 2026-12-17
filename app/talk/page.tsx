"use client";

import { useCallback, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useTransform, type PanInfo } from "framer-motion";
import BondBar from "@/components/BondBar";
import CatSpeakBubble from "@/components/CatSpeakBubble";
import PawIcon from "@/components/PawIcon";
import SpeechBubble from "@/components/SpeechBubble";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import type { VoiceFeatures } from "@/lib/audio/features";
import { useRecorder, type RecorderError } from "@/lib/audio/useRecorder";
import { fallbackCatSpeak } from "@/lib/catSpeak";
import { demoSpeech } from "@/lib/demoLine";
import { levelFromXp } from "@/lib/game/bond";
import { recordPet, recordTalk, type Reward } from "@/lib/game/progress";
import { BACKGROUNDS } from "@/lib/game/unlocks";
import type { CatSpeak, Speech } from "@/lib/schema";
import { parseCat, readRawCat, subscribeCat, updateCat } from "@/lib/storage";

type Mode = "listen" | "tell";

type Reply =
  | { kind: "speech"; speech: Speech; demo: boolean }
  | { kind: "catspeak"; original: string; result: CatSpeak; demo: boolean }
  | { kind: "notice"; message: string };

const MAX_TEXT = 200;

const EXAMPLES = ["Dinner is ready!", "I love you", "Do you want to play?", "Good morning, sleepyhead"];

const RECORDER_ERRORS: Record<NonNullable<RecorderError>, string> = {
  mic_denied: "Microphone access isn't allowed. Please allow it in your browser settings.",
  unsupported: "This browser can't record. Please try another one (Safari or Chrome).",
  decode_failed: "Couldn't read the recording. Please try again.",
};

const API_ERRORS: Record<string, string> = {
  rate_limited: "That's a lot of talking! Please wait a moment and try again.",
  upstream_busy: "The AI is busy. Please wait a moment and try again.",
  upstream_unreachable: "Couldn't connect. Please try again with a better signal.",
  refusal: "That one couldn't be put into words. Please try again.",
  parse_failed: "That one couldn't be put into words. Please try again.",
  invalid_input: `Please type something between 1 and ${MAX_TEXT} characters.`,
};

const GENERIC_ERROR = "Something went wrong. Please try again.";

export default function TalkPage() {
  // While raw is undefined we are server-rendering or loading; null means nothing is saved
  const raw = useSyncExternalStore(subscribeCat, readRawCat, () => undefined);
  const cat = useMemo(() => (raw === undefined ? undefined : parseCat(raw)), [raw]);
  const [mode, setMode] = useState<Mode>("listen");
  const [draft, setDraft] = useState("");
  const [reply, setReply] = useState<Reply | null>(null);
  const [thinking, setThinking] = useState(false);
  const [reward, setReward] = useState<Reward | null>(null);
  const [petBurst, setPetBurst] = useState(0);
  const [levelUp, setLevelUp] = useState<Pick<Reward, "toLevel" | "unlocked"> | null>(null);
  const recent = useRef<string[]>([]);
  const petDistance = useRef(0);

  const handleFeatures = useCallback(
    async (features: VoiceFeatures) => {
      if (!cat) return;
      if (features.silent) {
        setReply({ kind: "notice", message: "...I couldn't hear anything. Move a little closer and let me hear them again." });
        return;
      }
      setThinking(true);
      setReply(null);
      setReward(null);
      try {
        const res = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            character: cat.character,
            features,
            bondLevel: levelFromXp(cat.bond.xp),
            recent: recent.current,
          }),
        });
        const data = await res.json().catch(() => ({}));
        let speech: Speech | null = null;
        let demo = false;
        if (res.ok) {
          speech = data.speech as Speech;
        } else if (data.error === "no_api_key" || data.error === "ai_unavailable") {
          // Reply with rule-based lines so the app is playable without an AI
          speech = demoSpeech(cat.character, features);
          demo = true;
        }
        if (speech) {
          const spoken = speech;
          recent.current = [...recent.current, spoken.line].slice(-3);
          setReply({ kind: "speech", speech: spoken, demo });
          const r = updateCat((c) => recordTalk(c, spoken));
          if (r) {
            setReward(r);
            if (r.toLevel > r.fromLevel) setLevelUp({ toLevel: r.toLevel, unlocked: r.unlocked });
          }
        } else {
          setReply({
            kind: "notice",
            message: API_ERRORS[data.error] ?? GENERIC_ERROR,
          });
        }
      } catch {
        setReply({ kind: "notice", message: API_ERRORS.upstream_unreachable });
      } finally {
        setThinking(false);
      }
    },
    [cat],
  );

  /** Human -> cat: translate what the owner typed into cat language. */
  const translate = useCallback(
    async (text: string) => {
      const original = text.trim();
      if (!cat || !original) return;
      setThinking(true);
      setReply(null);
      setReward(null);
      try {
        const res = await fetch("/api/catspeak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ character: cat.character, text: original, bondLevel: levelFromXp(cat.bond.xp) }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          setReply({ kind: "catspeak", original, result: data.catSpeak as CatSpeak, demo: false });
        } else if (data.error === "no_api_key" || data.error === "ai_unavailable") {
          // No AI available: fall back to the rule-based cat translator
          setReply({ kind: "catspeak", original, result: fallbackCatSpeak(original), demo: true });
        } else {
          setReply({ kind: "notice", message: API_ERRORS[data.error] ?? GENERIC_ERROR });
        }
      } catch {
        setReply({ kind: "notice", message: API_ERRORS.upstream_unreachable });
      } finally {
        setThinking(false);
      }
    },
    [cat],
  );

  const submitDraft = (e?: FormEvent) => {
    e?.preventDefault();
    translate(draft);
  };
  const onDraftKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitDraft();
    }
  };
  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setReply(null);
    setReward(null);
  };

  const { status, error, level, start, stop } = useRecorder({ onFeatures: handleFeatures });

  // The character reacts softly to how loud the voice is
  const avatarScale = useTransform(level, [0, 1], [1, 1.07]);
  const avatarLift = useTransform(level, [0, 1], [0, -8]);
  const rippleScale = useTransform(level, [0, 1], [1, 1.6]);
  const rippleOpacity = useTransform(level, [0, 1], [0.15, 0.45]);

  // Petting: stroking the avatar slowly builds bond (up to 10 XP a day)
  const handlePan = (_: PointerEvent, info: PanInfo) => {
    petDistance.current += Math.hypot(info.delta.x, info.delta.y);
    if (petDistance.current < 350) return;
    petDistance.current = 0;
    const r = updateCat((c) => recordPet(c));
    if (r && r.gained > 0) {
      setPetBurst((n) => n + 1);
      if (r.toLevel > r.fromLevel) setLevelUp({ toLevel: r.toLevel, unlocked: r.unlocked });
    }
  };

  if (cat === undefined) return <main className="flex-1" />;

  if (cat === null) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <PawIcon className="size-16 text-salmon" />
        <p className="leading-relaxed">Nobody has been born yet.<br />Start by taking a photo of your cat.</p>
        <Link href="/meet" className="rounded-full bg-salmon-deep px-8 py-4 font-bold text-white">
          Meet your cat
        </Link>
      </main>
    );
  }

  const recording = status === "recording";
  const busy = status === "starting" || status === "processing" || thinking;
  const { character } = cat;

  return (
    <main className="flex flex-1 flex-col px-6 pb-8 pt-6">
      <header className="flex items-center justify-between">
        <Link href="/" className="text-sm text-cocoa-soft">
          ← Home
        </Link>
        <div className="flex items-center gap-2">
          {cat.photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cat.photo} alt="" className="size-7 rounded-full object-cover" />
          )}
          <span className="font-bold">{character.name}</span>
        </div>
        <Link href="/collection" className="w-20 text-right text-sm text-cocoa-soft">
          Collection
        </Link>
      </header>
      <div className="mt-4">
        <BondBar xp={cat.bond.xp} />
      </div>

      <div role="tablist" aria-label="Translation direction" className="mt-4 grid grid-cols-2 rounded-full bg-milk p-1 text-sm font-bold">
        {(
          [
            ["listen", "Cat → Human"],
            ["tell", "Human → Cat"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={`rounded-full py-2 transition ${mode === m ? "bg-white shadow-sm" : "text-cocoa-soft"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="flex flex-1 flex-col items-center justify-center gap-4">
        <div className="relative grid place-items-center">
          <motion.div
            aria-hidden
            style={{ scale: rippleScale, opacity: recording ? rippleOpacity : 0 }}
            className="absolute size-56 rounded-full bg-salmon"
          />
          <motion.div
            style={{ scale: avatarScale, y: avatarLift, background: BACKGROUNDS[cat.equipped.background].css }}
            onPan={handlePan}
            className="relative touch-none rounded-full p-4"
          >
            <CharacterAvatar character={character} accessory={cat.equipped.accessory} className="h-56 w-48" />
          </motion.div>
          {petBurst > 0 && (
            <motion.span
              key={petBurst}
              aria-hidden
              initial={{ opacity: 1, y: 0, scale: 0.8 }}
              animate={{ opacity: 0, y: -50, scale: 1.2 }}
              transition={{ duration: 0.9 }}
              className="pointer-events-none absolute -top-2 text-2xl"
            >
              ❤
            </motion.span>
          )}
        </div>

        <div className="min-h-32 w-full max-w-[20rem]" aria-live="polite">
          <AnimatePresence mode="wait">
            {reply?.kind === "speech" && (
              <SpeechBubble key={reply.speech.line} speech={reply.speech} demo={reply.demo} />
            )}
            {reply?.kind === "catspeak" && (
              <CatSpeakBubble key={reply.result.catSpeak} original={reply.original} result={reply.result} demo={reply.demo} />
            )}
            {reply?.kind === "notice" && (
              <motion.p
                key={reply.message}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="rounded-3xl bg-white px-5 py-4 text-center text-sm leading-relaxed shadow-sm"
              >
                {reply.message}
              </motion.p>
            )}
            {!reply && (
              <motion.p
                key="hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="pt-6 text-center text-sm text-cocoa-soft"
              >
                {thinking || status === "processing"
                  ? mode === "tell"
                    ? "Translating into cat…"
                    : "Putting it into words…"
                  : recording
                    ? "Listening…"
                    : mode === "tell"
                      ? `Tell ${character.name} something and hear it in cat`
                      : `Let ${character.name} hear your cat`}
              </motion.p>
            )}
          </AnimatePresence>
          {reward && reply?.kind === "speech" && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="mt-3 text-center text-xs text-cocoa-soft"
            >
              Bond +{reward.gained}
              {reward.dailyBonus > 0 && ` (daily bonus +${reward.dailyBonus})`}
              {reward.newMood && " · New card in your collection!"}
            </motion.p>
          )}
        </div>
      </section>

      {mode === "listen" ? (
        <div className="flex flex-col items-center gap-3">
          {error && (
            <p role="alert" className="text-center text-sm text-salmon-deep">
              {RECORDER_ERRORS[error]}
            </p>
          )}
          <button
            onClick={recording ? stop : start}
            disabled={busy}
            aria-label={recording ? "Stop recording" : "Record your cat's voice"}
            className="grid size-28 place-items-center rounded-full bg-salmon-deep text-white shadow-[0_10px_24px_-8px_rgba(232,128,106,0.9)] transition active:scale-95 disabled:opacity-50"
          >
            <motion.span
              animate={recording ? { scale: [1, 1.12, 1] } : { scale: 1 }}
              transition={recording ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" } : undefined}
            >
              <PawIcon className="size-14" />
            </motion.span>
          </button>
          <p className="text-xs text-cocoa-soft">
            {recording ? "Tap again to stop (8 seconds max)" : "Tap to let them hear your cat"}
          </p>
          <p className="text-[0.7rem] text-cocoa-soft/80">
            Recordings are analyzed on your device only. Nothing is saved or uploaded.
          </p>
        </div>
      ) : (
        <form onSubmit={submitDraft} className="flex flex-col gap-3">
          <div className="flex flex-wrap justify-center gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                disabled={busy}
                onClick={() => {
                  setDraft(ex);
                  translate(ex);
                }}
                className="rounded-full bg-milk px-3 py-1.5 text-xs transition active:scale-95 disabled:opacity-50"
              >
                {ex}
              </button>
            ))}
          </div>
          <div className="relative">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, MAX_TEXT))}
              onKeyDown={onDraftKeyDown}
              rows={2}
              maxLength={MAX_TEXT}
              placeholder={`Say something to ${character.name}'s cat…`}
              aria-label="What do you want to tell your cat?"
              className="w-full resize-none rounded-2xl bg-white px-4 py-3 pb-6 text-sm shadow-sm outline-none ring-salmon focus:ring-2"
            />
            <span className="pointer-events-none absolute bottom-2 right-4 text-[0.65rem] text-cocoa-soft">
              {draft.length}/{MAX_TEXT}
            </span>
          </div>
          <button
            type="submit"
            disabled={busy || !draft.trim()}
            className="flex items-center justify-center gap-2 rounded-full bg-salmon-deep px-6 py-4 text-lg font-bold text-white shadow-[0_8px_20px_-8px_rgba(232,128,106,0.8)] transition active:scale-[0.98] disabled:opacity-50"
          >
            <PawIcon className="size-5" />
            Translate to cat
          </button>
          <p className="text-center text-[0.7rem] text-cocoa-soft/80">
            Your message is sent to the AI to be translated. Just for fun!
          </p>
        </form>
      )}

      <AnimatePresence>
        {levelUp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-10 grid place-items-center bg-cocoa/40 px-6"
            onClick={() => setLevelUp(null)}
          >
            <motion.div
              initial={{ scale: 0.85, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 16 }}
              className="w-full max-w-xs rounded-[2rem] bg-cream p-6 text-center shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-sm text-cocoa-soft">Your bond grew stronger!</p>
              <p className="mt-1 text-3xl font-bold">Lv.{levelUp.toLevel}</p>
              {levelUp.unlocked.length > 0 && (
                <ul className="mt-4 space-y-1 text-sm">
                  {levelUp.unlocked.map((u) => (
                    <li key={u.id} className="rounded-full bg-milk px-3 py-1.5">
                      🎁 {u.name} unlocked
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-5 flex flex-col gap-2">
                {levelUp.unlocked.length > 0 && (
                  <Link
                    href="/collection"
                    className="rounded-full bg-salmon-deep px-6 py-3 font-bold text-white"
                  >
                    See collection
                  </Link>
                )}
                <button onClick={() => setLevelUp(null)} className="py-2 text-sm text-cocoa-soft">
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
