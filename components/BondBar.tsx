"use client";

import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { useLang } from "@/lib/i18n/useLang";
import { levelProgress } from "@/lib/game/bond";

type Props = { xp: number };

/** Bond level and the gauge toward the next level. */
export default function BondBar({ xp }: Props) {
  const p = levelProgress(xp);
  const { t } = useLang();
  return (
    <div className="flex w-full items-center gap-3" aria-label={t("bond.aria", { n: p.level })}>
      <span className="btn-primary inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold">
        <Heart className="size-3 fill-current" />
        Lv.{p.level}
      </span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/80 shadow-inner ring-1 ring-cocoa/5">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-salmon to-salmon-deep"
          initial={false}
          animate={{ width: `${Math.round(p.ratio * 100)}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
      </div>
      <span className="w-14 shrink-0 text-right text-[0.7rem] text-cocoa-soft">
        {p.max ? t("bond.max") : `${p.current}/${p.needed}`}
      </span>
    </div>
  );
}
