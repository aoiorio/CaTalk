"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import PawIcon from "@/components/PawIcon";
import { currentStreak, levelFromXp, talkedToday } from "@/lib/game/bond";
import { parseCat, readRawCat, subscribeCat } from "@/lib/storage";

const PRIMARY =
  "flex w-full items-center justify-center gap-2 rounded-full bg-salmon-deep px-6 py-4 text-lg font-bold text-white shadow-[0_8px_20px_-8px_rgba(232,128,106,0.8)] transition active:scale-[0.98]";

/** ホーム下部。保存済みの子がいれば、続きから遊べるようにする */
export default function HomeActions() {
  const raw = useSyncExternalStore(subscribeCat, readRawCat, () => undefined);
  const cat = useMemo(() => (raw === undefined ? undefined : parseCat(raw)), [raw]);

  if (!cat) {
    return (
      <div className="flex w-full flex-col items-center gap-3">
        <Link href="/meet" className={PRIMARY}>
          <PawIcon className="size-5" />
          うちの子に会う
        </Link>
        <p className="text-xs text-cocoa-soft">※ 猫語の翻訳はエンタメです。楽しんでね。</p>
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
            {cat.character.name} ・ Lv.{levelFromXp(cat.bond.xp)}
          </span>
          <span className="text-xs text-cocoa-soft">連続 {streak} 日</span>
        </div>
        <p className="mt-1 text-xs text-cocoa-soft">
          {done ? "✓ 今日のボーナスはもらったよ" : "🎁 今日のはじめての会話でボーナスがもらえるよ"}
        </p>
      </div>
      <Link href="/talk" className={PRIMARY}>
        <PawIcon className="size-5" />
        {cat.character.name}と話す
      </Link>
      <div className="flex w-full gap-3">
        <Link href="/collection" className="flex-1 rounded-full bg-milk py-3 text-center text-sm font-bold">
          ずかん
        </Link>
        <Link href="/meet" className="flex-1 rounded-full bg-milk py-3 text-center text-sm font-bold">
          新しい子に会う
        </Link>
      </div>
      <p className="text-xs text-cocoa-soft">※ 猫語の翻訳はエンタメです。楽しんでね。</p>
    </div>
  );
}
