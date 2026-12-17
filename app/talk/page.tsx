"use client";

import { useCallback, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookHeart, Gift, Heart, Languages, Mic, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useTransform, type PanInfo } from "framer-motion";
import BondBar from "@/components/BondBar";
import { primeAudio } from "@/lib/audio/catVoice";
import CatSpeakBubble from "@/components/CatSpeakBubble";
import NameEditor from "@/components/NameEditor";
import ToyShelf from "@/components/ToyShelf";
import RewardToasts, { type Toast } from "@/components/RewardToasts";
import PawIcon from "@/components/PawIcon";
import SpeechBubble, { type SaveState } from "@/components/SpeechBubble";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import type { VoiceFeatures } from "@/lib/audio/features";
import { useRecorder } from "@/lib/audio/useRecorder";
import { fallbackCatSpeak } from "@/lib/catSpeak";
import { demoSpeech } from "@/lib/demoLine";
import { levelFromXp } from "@/lib/game/bond";
import { addVoice, recordPet, recordTalk, type Reward } from "@/lib/game/progress";
import { QUESTS, trackEvent, type TrackResult } from "@/lib/game/quests";
import { BADGE_ICON, QUEST_ICON, TOY_ICON } from "@/lib/icons";
import type { MessageKey } from "@/lib/i18n/messages";
import { useLang } from "@/lib/i18n/useLang";
import { deleteClips, putClip } from "@/lib/voiceClips";
import { BACKGROUNDS } from "@/lib/game/unlocks";
import type { CatSpeak, Speech } from "@/lib/schema";
import { parseCat, readRawCat, subscribeCat, updateCat } from "@/lib/storage";

type Mode = "listen" | "tell";

type Reply =
  | { kind: "speech"; speech: Speech; demo: boolean; clip: { blob: Blob; durationSec: number } }
  | { kind: "catspeak"; original: string; result: CatSpeak; demo: boolean }
  | { kind: "notice"; message: string };

const KNOWN_API_ERRORS = ["rate_limited", "upstream_busy", "upstream_unreachable", "refusal", "parse_failed", "invalid_input"];

const MAX_TEXT = 200;


