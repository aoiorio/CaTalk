"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionValue } from "framer-motion";
import { extractFeatures, type VoiceFeatures } from "./features";

export type RecorderStatus = "idle" | "starting" | "recording" | "processing";
export type RecorderError = "mic_denied" | "unsupported" | "decode_failed" | null;

type Options = {
  /** 録音の最大時間(ms)。超えたら自動で止めて解析する */
  maxMs?: number;
  onFeatures: (features: VoiceFeatures) => void;
};

/**
 * マイク録音 → 特徴量抽出。
 * 録音データは端末内でだけ解析し、外には出さない。
 * level(0〜1)は MotionValue なので、再レンダリングなしで見た目に連動できる。
 */
export function useRecorder({ maxMs = 8000, onFeatures }: Options) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [error, setError] = useState<RecorderError>(null);
  const level = useMotionValue(0);

  const onFeaturesRef = useRef(onFeatures);
  useEffect(() => {
    onFeaturesRef.current = onFeatures;
  });

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const teardown = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (timerRef.current) clearTimeout(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    level.set(0);
  }, [level]);

  useEffect(() => teardown, [teardown]);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    if (timerRef.current) clearTimeout(timerRef.current);
    cancelAnimationFrame(rafRef.current);
    level.set(0);
    setStatus("processing");
    recorder.stop();
  }, [level]);

  const start = useCallback(async () => {
    if (status !== "idle") return;
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("unsupported");
      return;
    }
    setStatus("starting");
    try {
      // 自動調整は切って、鳴き声の大きさ・高さをなるべく素直に取る
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      ctxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        // 見た目用に少し持ち上げてなめらかにする
        const v = Math.min(1, Math.sqrt(sum / buf.length) * 6);
        level.set(level.get() * 0.7 + v * 0.3);
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        try {
          // 解析用にデコード(level 用の ctx は閉じるので、別の ctx を使う)
          const decodeCtx = new AudioCtx();
          const audio = await decodeCtx.decodeAudioData(await blob.arrayBuffer());
          decodeCtx.close().catch(() => {});
          const features = extractFeatures(audio.getChannelData(0), audio.sampleRate);
          onFeaturesRef.current(features);
        } catch {
          setError("decode_failed");
        } finally {
          teardown();
          setStatus("idle");
        }
      };

      recorder.start();
      setStatus("recording");
      timerRef.current = setTimeout(() => stop(), maxMs);
    } catch (e) {
      teardown();
      setStatus("idle");
      const denied = e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError");
      setError(denied ? "mic_denied" : "unsupported");
    }
  }, [status, maxMs, level, teardown, stop]);

  return { status, error, level, start, stop };
}
