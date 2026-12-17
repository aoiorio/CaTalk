export type Contour = "rising" | "falling" | "flat" | "wavy";
export type PitchBand = "low" | "mid" | "high";
export type Loudness = "quiet" | "medium" | "loud";

/** "Voice features" extracted from a recording. The audio itself never leaves the device; only these are sent. */
export type VoiceFeatures = {
  durationSec: number;
  /** Total time with sound. */
  voicedSec: number;
  /** Number of calls (voices joined by short gaps count as one). */
  burstCount: number;
  longestBurstSec: number;
  /** Median pitch in Hz, or null if it could not be determined. */
  pitchHz: number | null;
  pitchBand: PitchBand | null;
  contour: Contour | null;
  loudness: Loudness;
  /** Almost no voice was detected. */
  silent: boolean;
};

const FRAME_MS = 20;
const MERGE_GAP_MS = 150; // gaps shorter than this are treated as the same call
const MIN_BURST_MS = 80; // ignore noises shorter than this
const PITCH_MIN_HZ = 150;
const PITCH_MAX_HZ = 1200;
const ABS_FLOOR = 0.003; // anything quieter than this counts as silence (phone mics are quiet)
const MIN_SNR = 2.5; // the loudest moment must stand out from the background by at least this factor

function round(n: number, digits = 2) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/** Estimates pitch by autocorrelation. Returns null if it is not reliable. */
function estimatePitch(frame: Float32Array, sampleRate: number): number | null {
  const minLag = Math.floor(sampleRate / PITCH_MAX_HZ);
  const maxLag = Math.min(Math.ceil(sampleRate / PITCH_MIN_HZ), frame.length - 1);
  let energy = 0;
  for (let i = 0; i < frame.length; i++) energy += frame[i] * frame[i];
  if (energy === 0) return null;

  let bestLag = -1;
  let best = 0;
  const corrs: number[] = new Array(maxLag + 2).fill(0);
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i + lag < frame.length; i++) sum += frame[i] * frame[i + lag];
    const c = sum / energy;
    corrs[lag] = c;
    if (c > best) {
      best = c;
      bestLag = lag;
    }
  }
  if (bestLag < 0 || best < 0.5) return null;

  // To avoid latching onto a harmonic, prefer the shortest period that is close to the maximum
  for (let lag = minLag; lag < bestLag; lag++) {
    const isPeak = corrs[lag] > corrs[lag - 1] && corrs[lag] >= corrs[lag + 1];
    if (isPeak && corrs[lag] > best * 0.9) {
      bestLag = lag;
      break;
    }
  }
  return sampleRate / bestLag;
}

function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

function mean(values: number[]) {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function extractFeatures(samples: Float32Array, sampleRate: number): VoiceFeatures {
  const durationSec = samples.length / sampleRate;

  // --- Loudness over time (RMS per frame) ---
  const frameLen = Math.max(1, Math.round((sampleRate * FRAME_MS) / 1000));
  const frameCount = Math.floor(samples.length / frameLen);
  const rms: number[] = [];
  for (let f = 0; f < frameCount; f++) {
    let sum = 0;
    for (let i = f * frameLen; i < (f + 1) * frameLen; i++) sum += samples[i] * samples[i];
    rms.push(Math.sqrt(sum / frameLen));
  }
  const maxRms = rms.length ? Math.max(...rms) : 0;

  const silentResult: VoiceFeatures = {
    durationSec: round(durationSec),
    voicedSec: 0,
    burstCount: 0,
    longestBurstSec: 0,
    pitchHz: null,
    pitchBand: null,
    contour: null,
    loudness: "quiet",
    silent: true,
  };
  if (maxRms < ABS_FLOOR) return silentResult;

  // Judge "is there a voice" against the recording's own background level, not a fixed volume,
  // so a quiet phone microphone still works while steady noise alone does not.
  const sorted = [...rms].sort((a, b) => a - b);
  const noise = sorted[Math.floor(sorted.length * 0.2)] ?? 0;
  if (maxRms < noise * MIN_SNR) return silentResult;

  // --- Find the stretches with sound (bursts) ---
  const threshold = Math.max(ABS_FLOOR, maxRms * 0.25, noise * 2);
  const voiced = rms.map((v) => v >= threshold);

  const bursts: { start: number; end: number }[] = []; // frame indices [start, end)
  for (let f = 0; f < voiced.length; f++) {
    if (!voiced[f]) continue;
    const last = bursts[bursts.length - 1];
    if (last && f - last.end <= MERGE_GAP_MS / FRAME_MS) last.end = f + 1;
    else bursts.push({ start: f, end: f + 1 });
  }
  const minFrames = MIN_BURST_MS / FRAME_MS;
  const real = bursts.filter((b) => b.end - b.start >= minFrames);
  if (real.length === 0) return silentResult;

  const voicedFrames = real.reduce((s, b) => s + (b.end - b.start), 0);
  const longestFrames = Math.max(...real.map((b) => b.end - b.start));

  // --- Pitch (decimate first, then autocorrelate) ---
  const decimate = Math.max(1, Math.round(sampleRate / 11025));
  const effRate = sampleRate / decimate;
  const winLen = Math.round(effRate * 0.04); // 40 ms window
  const track: number[] = [];
  for (const b of real) {
    for (let f = b.start; f < b.end; f += 2) {
      const from = f * frameLen;
      const len = winLen * decimate;
      if (from + len > samples.length) break;
      const win = new Float32Array(winLen);
      for (let i = 0; i < winLen; i++) {
        let acc = 0;
        for (let d = 0; d < decimate; d++) acc += samples[from + i * decimate + d];
        win[i] = acc / decimate;
      }
      const p = estimatePitch(win, effRate);
      if (p !== null) track.push(p);
    }
  }

  let pitchHz: number | null = null;
  let pitchBand: PitchBand | null = null;
  let contour: Contour | null = null;
  if (track.length >= 3) {
    pitchHz = median(track);
    pitchBand = pitchHz < 350 ? "low" : pitchHz < 600 ? "mid" : "high";

    const third = Math.max(1, Math.floor(track.length / 3));
    const head = mean(track.slice(0, third));
    const tail = mean(track.slice(-third));
    const change = (tail - head) / head;
    const m = mean(track);
    const spread = Math.sqrt(mean(track.map((v) => (v - m) ** 2))) / m;
    if (change > 0.12) contour = "rising";
    else if (change < -0.12) contour = "falling";
    else contour = spread > 0.15 ? "wavy" : "flat";
  }

  const loudness: Loudness = maxRms < 0.05 ? "quiet" : maxRms < 0.2 ? "medium" : "loud";

  return {
    durationSec: round(durationSec),
    voicedSec: round((voicedFrames * FRAME_MS) / 1000),
    burstCount: real.length,
    longestBurstSec: round((longestFrames * FRAME_MS) / 1000),
    pitchHz: pitchHz === null ? null : Math.round(pitchHz),
    pitchBand,
    contour,
    loudness,
    silent: false,
  };
}
