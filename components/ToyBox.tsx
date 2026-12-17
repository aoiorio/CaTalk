"use client";

import { Lock } from "lucide-react";
import { TOYS, nextToy, toysFor } from "@/lib/game/toys";
import { useLang } from "@/lib/i18n/useLang";
import { TOY_ICON } from "@/lib/icons";
import type { SavedCat } from "@/lib/storage";

/** Every toy the cat can earn from translating. Owned toys are in colour, the rest are locked. */
export default function ToyBox({ cat }: { cat: SavedCat }) {
  const { t } = useLang();
  const tells = cat.stats.tells;
  const next = nextToy(tells);
  return (
    <div>
      <p className="mb-1 text-xs text-cocoa-soft">{t("toy.count", { n: toysFor(tells).length, total: TOYS.length })}</p>
      <p className="mb-3 text-xs text-cocoa-soft">{next ? t("toy.next", { n: next.remaining }) : t("toy.allDone")}</p>
      <div className="grid grid-cols-4 gap-3">
        {TOYS.map((toy) => {
          const Icon = TOY_ICON[toy.id];
          const got = tells >= toy.at;
          return (
            <div
              key={toy.id}
              className={`surface flex flex-col items-center gap-1.5 px-1 py-3 text-center ${got ? "" : "opacity-60"}`}
            >
              <span
                className={`relative grid size-11 place-items-center rounded-full ${
                  got ? "bg-gradient-to-br from-butter to-salmon text-white shadow-md" : "bg-milk text-cocoa-soft"
                }`}
              >
                <Icon className="size-5" />
                {!got && <Lock className="absolute -bottom-1 -right-1 size-4 rounded-full bg-white p-0.5 text-cocoa-soft" />}
              </span>
              <p className="text-[0.65rem] font-bold leading-tight">{t(`toy.${toy.id}`)}</p>
              <p className="text-[0.6rem] leading-tight text-cocoa-soft">{t("toy.at", { n: toy.at })}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
