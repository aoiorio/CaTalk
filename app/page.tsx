"use client";

import { Fish, Heart, Sparkles } from "lucide-react";
import HomeActions from "@/components/HomeActions";
import LangSwitch from "@/components/LangSwitch";
import PawIcon from "@/components/PawIcon";
import { useLang } from "@/lib/i18n/useLang";

export default function Home() {
  const { t } = useLang();
  return (
    <main className="relative flex flex-1 flex-col items-center justify-between px-6 pb-10 pt-14">
      {/* Soft background blur */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-gradient-to-b from-milk to-transparent"
      />
      <LangSwitch className="absolute right-4 top-4" />

      <header className="text-center">
        <p className="text-sm tracking-[0.3em] text-cocoa-soft">CaTalk</p>
        <h1 className="mt-3 text-[1.7rem] font-bold leading-snug">
          {t("home.title1")}
          <br />
          {t("home.title2")}
        </h1>
      </header>

      <section className="my-10 flex flex-col items-center gap-6">
        <div className="animate-breathe relative grid size-48 place-items-center rounded-full bg-gradient-to-br from-milk via-white to-butter/60 shadow-[0_24px_50px_-24px_rgba(232,128,106,0.7)] ring-8 ring-white/60">
          <PawIcon className="size-24 text-salmon" />
          <span className="surface absolute -right-3 top-5 rounded-bl-sm bg-white px-3 py-1.5 text-sm font-bold">
            {t("home.bubble")}
          </span>
          <Heart aria-hidden className="absolute -left-2 top-10 size-6 fill-salmon/70 text-salmon/70" />
          <Fish aria-hidden className="absolute -bottom-1 left-6 size-6 text-butter" />
          <Sparkles aria-hidden className="absolute -bottom-2 right-8 size-5 text-salmon" />
        </div>
        <p className="max-w-[18rem] text-center text-sm leading-relaxed text-cocoa-soft">
          {t("home.blurb1")}
          <br />
          {t("home.blurb2")}
        </p>
      </section>

      <HomeActions />
    </main>
  );
}
