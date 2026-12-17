import { describe, expect, it } from "vitest";
import { planCatSpeak } from "./catVoice";

const kinds = (text: string, opts = {}) => planCatSpeak(text, opts).events.map((e) => e.kind);

describe("planCatSpeak: recognizing sounds", () => {
  it("maps words to sound kinds", () => {
    expect(kinds("Meow")).toEqual(["meow"]);
    expect(kinds("Mew")).toEqual(["mew"]);
    expect(kinds("Mrrow")).toEqual(["mrow"]);
    expect(kinds("Mrrp")).toEqual(["mrrp"]);
    expect(kinds("Prrrr")).toEqual(["purr"]);
    expect(kinds("Purrr")).toEqual(["purr"]);
    expect(kinds("Brrt")).toEqual(["trill"]);
    expect(kinds("Hsss")).toEqual(["hiss"]);
    expect(kinds("Nyaa")).toEqual(["meow"]);
  });

  it("splits hyphenated sounds and ignores empty input", () => {
    expect(kinds("Prrr-prrt!")).toEqual(["purr", "purr"]);
    expect(kinds("Mrrow-mrrow!")).toEqual(["mrow", "mrow"]);
    expect(planCatSpeak("")).toEqual({ events: [], totalSec: 0 });
    expect(planCatSpeak("   ").events).toEqual([]);
  });

  it("treats unknown words as a softer mew", () => {
    const [known] = planCatSpeak("Mew").events;
    const [unknown] = planCatSpeak("Banana").events;
    expect(unknown.kind).toBe("mew");
    expect(unknown.gain).toBeLessThan(known.gain);
  });
});

describe("planCatSpeak: expression", () => {
  it("holds stretched words longer", () => {
    const short = planCatSpeak("Mrow").events[0].duration;
    const long = planCatSpeak("Mrrrrrow").events[0].duration;
    expect(long).toBeGreaterThan(short);
  });

  it("uses punctuation for contour and loudness", () => {
    expect(planCatSpeak("Mrrow?").events[0].contour).toBe("up");
    expect(planCatSpeak("Mrrow.").events[0].contour).toBe("down");
    expect(planCatSpeak("Mrrow").events[0].contour).toBe("arch");
    const plain = planCatSpeak("Mew").events[0];
    const bang = planCatSpeak("Mew!").events[0];
    expect(bang.gain).toBeGreaterThan(plain.gain);
    expect(bang.duration).toBeLessThan(plain.duration);
    expect(planCatSpeak("Mew...").events[0].gain).toBeLessThan(plain.gain);
    expect(planCatSpeak("Mew~").events[0].duration).toBeGreaterThan(plain.duration);
  });

  it("makes ALL CAPS louder", () => {
    expect(planCatSpeak("MROW").events[0].gain).toBeGreaterThan(planCatSpeak("Mrow").events[0].gain);
  });

  it("leaves a longer pause after a sentence than within one", () => {
    const within = planCatSpeak("Mew mew").events;
    const sentence = planCatSpeak("Mew. Mew").events;
    const gapWithin = within[1].start - (within[0].start + within[0].duration);
    const gapSentence = sentence[1].start - (sentence[0].start + sentence[0].duration);
    expect(gapSentence).toBeGreaterThan(gapWithin);
  });

  it("keeps calls far enough apart to be heard as separate calls", () => {
    const e = planCatSpeak("Mew mew mew").events;
    for (let i = 1; i < e.length; i++) {
      expect(e[i].start - (e[i - 1].start + e[i - 1].duration)).toBeGreaterThanOrEqual(0.15);
    }
  });

  it("events never overlap and come in order", () => {
    const e = planCatSpeak("Mrrrow? Prrr-prrt! Mew mew~ Hsss... mrp.").events;
    for (let i = 1; i < e.length; i++) expect(e[i].start).toBeGreaterThanOrEqual(e[i - 1].start + e[i - 1].duration);
  });
});

describe("planCatSpeak: mood and limits", () => {
  it("bends pitch, speed and loudness by mood", () => {
    const happy = planCatSpeak("Mew", { mood: "happy" }).events[0];
    const sleepy = planCatSpeak("Mew", { mood: "sleepy" }).events[0];
    const playful = planCatSpeak("Mew", { mood: "playful" }).events[0];
    const annoyed = planCatSpeak("Mew", { mood: "annoyed" }).events[0];
    expect(sleepy.f0).toBeLessThan(happy.f0);
    expect(sleepy.duration).toBeGreaterThan(happy.duration);
    expect(sleepy.gain).toBeLessThan(happy.gain);
    expect(playful.f0).toBeGreaterThan(happy.f0);
    expect(playful.duration).toBeLessThan(happy.duration);
    expect(annoyed.rough).toBeGreaterThan(happy.rough);
  });

  it("scales pitch with the pitch option", () => {
    expect(planCatSpeak("Mew", { pitch: 0.5 }).events[0].f0).toBeLessThan(planCatSpeak("Mew").events[0].f0);
  });

  it("keeps fundamentals in a cat-like range", () => {
    for (const mood of ["happy", "sleepy", "hungry", "annoyed", "playful", "curious", "lonely", "proud"] as const) {
      for (const e of planCatSpeak("Meow mew mrow mrrp brrt Meow! Mew?", { mood }).events) {
        if (e.kind === "purr" || e.kind === "hiss") continue;
        expect(e.f0).toBeGreaterThan(300);
        expect(e.f0).toBeLessThan(1000);
      }
    }
  });

  it("caps the length of a phrase", () => {
    const plan = planCatSpeak("Mrrrrrrow ".repeat(200));
    expect(plan.events.length).toBeLessThanOrEqual(24);
    expect(plan.totalSec).toBeLessThan(40);
  });
});
