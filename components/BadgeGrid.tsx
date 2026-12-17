"use client";

import { Lock } from "lucide-react";
import { BADGES } from "@/lib/game/quests";
import { useLang } from "@/lib/i18n/useLang";
import { BADGE_ICON } from "@/lib/icons";
import type { SavedCat } from "@/lib/storage";

export default function BadgeGrid({ cat }: { cat: SavedCat }) {
  const { t } = useLang();
  const earned = BADGES.filter((b) => cat.badges[b.id]).length;
  return (
    <div>
      <p className="mb-3 text-xs text-cocoa-soft">{t("badge.count", { n: earned, total: BADGES.length })}</p>
      <div className="grid grid-cols-3 gap-3">
        {BADGES.map((b) => {
          const Icon = BADGE_ICON[b.id];
          const got = Boolean(cat.badges[b.id]);
          return (
            <div
              key={b.id}
              className={`surface flex flex-col items-center gap-2 px-2 py-4 text-center ${got ? "" : "opacity-60"}`}
              title={t(`badge.${b.id}.desc`)}
            >
              <span
                className={`relative grid size-12 place-items-center rounded-full ${
                  got ? "bg-gradient-to-br from-butter to-salmon text-white shadow-md" : "bg-milk text-cocoa-soft"
                }`}
              >
                <Icon className="size-6" />
                {!got && <Lock className="absolute -bottom-1 -right-1 size-4 rounded-full bg-white p-0.5 text-cocoa-soft" />}
              </span>
              <p className="text-xs font-bold leading-tight">{t(`badge.${b.id}.name`)}</p>
              <p className="text-[0.65rem] leading-snug text-cocoa-soft">{t(`badge.${b.id}.desc`)}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
