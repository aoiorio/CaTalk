"use client";

import { motion } from "framer-motion";
import { toysFor } from "@/lib/game/toys";
import { useLang } from "@/lib/i18n/useLang";
import { TOY_ICON } from "@/lib/icons";

/** The toys the cat has so far, lined up under the character. Grows as you translate. */
export default function ToyShelf({ tells }: { tells: number }) {
  const { t } = useLang();
  const owned = toysFor(tells);
  if (owned.length === 0) return null;
  return (
    <ul aria-label={t("toy.shelf")} className="surface flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5">
      {owned.map((toy, i) => {
        const Icon = TOY_ICON[toy.id];
        return (
          <motion.li
            key={toy.id}
            title={t(`toy.${toy.id}`)}
            initial={{ opacity: 0, scale: 0, rotate: -30 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 14, delay: i * 0.05 }}
            className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-butter/80 to-salmon/60 text-white"
          >
            <Icon aria-label={t(`toy.${toy.id}`)} className="size-4" />
          </motion.li>
        );
      })}
    </ul>
  );
}
