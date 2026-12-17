"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, AudioLines, Volleyball, Lock, Shirt, Sparkles, Trophy, ListChecks, type LucideIcon } from "lucide-react";
import BadgeGrid from "@/components/BadgeGrid";
import BondBar from "@/components/BondBar";
import LangSwitch from "@/components/LangSwitch";
import { MoodBadge } from "@/components/MoodChip";
import NameEditor from "@/components/NameEditor";
import PawIcon from "@/components/PawIcon";
import QuestList from "@/components/QuestList";
import ToyBox from "@/components/ToyBox";
import VoiceDiary from "@/components/VoiceDiary";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import { currentStreak, levelFromXp } from "@/lib/game/bond";
import { equip } from "@/lib/game/progress";
import { BADGES, QUESTS, dailyFor } from "@/lib/game/quests";
import { BACKGROUNDS, UNLOCKS, isUnlocked, type AccessoryId, type BackgroundId } from "@/lib/game/unlocks";
import { formatDate } from "@/lib/formatDate";
import type { MessageKey } from "@/lib/i18n/messages";
import { useLang } from "@/lib/i18n/useLang";
import { MOODS } from "@/lib/schema";
import { parseCat, readRawCat, saveCat, subscribeCat } from "@/lib/storage";

type Tab = "cards" | "meows" | "toys" | "quests" | "badges" | "style";

const TABS: { id: Tab; Icon: LucideIcon; label: MessageKey }[] = [
  { id: "cards", Icon: Sparkles, label: "col.tabCards" },
  { id: "meows", Icon: AudioLines, label: "col.tabMeows" },
  { id: "toys", Icon: Volleyball, label: "col.tabToys" },
  { id: "quests", Icon: ListChecks, label: "col.tabQuests" },
  { id: "badges", Icon: Trophy, label: "col.tabBadges" },
  { id: "style", Icon: Shirt, label: "col.tabStyle" },
];

