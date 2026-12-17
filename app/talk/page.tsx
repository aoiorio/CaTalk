"use client";

import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useTransform } from "framer-motion";
import PawIcon from "@/components/PawIcon";
import SpeechBubble from "@/components/SpeechBubble";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import type { VoiceFeatures } from "@/lib/audio/features";
import { useRecorder, type RecorderError } from "@/lib/audio/useRecorder";
import { demoSpeech } from "@/lib/demoLine";
import type { Speech } from "@/lib/schema";
import { parseCat, readRawCat, subscribeCat } from "@/lib/storage";

type Reply =
  | { kind: "speech"; speech: Speech; demo: boolean }
  | { kind: "notice"; message: string };

const RECORDER_ERRORS: Record<NonNullable<RecorderError>, string> = {
  mic_denied: "マイクの使用が許可されていません。ブラウザの設定でマイクを許可してね。",
  unsupported: "このブラウザでは録音できませんでした。別のブラウザ(Safari / Chrome)でためしてね。",
  decode_failed: "録音をうまく読み取れませんでした。もう一度ためしてね。",
};

const API_ERRORS: Record<string, string> = {
  rate_limited: "ちょっと話しすぎかも。少し待ってからもう一度ためしてね。",
  upstream_busy: "AIが混み合っています。少し待ってからもう一度ためしてね。",
  upstream_unreachable: "うまくつながりませんでした。電波のよいところでもう一度。",
  refusal: "うまく言葉にできませんでした。もう一度ためしてね。",
};

export default function TalkPage() {
  // raw が undefined の間はサーバー描画/読み込み中、null は保存なし
  const raw = useSyncExternalStore(subscribeCat, readRawCat, () => undefined);
  const cat = useMemo(() => (raw === undefined ? undefined : parseCat(raw)), [raw]);
  const [reply, setReply] = useState<Reply | null>(null);
  const [thinking, setThinking] = useState(false);
  const recent = useRef<string[]>([]);

  const handleFeatures = useCallback(
    async (features: VoiceFeatures) => {
      if (!cat) return;
      if (features.silent) {
        setReply({ kind: "notice", message: "……聞こえなかったみたい。もう少し近づけて、もう一度聞かせてね。" });
        return;
      }
      setThinking(true);
      setReply(null);
      try {
        const res = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            character: cat.character,
            features,
            bondLevel: 1, // 絆レベルはフェーズ4で接続
            recent: recent.current,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          recent.current = [...recent.current, data.speech.line].slice(-3);
          setReply({ kind: "speech", speech: data.speech, demo: false });
        } else if (data.error === "no_api_key") {
          // AI未設定でも遊べるようにルールベースで返す
          setReply({ kind: "speech", speech: demoSpeech(cat.character, features), demo: true });
        } else {
          setReply({
            kind: "notice",
            message: API_ERRORS[data.error] ?? "うまく言葉にできませんでした。もう一度ためしてね。",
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

  const { status, error, level, start, stop } = useRecorder({ onFeatures: handleFeatures });

  // 声の大きさに合わせて、キャラがふわっと反応する
  const avatarScale = useTransform(level, [0, 1], [1, 1.07]);
  const avatarLift = useTransform(level, [0, 1], [0, -8]);
  const rippleScale = useTransform(level, [0, 1], [1, 1.6]);
  const rippleOpacity = useTransform(level, [0, 1], [0.15, 0.45]);

  if (cat === undefined) return <main className="flex-1" />;

  if (cat === null) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <PawIcon className="size-16 text-salmon" />
        <p className="leading-relaxed">まだ誰も生まれていません。<br />まずは、うちの子の写真を撮ろう。</p>
        <Link href="/meet" className="rounded-full bg-salmon-deep px-8 py-4 font-bold text-white">
          うちの子に会う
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
          ← ホーム
        </Link>
        <div className="flex items-center gap-2">
          {cat.photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cat.photo} alt="" className="size-7 rounded-full object-cover" />
          )}
          <span className="font-bold">{character.name}</span>
        </div>
        <span className="w-14" />
      </header>

      <section className="flex flex-1 flex-col items-center justify-center gap-4">
        <div className="relative grid place-items-center">
          <motion.div
            aria-hidden
            style={{ scale: rippleScale, opacity: recording ? rippleOpacity : 0 }}
            className="absolute size-56 rounded-full bg-salmon"
          />
          <motion.div
            style={{ scale: avatarScale, y: avatarLift }}
            className="relative rounded-full bg-milk p-4"
          >
            <CharacterAvatar character={character} className="h-56 w-48" />
          </motion.div>
        </div>

        <div className="min-h-32 w-full max-w-[20rem]" aria-live="polite">
          <AnimatePresence mode="wait">
            {reply?.kind === "speech" && (
              <SpeechBubble key={reply.speech.line} speech={reply.speech} demo={reply.demo} />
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
                  ? "ことばに直しています…"
                  : recording
                    ? "聞いています…"
                    : `${character.name}に、うちの子の声を聞かせてね`}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </section>

      <div className="flex flex-col items-center gap-3">
        {error && (
          <p role="alert" className="text-center text-sm text-salmon-deep">
            {RECORDER_ERRORS[error]}
          </p>
        )}
        <button
          onClick={recording ? stop : start}
          disabled={busy}
          aria-label={recording ? "録音を止める" : "鳴き声を録音する"}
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
          {recording ? "もう一度タップで止める(最大8秒)" : "タップして、鳴き声を聞かせる"}
        </p>
        <p className="text-[0.7rem] text-cocoa-soft/80">録音は端末の中だけで解析し、保存・送信しません。</p>
      </div>
    </main>
  );
}
