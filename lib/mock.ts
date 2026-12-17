import type { Character } from "./schema";

/** Demo character, so the app is playable even without an AI key or when a request fails. */
export const MOCK_CHARACTER: Character = {
  name: "Biscuit",
  catSummary: "A round, fluffy tabby with big yellow-green eyes.",
  personality: "Clingy, but a little shy",
  speechStyle: "Polite, but the ends of sentences get sleepy",
  quirk: "Says 'purr-haps' instead of 'perhaps'",
  catchphrase: "You may pet me",
  greeting: "Nice to meet you. I'm Biscuit. I'll be in your care from now on.",
  coatColor: "#c98b5a",
  secondaryColor: "#f3e6d3",
  eyeColor: "#8fb35a",
  outfitColor: "#f4a28c",
  pattern: "tabby",
  hairStyle: "bob",
};
