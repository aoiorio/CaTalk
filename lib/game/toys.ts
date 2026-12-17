/** Cat toys: the more messages you translate into cat language, the more toys the cat gets. */

export const TOYS = [
  { id: "yarn", at: 1 },
  { id: "mouse", at: 3 },
  { id: "feather", at: 6 },
  { id: "box", at: 10 },
  { id: "bell", at: 15 },
  { id: "fish", at: 22 },
  { id: "laser", at: 30 },
  { id: "tree", at: 40 },
] as const satisfies readonly { id: string; at: number }[];

export type ToyId = (typeof TOYS)[number]["id"];

/** Toys owned after this many translations. */
export const toysFor = (tells: number) => TOYS.filter((t) => tells >= t.at);

/** Toys newly earned going from one translation count to another. */
export const newToys = (fromTells: number, toTells: number) => TOYS.filter((t) => t.at > fromTells && t.at <= toTells);

/** The next toy to earn and how many translations away it is (null when all are owned). */
export function nextToy(tells: number) {
  const t = TOYS.find((x) => x.at > tells);
  return t ? { toy: t, remaining: t.at - tells } : null;
}
