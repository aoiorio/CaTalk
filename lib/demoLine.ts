import type { VoiceFeatures } from "./audio/features";
import type { Lang } from "./i18n/lang";
import type { Character, Speech } from "./schema";

/** Rule-based demo lines for when no AI is available (picked roughly from the voice features). */
export function demoSpeech(c: Character, f: VoiceFeatures, lang: Lang = "en"): Speech {
  const ja = lang === "ja";
  if (f.burstCount >= 3) {
    return ja
      ? { line: "ねえねえ、聞いてる?ちゃんと聞いてほしいにゃ!", mood: "lonely", meaning: "かまってほしい!" }
      : { line: "Hey, hey, are you listening? I really need you to listen!", mood: "lonely", meaning: "Pay attention to me!" };
  }
  if (f.contour === "rising") {
    return ja
      ? { line: "いま呼んだ?…なでてもいいんだよ。", mood: "curious", meaning: "なでて?" }
      : { line: "Did you just call me? ...You may pet me, you know.", mood: "curious", meaning: "Pet me?" };
  }
  if (f.loudness === "loud" || f.pitchBand === "low") {
    return ja
      ? { line: "あのう、そろそろごはんの時間だと思うにゃ?", mood: "hungry", meaning: "ごはんはまだ?" }
      : { line: "Excuse me, but I'm fairly sure it's dinnertime?", mood: "hungry", meaning: "Where's my dinner?" };
  }
  return ja
    ? { line: `…${c.catchphrase}。`, mood: "happy", meaning: "まんぞく" }
    : { line: `...${c.catchphrase}.`, mood: "happy", meaning: "I'm content" };
}
