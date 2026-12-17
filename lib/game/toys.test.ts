import { describe, expect, it } from "vitest";
import { MOCK_CHARACTER } from "../mock";
import { newCat } from "../storage";
import { TOYS, newToys, nextToy, toysFor } from "./toys";
import { trackEvent } from "./quests";

describe("toys", () => {
  it("you get more toys the more you translate", () => {
    expect(toysFor(0)).toHaveLength(0);
    expect(toysFor(1).map((t) => t.id)).toEqual(["yarn"]);
    expect(toysFor(10)).toHaveLength(4);
    expect(toysFor(999)).toHaveLength(TOYS.length);
  });

  it("thresholds are strictly increasing", () => {
    for (let i = 1; i < TOYS.length; i++) expect(TOYS[i].at).toBeGreaterThan(TOYS[i - 1].at);
  });

  it("reports the next toy and what is newly earned", () => {
    expect(nextToy(0)).toMatchObject({ remaining: 1, toy: { id: "yarn" } });
    expect(nextToy(4)).toMatchObject({ remaining: 2, toy: { id: "feather" } });
    expect(nextToy(40)).toBeNull();
    expect(newToys(2, 3).map((t) => t.id)).toEqual(["mouse"]);
    expect(newToys(3, 3)).toEqual([]);
  });

  it("translating grants toys through trackEvent; other actions don't", () => {
    let cat = newCat(MOCK_CHARACTER, null);
    const first = trackEvent(cat, "tell");
    expect(first.result.toys).toEqual(["yarn"]);
    cat = first.cat;
    expect(trackEvent(cat, "tell").result.toys).toEqual([]);
    expect(trackEvent(cat, "talk").result.toys).toEqual([]);
    for (let i = 0; i < 2; i++) cat = trackEvent(cat, "tell").cat;
    expect(cat.stats.tells).toBe(3);
  });
});
