import { describe, expect, it } from "vitest";
import { extractFeatures } from "./features";

const SR = 44100;

/** 指定の区間(秒)に、周波数が freq(t) の正弦波を入れた合成波形をつくる */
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
  it("無音は silent になる", () => {
    const f = extractFeatures(new Float32Array(SR * 2), SR);
    expect(f.silent).toBe(true);
    expect(f.burstCount).toBe(0);
    expect(f.pitchHz).toBeNull();
  });

  it("小さな雑音だけなら silent になる", () => {
    const noise = new Float32Array(SR * 2).map(() => (Math.random() - 0.5) * 0.01);
    expect(extractFeatures(noise, SR).silent).toBe(true);
  });

  it("一回の鳴き声: 長さ・回数・高さを検出する", () => {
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

  it("間隔を空けた鳴き声を別々に数える", () => {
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

  it("短い途切れは一回の鳴き声として扱う", () => {
    const f = extractFeatures(
      synth(2, [
        { from: 0.2, to: 0.6, amp: 0.3, freq: () => 400 },
        { from: 0.7, to: 1.1, amp: 0.3, freq: () => 400 },
      ]),
      SR,
    );
    expect(f.burstCount).toBe(1);
  });

  it("上がっていく声と下がっていく声を見分ける", () => {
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

  it("音量を quiet / loud に分類する", () => {
    const quiet = extractFeatures(synth(2, [{ from: 0.2, to: 1, amp: 0.04, freq: () => 500 }]), SR);
    const loud = extractFeatures(synth(2, [{ from: 0.2, to: 1, amp: 0.8, freq: () => 500 }]), SR);
    expect(quiet.loudness).toBe("quiet");
    expect(loud.loudness).toBe("loud");
  });

  it("短すぎる物音は鳴き声に数えない", () => {
    const f = extractFeatures(synth(2, [{ from: 0.5, to: 0.54, amp: 0.5, freq: () => 500 }]), SR);
    expect(f.silent).toBe(true);
  });
});
