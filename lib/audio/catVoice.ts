import type { Speech } from "../schema";

/**
 * Synthesizes cat-like sounds for a cat-language string such as "Mrrrow? Prrr-prrt! Mew mew~".
 *
 * Two layers:
 *  - planCatSpeak(): pure. Turns the text into a list of sound events (kind, timing, pitch, loudness).
 *  - renderCatVoice() / playCatSpeak(): Web Audio. Turns the events into actual sound.
 *
 * The voice is synthesized, not sampled: a sawtooth "glottal" source shaped by two sweeping formant
 * filters (the "ee -> ow" of a meow), with a nasal "m" at the start, a little vibrato and breath noise.
 */

type Mood = Speech["mood"];

export type VoiceKind = "meow" | "mew" | "mrow" | "mrrp" | "purr" | "trill" | "hiss";
export type Contour = "arch" | "up" | "down";

export type VoiceEvent = {
  kind: VoiceKind;
  /** Seconds from the start of the phrase. */
  start: number;
  duration: number;
  /** Fundamental frequency in Hz (unused for purr and hiss). */
  f0: number;
  contour: Contour;
  /** 0..~1.3, before the master gain. */
  gain: number;
  /** 0..1: breathy, rough voice (grumpy). */
  rough: number;
};

export type VoicePlan = { events: VoiceEvent[]; totalSec: number };

export type PlanOptions = {
  mood?: Mood;
  /** Pitch multiplier for the whole phrase (e.g. 0.9 for a deeper cat). */
  pitch?: number;
};

const MAX_TOKENS = 24;
const MAX_SEC = 14;

const BASE_DURATION: Record<VoiceKind, number> = {
  meow: 0.62,
  mew: 0.34,
  mrow: 0.5,
  mrrp: 0.22,
  purr: 0.9,
  trill: 0.3,
  hiss: 0.45,
};

const BASE_F0: Record<VoiceKind, number> = {
  meow: 520,
  mew: 640,
  mrow: 440,
  mrrp: 560,
  trill: 700,
  purr: 0,
  hiss: 0,
};

/** How each mood bends the voice. */
const MOOD_SHAPE: Record<Mood, { pitch: number; speed: number; gain: number; rough: number }> = {
  happy: { pitch: 1.05, speed: 0.95, gain: 1, rough: 0 },
  sleepy: { pitch: 0.88, speed: 1.35, gain: 0.7, rough: 0 },
  hungry: { pitch: 1.0, speed: 1, gain: 1.15, rough: 0.1 },
  annoyed: { pitch: 0.85, speed: 1, gain: 1.1, rough: 0.35 },
  playful: { pitch: 1.2, speed: 0.8, gain: 1, rough: 0 },
  curious: { pitch: 1.1, speed: 1, gain: 0.95, rough: 0 },
  lonely: { pitch: 0.95, speed: 1.3, gain: 0.75, rough: 0 },
  proud: { pitch: 1.0, speed: 1.1, gain: 1.1, rough: 0 },
};

/** Works out what kind of sound a word is. Words we don't recognize become a soft "mew". */
function classify(core: string): { kind: VoiceKind; known: boolean } {
  const w = core.toLowerCase();
  if (/^(h+s{2,}t?|s{3,}t?|hs+t|f{2,}t)$/.test(w)) return { kind: "hiss", known: true };
  if (/^(b+r{2,}[tp]?|t+r{2,}|chirp+|chirrup|trill+)$/.test(w)) return { kind: "trill", known: true };
  if (/^(p+u?r{2,}t?|g+r{2,}|pr+t?|r{3,})$/.test(w)) return { kind: "purr", known: true };
  if (/^m+r*p$/.test(w)) return { kind: "mrrp", known: true };
  if (/^m+r+o+w*$/.test(w)) return { kind: "mrow", known: true };
  if (/^m+e+w*$/.test(w) && !/o/.test(w)) return { kind: "mew", known: true };
  if (/^(m+i*e*o+w+|m+i*a+o*w*|n+y?a+n*)$/.test(w)) return { kind: "meow", known: true };
  if (/^m/.test(w)) return { kind: "meow", known: true };
  return { kind: "mew", known: false };
}

