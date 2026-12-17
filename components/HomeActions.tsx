"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import PawIcon from "@/components/PawIcon";
import { currentStreak, levelFromXp, talkedToday } from "@/lib/game/bond";
import { parseCat, readRawCat, subscribeCat } from "@/lib/storage";

const PRIMARY =
  "flex w-full items-center justify-center gap-2 rounded-full bg-salmon-deep px-6 py-4 text-lg font-bold text-white shadow-[0_8px_20px_-8px_rgba(232,128,106,0.8)] transition active:scale-[0.98]";

/** Bottom of the home screen. If a cat is already saved, lets the player pick up where they left off. */
export default function HomeActions() {
  const raw = useSyncExternalStore(subscribeCat, readRawCat, () => undefined);
  const cat = useMemo(() => (raw === undefined ? undefined : parseCat(raw)), [raw]);

  if (!cat) {
    return (
      <div className="flex w-full flex-col items-center gap-3">
        <Link href="/meet" className={PRIMARY}>
          <PawIcon className="size-5" />
          Meet your cat
        </Link>
        <p className="text-xs text-cocoa-soft">* Cat translation is just for fun. Enjoy!</p>
      </div>
    );
  }

  const done = talkedToday(cat.bond);
  const streak = currentStreak(cat.bond);

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className="w-full rounded-2xl bg-white px-4 py-3 text-sm shadow-sm">
        <div className="flex items-center justify-between">
          <span className="font-bold">
            {cat.character.name} · Lv.{levelFromXp(cat.bond.xp)}
          </span>
          <span className="text-xs text-cocoa-soft">{streak}-day streak</span>
        </div>
        <p className="mt-1 text-xs text-cocoa-soft">
          {done ? "✓ Today's bonus collected" : "🎁 Chat once today to collect your daily bonus"}
        </p>
      </div>
      <Link href="/talk" className={PRIMARY}>
        <PawIcon className="size-5" />
        Talk to {cat.character.name}
      </Link>
      <div className="flex w-full gap-3">
        <Link href="/collection" className="flex-1 rounded-full bg-milk py-3 text-center text-sm font-bold">
          Collection
        </Link>
        <Link href="/meet" className="flex-1 rounded-full bg-milk py-3 text-center text-sm font-bold">
          Meet a new cat
        </Link>
      </div>
      <p className="text-xs text-cocoa-soft">* Cat translation is just for fun. Enjoy!</p>
    </div>
  );
}