export default function TalkPage() {
  const { t, lang } = useLang();
  /** The message for an API error code (a generic one if the code isn't known). */
  const apiError = useCallback(
    (code: unknown) =>
      typeof code === "string" && KNOWN_API_ERRORS.includes(code)
        ? t(`err.${code}` as MessageKey, { max: MAX_TEXT })
        : t("err.generic"),
    [t],
  );
  // While raw is undefined we are server-rendering or loading; null means nothing is saved
  const raw = useSyncExternalStore(subscribeCat, readRawCat, () => undefined);
  const cat = useMemo(() => (raw === undefined ? undefined : parseCat(raw)), [raw]);
  const [mode, setMode] = useState<Mode>("listen");
  const [draft, setDraft] = useState("");
  const [reply, setReply] = useState<Reply | null>(null);
  const [thinking, setThinking] = useState(false);
  const [reward, setReward] = useState<Reward | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [petBurst, setPetBurst] = useState(0);
  const [levelUp, setLevelUp] = useState<Pick<Reward, "toLevel" | "unlocked"> | null>(null);
  const recent = useRef<string[]>([]);

  /** Shows pop-ups for finished quests and new badges, and folds quest-XP level-ups into the level-up modal. */
  const announce = useCallback(
    (r: TrackResult) => {
      const items: Omit<Toast, "id">[] = [];
      for (const q of r.quests) {
        const def = QUESTS.find((x) => x.id === q)!;
        items.push({
          icon: "quest",
          Icon: QUEST_ICON[def.kind] as LucideIcon,
          title: t("quest.complete", { name: t(`quest.${q}`) }),
          sub: t("toast.questXp", { n: def.xp }),
        });
      }
      for (const b of r.badges) {
        items.push({ icon: "badge", Icon: BADGE_ICON[b], title: t("badge.new", { name: t(`badge.${b}.name`) }), sub: t(`badge.${b}.desc`) });
      }
      for (const toy of r.toys) {
        items.push({ icon: "badge", Icon: TOY_ICON[toy], title: t("toy.new", { name: t(`toy.${toy}`) }), sub: t("toy.hint") });
      }
      items.forEach((item, i) => {
        const id = ++toastId.current;
        setTimeout(() => setToasts((l) => [...l, { ...item, id }]), 500 + i * 450);
        setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), 4200 + i * 450);
      });
      if (r.toLevel > r.fromLevel) {
        setLevelUp((prev) => ({ toLevel: r.toLevel, unlocked: [...(prev?.unlocked ?? []), ...r.unlocked] }));
      }
    },
    [t],
  );
  const petDistance = useRef(0);

  const handleFeatures = useCallback(
    async (features: VoiceFeatures, blob: Blob) => {
      if (!cat) return;
      if (features.silent) {
        setReply({ kind: "notice", message: t("talk.silent") });
        return;
      }
      setThinking(true);
      setReply(null);
      setReward(null);
      setSaveState("idle");
      try {
        const res = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            character: cat.character,
            features,
            bondLevel: levelFromXp(cat.bond.xp),
            lang,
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
          speech = demoSpeech(cat.character, features, lang);
          demo = true;
        }
        if (speech) {
          const spoken = speech;
          recent.current = [...recent.current, spoken.line].slice(-3);
          setReply({ kind: "speech", speech: spoken, demo, clip: { blob, durationSec: features.durationSec } });
          const r = updateCat((c) => {
            const talk = recordTalk(c, spoken);
            const track = trackEvent(talk.cat, "talk");
            return { cat: track.cat, result: { reward: talk.result, track: track.result } };
          });
          if (r) {
            setReward(r.reward);
            if (r.reward.toLevel > r.reward.fromLevel) setLevelUp({ toLevel: r.reward.toLevel, unlocked: r.reward.unlocked });
            announce(r.track);
          }
        } else {
          setReply({ kind: "notice", message: apiError(data.error) });
        }
      } catch {
        setReply({ kind: "notice", message: apiError("upstream_unreachable") });
      } finally {
        setThinking(false);
      }
    },
    [cat, lang, t, apiError, announce],
  );

  /** Keeps the current recording, with what it means, in the meow collection (on this device only). */
  const saveVoice = useCallback(async () => {
    if (reply?.kind !== "speech") return;
    const { speech, clip } = reply;
    const id = crypto.randomUUID();
    setSaveState("saving");
    try {
      await putClip(id, clip.blob);
      const entry = {
        id,
        at: Date.now(),
        durationSec: Math.round(clip.durationSec * 10) / 10,
        mood: speech.mood,
        line: speech.line,
        meaning: speech.meaning,
      };
      const result = updateCat((c) => {
        const r = addVoice(c, entry);
        const track = trackEvent(r.cat, "save");
        return { cat: track.cat, result: { dropped: r.dropped, track: track.result } };
      });
      if (result === null) throw new Error("no cat to save to");
      deleteClips(result.dropped).catch(() => {});
      setSaveState("saved");
      announce(result.track);
    } catch {
      deleteClips([id]).catch(() => {});
      setSaveState("failed");
    }
  }, [reply, announce]);

  /** Human -> cat: translate what the owner typed into cat language. */
  const translate = useCallback(
    async (text: string) => {
      const original = text.trim();
      if (!cat || !original) return;
      primeAudio(); // unlock sound now, while we're still inside the tap/Enter gesture
      setThinking(true);
      setReply(null);
      setReward(null);
      const trackTell = () => {
        const r = updateCat((c) => trackEvent(c, "tell"));
        if (r) announce(r);
      };
      try {
        const res = await fetch("/api/catspeak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ character: cat.character, text: original, bondLevel: levelFromXp(cat.bond.xp), lang }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          setReply({ kind: "catspeak", original, result: data.catSpeak as CatSpeak, demo: false });
          trackTell();
        } else if (data.error === "no_api_key" || data.error === "ai_unavailable") {
          // No AI available: fall back to the rule-based cat translator
          setReply({ kind: "catspeak", original, result: fallbackCatSpeak(original, lang), demo: true });
          trackTell();
        } else {
          setReply({ kind: "notice", message: apiError(data.error) });
        }
      } catch {
        setReply({ kind: "notice", message: apiError("upstream_unreachable") });
      } finally {
        setThinking(false);
      }
    },
    [cat, lang, apiError, announce],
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
    const r = updateCat((c) => {
      const pet = recordPet(c);
      const track = trackEvent(pet.cat, "pet");
      return { cat: track.cat, result: { pet: pet.result, track: track.result } };
    });
    if (!r) return;
    if (r.pet.gained > 0) {
      setPetBurst((n) => n + 1);
      if (r.pet.toLevel > r.pet.fromLevel) setLevelUp({ toLevel: r.pet.toLevel, unlocked: r.pet.unlocked });
    }
    announce(r.track);
  };

  if (cat === undefined) return <main className="flex-1" />;

  if (cat === null) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <PawIcon className="size-16 text-salmon" />
        <p className="whitespace-pre-line leading-relaxed">{t("talk.empty")}</p>
        <Link href="/meet" className="rounded-full bg-salmon-deep px-8 py-4 font-bold text-white">
          {t("common.meetYourCat")}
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
        <Link href="/" aria-label={t("common.home")} title={t("common.home")} className="icon-btn">
          <ArrowLeft className="size-5" />
        </Link>
        <div className="flex items-center gap-2">
          {cat.photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cat.photo} alt="" className="size-8 rounded-full object-cover ring-2 ring-white" />
          )}
          <NameEditor name={character.name} />
        </div>
        <Link href="/collection" aria-label={t("common.collection")} title={t("common.collection")} className="icon-btn text-salmon-deep">
          <BookHeart className="size-5" />
        </Link>
      </header>
      <div className="mt-4">
        <BondBar xp={cat.bond.xp} />
      </div>

      <div role="tablist" aria-label={t("talk.tabsLabel")} className="surface relative mt-4 grid grid-cols-2 rounded-full p-1 text-sm font-bold">
        {(
          [
            ["listen", t("talk.tabListen"), Mic],
            ["tell", t("talk.tabTell"), Languages],
          ] as const
        ).map(([m, label, Icon]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className="relative rounded-full py-2"
          >
            {mode === m && <span className="btn-primary absolute inset-0 rounded-full" />}
            <span className={`relative inline-flex items-center justify-center gap-1.5 ${mode === m ? "text-white" : "text-cocoa-soft"}`}>
              <Icon className="size-4" />
              {label.split("|")[0]}
              <ArrowRight className="size-3.5 opacity-70" />
              {label.split("|")[1]}
            </span>
          </button>
        ))}
      </div>

      {/* Stage and controls sit together, centred in the space under the tabs */}
      <div className="flex flex-1 flex-col justify-center gap-5 pt-10">
      <section className="flex flex-col items-center gap-5">
        <div className="relative grid place-items-center">
          <motion.div
            aria-hidden
            style={{ scale: rippleScale, opacity: recording ? rippleOpacity : 0 }}
            className="absolute size-56 rounded-full bg-salmon"
          />
          <div aria-hidden className="absolute -inset-6 rounded-full bg-gradient-to-br from-salmon/30 to-butter/40 blur-2xl" />
          <motion.div
            style={{ scale: avatarScale, y: avatarLift, background: BACKGROUNDS[cat.equipped.background].css }}
            onPan={handlePan}
            className="relative touch-none rounded-full p-4 shadow-inner ring-4 ring-white/70"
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
              className="pointer-events-none absolute -top-2 text-salmon-deep"
            >
              <Heart className="size-7 fill-current" />
            </motion.span>
          )}
        </div>

        <ToyShelf tells={cat.stats.tells} />

        <div className={`w-full max-w-[20rem] ${mode === "tell" ? "min-h-24" : "min-h-8"}`} aria-live="polite">
          <AnimatePresence mode="wait">
            {reply?.kind === "speech" && (
              <SpeechBubble
                key={reply.speech.line}
                speech={reply.speech}
                demo={reply.demo}
                save={{ state: saveState, onSave: saveVoice }}
              />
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
                    ? t("talk.translating")
                    : t("talk.thinking")
                  : recording
                    ? t("talk.listening")
                    : mode === "tell"
                      ? t("talk.hintTell", { name: character.name })
                      : t("talk.hintListen", { name: character.name })}
              </motion.p>
            )}
          </AnimatePresence>
          {reward && reply?.kind === "speech" && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 text-center text-xs font-bold text-salmon-deep"
            >
              <Sparkles className="size-3.5" />
              {t("talk.bond", { n: reward.gained })}
              {reward.dailyBonus > 0 && ` ${t("talk.dailyBonus", { n: reward.dailyBonus }).trim()}`}
              {reward.newMood && t("talk.newCard")}
            </motion.p>
          )}
        </div>
      </section>

      {mode === "listen" ? (
        <div className="flex flex-col items-center gap-3">
          {error && (
            <p role="alert" className="text-center text-sm text-salmon-deep">
              {t(`err.${error}`)}
            </p>
          )}
          <button
            onClick={recording ? stop : start}
            disabled={busy}
            aria-label={recording ? t("talk.stopAria") : t("talk.recordAria")}
            className="btn-primary relative grid size-28 place-items-center rounded-full ring-8 ring-white/50"
          >
            <motion.span
              animate={recording ? { scale: [1, 1.12, 1] } : { scale: 1 }}
              transition={recording ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" } : undefined}
            >
              {recording ? <Mic className="size-14" /> : <PawIcon className="size-14" />}
            </motion.span>
          </button>
          <p className="text-xs text-cocoa-soft">
            {recording ? t("talk.stopHint") : t("talk.recordHint")}
          </p>
          <p className="text-[0.7rem] text-cocoa-soft/80">
            {t("talk.recordPrivacy")}
          </p>
        </div>
      ) : (
        <form onSubmit={submitDraft} className="flex flex-col gap-3">
          <div className="flex flex-wrap justify-center gap-2">
            {t("talk.examples").split("|").map((ex) => (
              <button
                key={ex}
                type="button"
                disabled={busy}
                onClick={() => {
                  setDraft(ex);
                  translate(ex);
                }}
                className="btn-soft rounded-full px-3 py-1.5 text-xs disabled:opacity-50"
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
              placeholder={t("talk.placeholder", { name: character.name })}
              aria-label={t("talk.textareaAria")}
              className="surface w-full resize-none bg-white px-4 py-3 pb-6 text-sm outline-none ring-salmon focus:ring-2"
            />
            <span className="pointer-events-none absolute bottom-2 right-4 text-[0.65rem] text-cocoa-soft">
              {draft.length}/{MAX_TEXT}
            </span>
          </div>
          <button
            type="submit"
            disabled={busy || !draft.trim()}
            className="btn-primary flex items-center justify-center gap-2 rounded-full px-6 py-4 text-lg font-bold"
          >
            <PawIcon className="size-5" />
            {t("talk.translate")}
          </button>
          <p className="text-center text-[0.7rem] text-cocoa-soft/80">
            {t("talk.tellPrivacy")}
          </p>
        </form>
      )}

      </div>

      <RewardToasts toasts={toasts} />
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
              className="surface w-full max-w-xs bg-cream p-6 text-center shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <motion.span
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 220, damping: 12, delay: 0.1 }}
                className="btn-primary mx-auto grid size-16 place-items-center rounded-full"
              >
                <Trophy className="size-8" />
              </motion.span>
              <p className="mt-3 text-sm text-cocoa-soft">{t("talk.levelUpTitle")}</p>
              <p className="mt-1 text-3xl font-bold">Lv.{levelUp.toLevel}</p>
              <p className="mt-1 text-xs font-bold text-salmon-deep">{t(`rank.${levelUp.toLevel}` as MessageKey)}</p>
              {levelUp.unlocked.length > 0 && (
                <ul className="mt-4 space-y-1 text-sm">
                  {levelUp.unlocked.map((u) => (
                    <li key={u.id} className="flex items-center justify-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5">
                      <Gift className="size-4 text-salmon-deep" />
                      {t("talk.unlocked", { name: t(`item.${u.id}`) })}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-5 flex flex-col gap-2">
                {levelUp.unlocked.length > 0 && (
                  <Link
                    href="/collection"
                    className="btn-primary rounded-full px-6 py-3 font-bold"
                  >
                    {t("talk.seeCollection")}
                  </Link>
                )}
                <button onClick={() => setLevelUp(null)} className="py-2 text-sm text-cocoa-soft">
                  {t("common.close")}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