export default function CollectionPage() {
  const { t } = useLang();
  const raw = useSyncExternalStore(subscribeCat, readRawCat, () => undefined);
  const cat = useMemo(() => (raw === undefined ? undefined : parseCat(raw)), [raw]);
  const [tab, setTab] = useState<Tab>("cards");

  if (cat === undefined) return <main className="flex-1" />;

  if (cat === null) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <PawIcon className="size-16 text-salmon" />
        <p className="whitespace-pre-line leading-relaxed">{t("col.empty")}</p>
        <Link href="/meet" className="btn-primary rounded-full px-8 py-4 font-bold">
          {t("common.meetYourCat")}
        </Link>
      </main>
    );
  }

  const level = levelFromXp(cat.bond.xp);
  const streak = currentStreak(cat.bond);
  const found = MOODS.filter((m) => cat.moods[m]).length;
  const earned = BADGES.filter((b) => cat.badges[b.id]).length;
  const questsDone = dailyFor(cat).done.length;

  const setAccessory = (id: AccessoryId) => saveCat(equip(cat, { accessory: id }));
  const setBackground = (id: BackgroundId) => saveCat(equip(cat, { background: id }));

  const stat = (value: string | number, label: string) => (
    <div className="surface flex-1 px-2 py-2.5 text-center">
      <p className="text-lg font-bold leading-none">{value}</p>
      <p className="mt-1 text-[0.65rem] text-cocoa-soft">{label}</p>
    </div>
  );

  return (
    <main className="flex flex-1 flex-col gap-6 px-6 pb-12 pt-5">
      <header className="flex items-center justify-between">
        <Link href="/talk" aria-label={t("common.talk")} className="icon-btn">
          <ArrowLeft className="size-5" />
        </Link>
        <span className="font-bold">{t("common.collection")}</span>
        <LangSwitch />
      </header>

      {/* Hero */}
      <section className="flex flex-col items-center gap-3">
        <div className="relative">
          <div aria-hidden className="absolute -inset-4 rounded-full bg-gradient-to-br from-salmon/40 to-butter/50 blur-2xl" />
          <div className="relative rounded-full p-4 shadow-inner ring-4 ring-white/70" style={{ background: BACKGROUNDS[cat.equipped.background].css }}>
            <CharacterAvatar character={cat.character} accessory={cat.equipped.accessory} className="h-48 w-40" />
          </div>
        </div>
        <h1 className="text-2xl">
          <NameEditor name={cat.character.name} />
        </h1>
        <p className="-mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-bold shadow-sm">
          <Trophy className="size-3.5 text-salmon-deep" />
          {t(`rank.${level}` as MessageKey)}
        </p>
        <div className="w-full max-w-xs">
          <BondBar xp={cat.bond.xp} />
        </div>
        <div className="mt-1 flex w-full gap-2">
          {stat(cat.bond.talks, t("col.statChats"))}
          {stat(streak, t("col.statStreak"))}
          {stat(`${found}/${MOODS.length}`, t("col.statCards"))}
          {stat(`${earned}/${BADGES.length}`, t("col.statBadges"))}
        </div>
      </section>

      {/* Tabs */}
      <div role="tablist" className="surface sticky top-2 z-10 grid grid-cols-6 gap-0.5 p-1">
        {TABS.map(({ id, Icon, label }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className="relative flex flex-col items-center gap-0.5 rounded-2xl py-2 text-[0.6rem] font-bold"
          >
            {tab === id && <span className="btn-primary absolute inset-0 rounded-2xl" />}
            <span className={`relative flex flex-col items-center gap-0.5 ${tab === id ? "text-white" : "text-cocoa-soft"}`}>
              <Icon className="size-5" />
              {t(label)}
              {id === "quests" && questsDone < QUESTS.length && tab !== id && (
                <span aria-hidden className="absolute -right-1 -top-0.5 size-2 rounded-full bg-salmon-deep" />
              )}
            </span>
          </button>
        ))}
      </div>

      {tab === "cards" && (
        <>
          <section>
            <h2 className="mb-3 font-bold">{t("col.moodCards")}</h2>
            <div className="grid grid-cols-2 gap-3">
              {MOODS.map((m) => {
                const entry = cat.moods[m];
                return (
                  <div
                    key={m}
                    className={entry ? "surface p-3" : "rounded-3xl bg-milk/60 p-3"}
                  >
                    <div className="flex items-center justify-between text-sm font-bold">
                      <span className="flex items-center gap-2">
                        {entry ? (
                          <MoodBadge mood={m} className="size-7" />
                        ) : (
                          <span className="grid size-7 place-items-center rounded-full bg-white/60 text-cocoa-soft/60">
                            <Lock className="size-3.5" />
                          </span>
                        )}
                        {entry ? t(`mood.${m}`) : "???"}
                      </span>
                      {entry && <span className="text-[0.7rem] font-normal text-cocoa-soft">×{entry.count}</span>}
                    </div>
                    <p className="mt-2 min-h-10 text-xs leading-relaxed text-cocoa-soft">
                      {entry ? `“${entry.line}”` : t("col.unknownMood")}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="mb-3 font-bold">{t("col.recent")}</h2>
            {cat.log.length === 0 ? (
              <p className="text-sm text-cocoa-soft">{t("col.noChats")}</p>
            ) : (
              <ul className="space-y-2">
                {cat.log.slice(0, 10).map((e) => (
                  <li key={e.at} className="surface px-4 py-3 text-sm">
                    <p className="leading-relaxed">“{e.line}”</p>
                    <p className="mt-1.5 flex items-center gap-1.5 text-[0.7rem] text-cocoa-soft">
                      <MoodBadge mood={e.mood} className="size-5" />
                      {e.meaning} · {formatDate(e.at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {tab === "meows" && (
        <section>
          <h2 className="mb-3 font-bold">{t("col.voices")}</h2>
          <VoiceDiary voices={cat.voices} />
        </section>
      )}

      {tab === "toys" && (
        <section>
          <h2 className="mb-3 font-bold">{t("toy.title")}</h2>
          <ToyBox cat={cat} />
          <p className="mt-4 text-xs text-cocoa-soft">{t("toy.hint")}</p>
        </section>
      )}

      {tab === "quests" && (
        <section>
          <h2 className="mb-3 font-bold">{t("quest.title")}</h2>
          <QuestList cat={cat} />
        </section>
      )}

      {tab === "badges" && (
        <section>
          <h2 className="mb-3 font-bold">{t("badge.title")}</h2>
          <BadgeGrid cat={cat} />
        </section>
      )}

      {tab === "style" && (
        <section>
          <h2 className="mb-3 font-bold">{t("col.rewards")}</h2>

          <p className="mb-2 text-xs text-cocoa-soft">{t("col.accessories")}</p>
          <div className="mb-5 flex flex-wrap gap-2">
            <Chip active={cat.equipped.accessory === "none"} onClick={() => setAccessory("none")}>
              {t("item.none")}
            </Chip>
            {UNLOCKS.filter((u) => u.kind === "accessory").map((u) => (
              <Chip
                key={u.id}
                active={cat.equipped.accessory === u.id}
                locked={!isUnlocked(u, level) ? u.level : undefined}
                onClick={() => setAccessory(u.id as AccessoryId)}
              >
                {t(`item.${u.id}`)}
              </Chip>
            ))}
          </div>

          <p className="mb-2 text-xs text-cocoa-soft">{t("col.backgrounds")}</p>
          <div className="flex flex-wrap gap-2">
            <Chip active={cat.equipped.background === "milk"} onClick={() => setBackground("milk")}>
              {t("item.milk")}
            </Chip>
            {UNLOCKS.filter((u) => u.kind === "background").map((u) => (
              <Chip
                key={u.id}
                active={cat.equipped.background === u.id}
                locked={!isUnlocked(u, level) ? u.level : undefined}
                onClick={() => setBackground(u.id as BackgroundId)}
              >
                {t(`item.${u.id}`)}
              </Chip>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function Chip({
  active,
  locked,
  onClick,
  children,
}: {
  active: boolean;
  /** When locked: the level needed to unlock it */
  locked?: number;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={locked !== undefined}
      aria-pressed={active}
      className={`inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm transition active:scale-95 ${
        active ? "btn-primary font-bold" : "btn-soft"
      } ${locked !== undefined ? "opacity-50" : ""}`}
    >
      {locked !== undefined ? (
        <>
          <Lock className="size-3.5" />
          Lv.{locked}
        </>
      ) : (
        children
      )}
    </button>
  );
}
