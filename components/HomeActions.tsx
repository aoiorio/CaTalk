"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { BookHeart, Camera, CalendarCheck, Gift } from "lucide-react";
import PawIcon from "@/components/PawIcon";
import QuestList from "@/components/QuestList";
import { currentStreak, levelFromXp, talkedToday } from "@/lib/game/bond";
import { useLang } from "@/lib/i18n/useLang";
import { parseCat, readRawCat, subscribeCat } from "@/lib/storage";

const PRIMARY = "btn-primary flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-lg font-bold";

/** Bottom of the home screen. If a cat is already saved, lets the player pick up where they left off. */
export default function HomeActions() {
  const raw = useSyncExternalStore(subscribeCat, readRawCat, () => undefined);
  const { t } = useLang();
  const cat = useMemo(() => (raw === undefined ? undefined : parseCat(raw)), [raw]);

  if (!cat) {
    return (
      <div className="flex w-full flex-col items-center gap-3">
        <Link href="/meet" className={PRIMARY}>
          <Camera className="size-5" />
          {t("common.meetYourCat")}
        </Link>
        <p className="text-xs text-cocoa-soft">{t("common.disclaimer")}</p>
      </div>
    );
  }

  const done = talkedToday(cat.bond);
  const streak = currentStreak(cat.bond);

  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="surface w-full px-4 py-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="font-bold">
            {cat.character.name} · Lv.{levelFromXp(cat.bond.xp)}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-cocoa-soft">
            <CalendarCheck className="size-3.5" />
            {t("common.streak", { n: streak })}
          </span>
        </div>
        <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-cocoa-soft">
          <Gift className="size-3.5 text-salmon-deep" />
          {done ? t("home.bonusDone") : t("home.bonusTodo")}
        </p>
        <div className="mt-3 border-t border-cocoa/5 pt-3">
          <p className="mb-2 text-xs font-bold text-cocoa-soft">{t("quest.title")}</p>
          <QuestList cat={cat} compact />
        </div>
      </div>
      <div className="flex w-full items-center gap-3">
        <Link href="/talk" className={PRIMARY}>
          <PawIcon className="size-5" />
          {t("common.talkTo", { name: cat.character.name })}
        </Link>
        <Link href="/collection" aria-label={t("common.collection")} title={t("common.collection")} className="btn-soft grid size-14 shrink-0 place-items-center rounded-full text-salmon-deep">
          <BookHeart className="size-6" />
        </Link>
      </div>
      <Link href="/meet" className="inline-flex items-center gap-1.5 text-xs text-cocoa-soft underline underline-offset-4">
        <Camera className="size-3.5" />
        {t("home.meetNew")}
      </Link>
      <p className="text-xs text-cocoa-soft">{t("common.disclaimer")}</p>
    </div>
  );
}
