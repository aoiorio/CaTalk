import type { VoiceFeatures } from "./audio/features";
import type { Character, Speech } from "./schema";

/** AIにつながらないときの、ルールベースのデモ用セリフ(特徴量に沿ってざっくり選ぶ) */
export function demoSpeech(c: Character, f: VoiceFeatures): Speech {
  const me = c.firstPerson;
  if (f.burstCount >= 3) {
    return { line: `ねえねえ、${me}の話、聞いてる? ちゃんと聞いてほしいな。`, mood: "lonely", meaning: "かまってほしい!" };
  }
  if (f.contour === "rising") {
    return { line: `ねえ、${me}のこと呼んだ? ……なでてくれてもいいよ。`, mood: "curious", meaning: "なでて?" };
  }
  if (f.loudness === "loud" || f.pitchBand === "low") {
    return { line: `ちょっと、${me}はごはんの時間だと思うんだけど?`, mood: "hungry", meaning: "ごはんまだ?" };
  }
  return { line: `……${c.catchphrase}。`, mood: "happy", meaning: "ごきげんだよ" };
}
