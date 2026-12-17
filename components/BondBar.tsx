"use client";

import { motion } from "framer-motion";
import { levelProgress } from "@/lib/game/bond";

type Props = { xp: number };

/** Bond level and the gauge toward the next level. */
export default function BondBar({ xp }: Props) {
  const p = levelProgress(xp);
  return (
    <div className="flex w-full items-center gap-3" aria-label={`Bond level ${p.level}`}>
      <span className="shrink-0 rounded-full bg-salmon-deep px-2.5 py-0.5 text-xs font-bold text-white">
        Lv.{p.level}
      </span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-milk">
        <motion.div
          className="h-full rounded-full bg-salmon"
          initial={false}
          animate={{ width: `${Math.round(p.ratio * 100)}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
      </div>
      <span className="w-14 shrink-0 text-right text-[0.7rem] text-cocoa-soft">
        {p.max ? "MAX" : `${p.current}/${p.needed}`}
      </span>
    </div>
  );
}
