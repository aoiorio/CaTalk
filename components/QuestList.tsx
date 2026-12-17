"use client";

import { motion } from "framer-motion";
import { Check, Gift } from "lucide-react";
import { QUESTS, dailyFor } from "@/lib/game/quests";
import { useLang } from "@/lib/i18n/useLang";
import { QUEST_ICON } from "@/lib/icons";
import type { SavedCat } from "@/lib/storage";

/** Today's quests with progress. `compact` is the small version used on the home screen. */
export default function QuestList({ cat, compact = false }: { cat: SavedCat; compact?: boolean }) {
  const { t } = useLang();
  const daily = dailyFor(cat);
  const doneCount = daily.done.length;

  return (
    <div className="flex flex-col gap-2">
      {!compact && (
        <div className="flex items-center justify-between text-xs text-cocoa-soft">
          <span>{t("quest.title")}</span>
          <span>{doneCount}/{QUESTS.length}</span>
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {QUESTS.map((q) => {
          const Icon = QUEST_ICON[q.kind];
          const n = Math.min(daily.counts[q.kind], q.goal);
          const done = daily.done.includes(q.id);
          return (
            <li key={q.id} className={`flex items-center gap-3 ${compact ? "text-xs" : "surface px-3 py-3 text-sm"}`}>
              <span
                className={`grid shrink-0 place-items-center rounded-full ${compact ? "size-7" : "size-9"} ${
                  done ? "bg-[#d9efd9] text-[#4a8a52]" : "bg-milk text-cocoa-soft"
                }`}
              >
                {done ? <Check className={compact ? "size-4" : "size-5"} /> : <Icon className={compact ? "size-4" : "size-5"} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`leading-snug ${done ? "text-cocoa-soft line-through decoration-cocoa-soft/40" : "font-bold"}`}>
                  {t(`quest.${q.id}`)}
                </p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-milk">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-salmon to-salmon-deep"
                    initial={false}
                    animate={{ width: `${(n / q.goal) * 100}%` }}
                  />
                </div>
              </div>
              <span className="flex shrink-0 flex-col items-end text-[0.7rem] text-cocoa-soft">
                <span>{t("quest.progress", { n, goal: q.goal })}</span>
                <span className="mt-0.5 inline-flex items-center gap-0.5 font-bold text-salmon-deep">
                  <Gift className="size-3" />
                  {t("quest.reward", { n: q.xp })}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {!compact && doneCount === QUESTS.length && (
        <p className="text-center text-xs text-cocoa-soft">{t("quest.allDone")}</p>
      )}
    </div>
  );
}