/** Longest run of one repeated letter: "Mrrrow" -> 3. Stretched words are held longer. */
function longestRun(s: string) {
  let best = 1;
  let run = 1;
  for (let i = 1; i < s.length; i++) {
    run = s[i].toLowerCase() === s[i - 1].toLowerCase() ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return s.length ? best : 0;
}

/** Tiny deterministic variation so repeated "mew mew" don't sound mechanical. */
function jitter(i: number) {
  return 1 + (((i * 2654435761) >>> 0) % 1000) / 1000 * 0.08 - 0.04;
}

export function planCatSpeak(text: string, options: PlanOptions = {}): VoicePlan {
  const shape = MOOD_SHAPE[options.mood ?? "happy"];
  const pitch = options.pitch ?? 1;
  const events: VoiceEvent[] = [];

  const tokens = text.split(/\s+/).filter(Boolean).slice(0, MAX_TOKENS);
  let t = 0.05;
  let index = 0;

  for (const token of tokens) {
    const parts = token.split("-");
    for (let p = 0; p < parts.length; p++) {
      const m = parts[p].match(/^([A-Za-z']*)([~!?.,*…♪]*)$/);
      const lastPart = p === parts.length - 1;
      if (!m) continue;
      const [, core, punct] = m;

      // A lone "..." is a pause
      if (!core) {
        if (punct) t += 0.3 * shape.speed;
        continue;
      }

      const { kind, known } = classify(core);
      const stretch = Math.min(2.2, 1 + 0.15 * (longestRun(core) - 1));
      const question = punct.includes("?");
      const bang = punct.includes("!");
      const ellipsis = punct.includes("...") || punct.includes("…");
      const fall = punct.includes(".") && !ellipsis;

      let duration = BASE_DURATION[kind] * stretch * shape.speed;
      if (punct.includes("~")) duration += 0.25;
      if (bang) duration *= 0.85;

      let gain = 0.8 * shape.gain;
      if (bang) gain *= 1.2;
      if (core.length >= 3 && core === core.toUpperCase()) gain *= 1.3;
      if (ellipsis) gain *= 0.7;
      if (!known) gain *= 0.8;

      events.push({
        kind,
        start: t,
        duration,
        f0: BASE_F0[kind] * shape.pitch * pitch * jitter(index) * (bang ? 1.08 : 1),
        contour: question ? "up" : fall || ellipsis ? "down" : "arch",
        gain,
        rough: Math.min(1, shape.rough + (bang ? 0.1 : 0)),
      });
      index++;

      // Pause after the sound
      let gap = 0.2;
      if (!lastPart) gap = 0.05;
      else if (ellipsis) gap = 0.45;
      else if (/[.!?]/.test(punct)) gap = 0.32;
      else if (punct.includes(",")) gap = 0.25;
      t += duration + gap * shape.speed;

      if (t > MAX_SEC) return { events, totalSec: t };
    }
  }
  return { events, totalSec: events.length ? t : 0 };
}

// ---------------------------------------------------------------------------------------------
// Web Audio rendering
// ---------------------------------------------------------------------------------------------

type Vowel = { f1: [number, number, number]; f2: [number, number, number]; nasal: number };

/** Formant paths (start, middle, end) for each kind of meow. "nasal" is the share spent on the "m". */
const VOWELS: Record<"meow" | "mew" | "mrow" | "mrrp", Vowel> = {
  meow: { f1: [350, 600, 780], f2: [2300, 1900, 1200], nasal: 0.18 },
  mew: { f1: [380, 480, 420], f2: [2400, 2200, 2200], nasal: 0.2 },
  mrow: { f1: [450, 650, 700], f2: [1500, 1200, 1000], nasal: 0.12 },
  mrrp: { f1: [550, 650, 600], f2: [1700, 1600, 1500], nasal: 0 },
};

export type VoiceHandle = {
  /** Time (on the context's clock) when the last sound ends. */
  endTime: number;
  stop: () => void;
};

type Source = OscillatorNode | AudioBufferSourceNode;

function noiseBuffer(ctx: BaseAudioContext, seconds = 2) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function contourEnd(contour: Contour) {
  return contour === "up" ? 1.3 : contour === "down" ? 0.65 : 0.75;
}

/** Schedules every event of a plan on the given context. Works with both live and offline contexts. */
export function renderCatVoice(
  ctx: BaseAudioContext,
  plan: VoicePlan,
  startAt: number,
  destination: AudioNode = ctx.destination,
): VoiceHandle {
  const sources: Source[] = [];
  const noise = noiseBuffer(ctx);

  const master = ctx.createGain();
  master.gain.value = 1.6; // phone speakers are weak and the raw voice is quiet, so this is deliberately loud
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -8; // act as a limiter near the top instead of squashing everything
  comp.knee.value = 6;
  comp.ratio.value = 12;
  master.connect(comp);
  comp.connect(destination);

  const track = <T extends Source>(s: T) => {
    sources.push(s);
    return s;
  };
  const noiseSource = () => {
    const n = track(ctx.createBufferSource());
    n.buffer = noise;
    n.loop = true;
    return n;
  };
  /** Gain envelope: quick attack, hold, fade out. */
  const envelope = (t0: number, d: number, peak: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.04, d * 0.3));
    g.gain.setValueAtTime(peak, t0 + d * 0.7);
    g.gain.linearRampToValueAtTime(0, t0 + d);
    return g;
  };

  let end = startAt;

  for (const ev of plan.events) {
    const t0 = startAt + ev.start;
    const d = ev.duration;
    end = Math.max(end, t0 + d + 0.06);

    if (ev.kind === "hiss") {
      const n = noiseSource();
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 3500;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 6500;
      bp.Q.value = 0.8;
      const env = envelope(t0, d, 0.45 * ev.gain);
      n.connect(hp).connect(bp).connect(env).connect(master);
      n.start(t0);
      n.stop(t0 + d + 0.05);
      continue;
    }

    if (ev.kind === "purr") {
      // Low rumble from filtered noise whose loudness pulses about 25 times a second
      const n = noiseSource();
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 280;
      lp.Q.value = 1.2;
      const pulse = ctx.createGain();
      pulse.gain.value = 0.5;
      const lfo = track(ctx.createOscillator());
      lfo.type = "sawtooth";
      lfo.frequency.value = 25;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.5;
      lfo.connect(lfoDepth).connect(pulse.gain);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t0);
      env.gain.linearRampToValueAtTime(2.2 * ev.gain, t0 + Math.min(0.15, d * 0.3));
      env.gain.setValueAtTime(2.2 * ev.gain, t0 + d * 0.7);
      env.gain.linearRampToValueAtTime(0, t0 + d);
      n.connect(lp).connect(pulse).connect(env).connect(master);
      n.start(t0);
      lfo.start(t0);
      n.stop(t0 + d + 0.05);
      lfo.stop(t0 + d + 0.05);
      continue;
    }

    // --- Voiced sounds (meow family and trill): a glottal source shaped by formants ---
    const osc = track(ctx.createOscillator());
    osc.type = "sawtooth";
    const f0 = ev.f0;
    const f = osc.frequency;
    if (ev.kind === "trill") {
      f.setValueAtTime(f0 * 0.8, t0);
      f.linearRampToValueAtTime(f0 * 1.5, t0 + d);
    } else {
      f.setValueAtTime(f0 * 0.9, t0);
      f.linearRampToValueAtTime(f0 * 1.12, t0 + d * 0.3);
      f.linearRampToValueAtTime(f0 * contourEnd(ev.contour), t0 + d);
    }

    // Vibrato
    const vib = track(ctx.createOscillator());
    vib.frequency.value = 5.5;
    const vibDepth = ctx.createGain();
    vibDepth.gain.value = f0 * 0.015;
    vib.connect(vibDepth).connect(osc.frequency);

    const out = envelope(t0, d, 0.5 * ev.gain);
    if (ev.kind === "trill") {
      // Fast amplitude flutter gives the "brrt" roll
      const flutter = track(ctx.createOscillator());
      flutter.frequency.value = 30;
      const flutterDepth = ctx.createGain();
      flutterDepth.gain.value = 0.35;
      flutter.connect(flutterDepth).connect(out.gain);
      flutter.start(t0);
      flutter.stop(t0 + d + 0.05);
    }

    const vowel = VOWELS[ev.kind === "trill" ? "mrrp" : ev.kind];
    const nasal = ctx.createBiquadFilter(); // closes the sound down for the "m"
    nasal.type = "lowpass";
    if (vowel.nasal > 0) {
      nasal.frequency.setValueAtTime(450, t0);
      nasal.frequency.exponentialRampToValueAtTime(9000, t0 + d * vowel.nasal + 0.02);
    } else {
      nasal.frequency.value = 9000;
    }

    const formant = (freqs: [number, number, number], q: number, level: number) => {
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = q * (1 - ev.rough * 0.5);
      bp.frequency.setValueAtTime(freqs[0], t0);
      bp.frequency.linearRampToValueAtTime(freqs[1], t0 + d * 0.5);
      bp.frequency.linearRampToValueAtTime(freqs[2], t0 + d);
      const g = ctx.createGain();
      g.gain.value = level;
      nasal.connect(bp).connect(g).connect(out);
    };
    formant(vowel.f1, 6, 1);
    formant(vowel.f2, 9, 0.6);
    osc.connect(nasal);

    // Breath noise, rougher when grumpy
    const n = noiseSource();
    const nbp = ctx.createBiquadFilter();
    nbp.type = "bandpass";
    nbp.frequency.value = 2200;
    nbp.Q.value = 0.8;
    const nGain = ctx.createGain();
    nGain.gain.value = 0.03 + ev.rough * 0.12;
    n.connect(nbp).connect(nGain).connect(out);

    out.connect(master);
    osc.start(t0);
    vib.start(t0);
    n.start(t0);
    osc.stop(t0 + d + 0.05);
    vib.stop(t0 + d + 0.05);
    n.stop(t0 + d + 0.05);
  }

  return {
    endTime: end,
    stop() {
      for (const s of sources) {
        try {
          s.stop();
        } catch {
          /* already stopped */
        }
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Playback in the browser
// ---------------------------------------------------------------------------------------------

let sharedCtx: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  sharedCtx ??= new Ctor();
  return sharedCtx;
}

/**
 * Call this from inside a click/tap handler. Browsers (Safari especially) only allow audio to start
 * after a user gesture, and our reply arrives later, after a network request.
 */
export function primeAudio() {
  const ctx = audioContext();
  if (!ctx) return;
  try {
    // iOS 17+: let Web Audio play even when the silent (ringer) switch is on
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback";
  } catch {
    /* not supported */
  }
  // iOS can report "interrupted" as well as "suspended", so resume anything that isn't running
  if (ctx.state !== "running") ctx.resume().catch(() => {});
  try {
    // Phones only fully unlock audio once a sound has been started inside the gesture: play a silent blip
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    /* ignore */
  }
}

export type Playback = { done: Promise<void>; stop: () => void };

export function playCatSpeak(text: string, options: PlanOptions = {}): Playback {
  const ctx = audioContext();
  const plan = planCatSpeak(text, options);
  if (!ctx || plan.events.length === 0) return { done: Promise.resolve(), stop() {} };

  let handle: VoiceHandle | null = null;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const done = new Promise<void>((resolve) => {
    const begin = async () => {
      try {
        // resume() can hang forever on phones when it isn't allowed, so don't wait for it for long
        if (ctx.state !== "running") await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 400))]);
      } catch {
        /* if resume is blocked, scheduling below is simply silent */
      }
      if (stopped) return resolve();
      handle = renderCatVoice(ctx, plan, ctx.currentTime + 0.05);
      timer = setTimeout(resolve, Math.max(0, (handle.endTime - ctx.currentTime) * 1000) + 50);
    };
    begin();
  });

  return {
    done,
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      handle?.stop();
    },
  };
}
