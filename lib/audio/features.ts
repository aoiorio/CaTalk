export type Contour = "rising" | "falling" | "flat" | "wavy";
export type PitchBand = "low" | "mid" | "high";
export type Loudness = "quiet" | "medium" | "loud";

/** 録音から取り出す「鳴き声の特徴」。音声そのものはサーバーに送らず、これだけを送る */
export type VoiceFeatures = {
  durationSec: number;
  /** 声が出ている時間の合計 */
  voicedSec: number;
  /** 鳴いた回数(短い途切れでつながった声は1回と数える) */
  burstCount: number;
  longestBurstSec: number;
  /** 声の高さの中央値(Hz)。判定できなければ null */
  pitchHz: number | null;
  pitchBand: PitchBand | null;
  contour: Contour | null;
  loudness: Loudness;
  /** 声がほとんど検出できなかった */
  silent: boolean;
};

const FRAME_MS = 20;
const MERGE_GAP_MS = 150; // これより短い途切れは同じ鳴き声とみなす
const MIN_BURST_MS = 80; // これより短い物音は無視
const PITCH_MIN_HZ = 150;
const PITCH_MAX_HZ = 1200;
const ABS_FLOOR = 0.012; // これ未満の音量は無音扱い

function round(n: number, digits = 2) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/** 声の高さを自己相関で推定する。信頼できなければ null */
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

  // 倍音を誤って拾わないよう、最大値に近い「最も短い」周期を優先する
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

  // --- 音量の時間変化(フレームごとのRMS) ---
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

  // --- 声が出ている区間(バースト)を求める ---
  const threshold = Math.max(ABS_FLOOR, maxRms * 0.25);
  const voiced = rms.map((v) => v >= threshold);

  const bursts: { start: number; end: number }[] = []; // フレーム番号 [start, end)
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

  // --- 声の高さ(間引いてから自己相関) ---
  const decimate = Math.max(1, Math.round(sampleRate / 11025));
  const effRate = sampleRate / decimate;
  const winLen = Math.round(effRate * 0.04); // 40ms 窓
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
