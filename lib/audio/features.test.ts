import { describe, expect, it } from "vitest";
import { extractFeatures } from "./features";

const SR = 44100;

/** Builds a synthetic waveform with a sine wave of frequency freq(t) in the given time ranges (seconds). */
function synth(
  totalSec: number,
  segments: { from: number; to: number; amp: number; freq: (t: number) => number }[],
) {
  const out = new Float32Array(Math.round(totalSec * SR));
  for (const s of segments) {
    let phase = 0;
    for (let i = Math.round(s.from * SR); i < Math.min(out.length, Math.round(s.to * SR)); i++) {
      const t = (i / SR - s.from) / (s.to - s.from);
      phase += (2 * Math.PI * s.freq(t)) / SR;
      out[i] += s.amp * Math.sin(phase);
    }
  }
  return out;
}

describe("extractFeatures", () => {
  it("silence is reported as silent", () => {
    const f = extractFeatures(new Float32Array(SR * 2), SR);
    expect(f.silent).toBe(true);
    expect(f.burstCount).toBe(0);
    expect(f.pitchHz).toBeNull();
  });

  it("faint noise alone is reported as silent", () => {
    const noise = new Float32Array(SR * 2).map(() => (Math.random() - 0.5) * 0.01);
    expect(extractFeatures(noise, SR).silent).toBe(true);
  });

  it("a single call: detects its length, count and pitch", () => {
    const f = extractFeatures(synth(3, [{ from: 0.5, to: 1.5, amp: 0.3, freq: () => 500 }]), SR);
    expect(f.silent).toBe(false);
    expect(f.burstCount).toBe(1);
    expect(f.longestBurstSec).toBeGreaterThan(0.8);
    expect(f.longestBurstSec).toBeLessThan(1.2);
    expect(f.pitchHz).toBeGreaterThan(470);
    expect(f.pitchHz).toBeLessThan(530);
    expect(f.pitchBand).toBe("mid");
    expect(f.contour).toBe("flat");
  });

  it("counts calls separated by gaps individually", () => {
    const f = extractFeatures(
      synth(4, [
        { from: 0.2, to: 0.6, amp: 0.3, freq: () => 700 },
        { from: 1.4, to: 1.8, amp: 0.3, freq: () => 700 },
        { from: 2.6, to: 3.0, amp: 0.3, freq: () => 700 },
      ]),
      SR,
    );
    expect(f.burstCount).toBe(3);
    expect(f.pitchBand).toBe("high");
  });

  it("a short gap is treated as one call", () => {
    const f = extractFeatures(
      synth(2, [
        { from: 0.2, to: 0.6, amp: 0.3, freq: () => 400 },
        { from: 0.7, to: 1.1, amp: 0.3, freq: () => 400 },
      ]),
      SR,
    );
    expect(f.burstCount).toBe(1);
  });

  it("tells rising from falling pitch", () => {
    const up = extractFeatures(
      synth(2, [{ from: 0.2, to: 1.4, amp: 0.3, freq: (t) => 400 + 300 * t }]),
      SR,
    );
    const down = extractFeatures(
      synth(2, [{ from: 0.2, to: 1.4, amp: 0.3, freq: (t) => 700 - 300 * t }]),
      SR,
    );
    expect(up.contour).toBe("rising");
    expect(down.contour).toBe("falling");
  });

  it("classifies loudness as quiet / loud", () => {
    const quiet = extractFeatures(synth(2, [{ from: 0.2, to: 1, amp: 0.04, freq: () => 500 }]), SR);
    const loud = extractFeatures(synth(2, [{ from: 0.2, to: 1, amp: 0.8, freq: () => 500 }]), SR);
    expect(quiet.loudness).toBe("quiet");
    expect(loud.loudness).toBe("loud");
  });

  it("a noise that is too short is not counted as a call", () => {
    const f = extractFeatures(synth(2, [{ from: 0.5, to: 0.54, amp: 0.5, freq: () => 500 }]), SR);
    expect(f.silent).toBe(true);
  });

  it("a quiet phone-level call over a little background noise still counts", () => {
    const call = synth(3, [{ from: 0.5, to: 1.3, amp: 0.02, freq: () => 600 }]);
    const noisy = call.map((v) => v + (Math.random() - 0.5) * 0.004);
    const f = extractFeatures(noisy, SR);
    expect(f.silent).toBe(false);
    expect(f.burstCount).toBe(1);
  });

  it("steady background hum with no call is silent", () => {
    const hum = synth(3, [{ from: 0, to: 3, amp: 0.02, freq: () => 120 }]);
    expect(extractFeatures(hum, SR).silent).toBe(true);
  });
});
