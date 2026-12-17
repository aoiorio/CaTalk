"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Gift, Trophy, type LucideIcon } from "lucide-react";

export type Toast = { id: number; icon: "quest" | "badge" | "xp"; title: string; sub?: string; Icon?: LucideIcon };

const TINT = { quest: "bg-[#d9efd9] text-[#4a8a52]", badge: "bg-butter/70 text-[#a8791a]", xp: "bg-salmon/30 text-salmon-deep" };

/** Small pop-ups at the top of the screen for quests and badges. */
export default function RewardToasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-20 mx-auto flex w-full max-w-md flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon = toast.Icon ?? (toast.icon === "badge" ? Trophy : Gift);
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
              className="surface flex w-full items-center gap-3 px-3 py-2.5 text-sm shadow-lg"
            >
              <span className={`grid size-9 shrink-0 place-items-center rounded-full ${TINT[toast.icon]}`}>
                <Icon className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="font-bold leading-tight">{toast.title}</p>
                {toast.sub && <p className="text-xs text-cocoa-soft">{toast.sub}</p>}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
