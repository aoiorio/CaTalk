import type { VoiceFeatures } from "./audio/features";
import type { Character, Speech } from "./schema";

/** Rule-based demo lines for when no AI is available (picked roughly from the voice features). */
export function demoSpeech(c: Character, f: VoiceFeatures): Speech {
  if (f.burstCount >= 3) {
    return { line: "Hey, hey, are you listening? I really need you to listen!", mood: "lonely", meaning: "Pay attention to me!" };
  }
  if (f.contour === "rising") {
    return { line: "Did you just call me? ...You may pet me, you know.", mood: "curious", meaning: "Pet me?" };
  }
  if (f.loudness === "loud" || f.pitchBand === "low") {
    return { line: "Excuse me, but I'm fairly sure it's dinnertime?", mood: "hungry", meaning: "Where's my dinner?" };
  }
  return { line: `...${c.catchphrase}.`, mood: "happy", meaning: "I'm content" };
}
