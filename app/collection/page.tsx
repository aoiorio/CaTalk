"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import BondBar from "@/components/BondBar";
import PawIcon from "@/components/PawIcon";
import { MOOD_LABEL } from "@/components/SpeechBubble";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import { currentStreak, levelFromXp } from "@/lib/game/bond";
import { equip } from "@/lib/game/progress";
import {
  ACCESSORY_NAMES,
  BACKGROUNDS,
  UNLOCKS,
  isUnlocked,
  type AccessoryId,
  type BackgroundId,
} from "@/lib/game/unlocks";
import { MOODS } from "@/lib/schema";
import { parseCat, readRawCat, saveCat, subscribeCat } from "@/lib/storage";

function formatDate(at: number) {
  const d = new Date(at);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export default function CollectionPage() {
  const raw = useSyncExternalStore(subscribeCat, readRawCat, () => undefined);
  const cat = useMemo(() => (raw === undefined ? undefined : parseCat(raw)), [raw]);

  if (cat === undefined) return <main className="flex-1" />;

  if (cat === null) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <PawIcon className="size-16 text-salmon" />
        <p className="leading-relaxed">Your collection is empty.<br />Go meet your cat first.</p>
        <Link href="/meet" className="rounded-full bg-salmon-deep px-8 py-4 font-bold text-white">
          Meet your cat
        </Link>
      </main>
    );
  }

  const level = levelFromXp(cat.bond.xp);
  const streak = currentStreak(cat.bond);
  const found = MOODS.filter((m) => cat.moods[m]).length;

  const setAccessory = (id: AccessoryId) => saveCat(equip(cat, { accessory: id }));
  const setBackground = (id: BackgroundId) => saveCat(equip(cat, { background: id }));

  return (
    <main className="flex flex-1 flex-col gap-8 px-6 pb-12 pt-6">
      <header className="flex items-center justify-between">
        <Link href="/talk" className="text-sm text-cocoa-soft">
          ← Talk
        </Link>
        <span className="font-bold">Collection</span>
        <span className="w-12" />
      </header>

      {/* Hero */}
      <section className="flex flex-col items-center gap-4">
        <div className="rounded-full p-4" style={{ background: BACKGROUNDS[cat.equipped.background].css }}>
          <CharacterAvatar character={cat.character} accessory={cat.equipped.accessory} className="h-52 w-44" />
        </div>
        <h1 className="text-2xl font-bold">{cat.character.name}</h1>
        <div className="w-full max-w-xs">
          <BondBar xp={cat.bond.xp} />
        </div>
        <p className="text-xs text-cocoa-soft">
          {cat.bond.talks} chats · {streak}-day streak · {found}/{MOODS.length} cards
        </p>
      </section>

      {/* Mood cards */}
      <section>
        <h2 className="mb-3 font-bold">Mood cards</h2>
        <div className="grid grid-cols-2 gap-3">
          {MOODS.map((m, i) => {
            const entry = cat.moods[m];
            const label = MOOD_LABEL[m];
            return (
              <motion.div
                key={m}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className={`rounded-2xl p-3 ${entry ? "bg-white shadow-sm" : "bg-milk/60"}`}
              >
                <div className="flex items-center justify-between text-sm">
                  <span className={entry ? "" : "opacity-40 grayscale"}>
                    {label.emoji} {entry ? label.text : "???"}
                  </span>
                  {entry && <span className="text-[0.7rem] text-cocoa-soft">×{entry.count}</span>}
                </div>
                <p className="mt-2 min-h-10 text-xs leading-relaxed text-cocoa-soft">
                  {entry ? `“${entry.line}”` : "A mood you haven't met yet"}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Rewards and dress-up */}
      <section>
        <h2 className="mb-3 font-bold">Rewards</h2>

        <p className="mb-2 text-xs text-cocoa-soft">Accessories</p>
        <div className="mb-5 flex flex-wrap gap-2">
          <Chip active={cat.equipped.accessory === "none"} onClick={() => setAccessory("none")}>
            {ACCESSORY_NAMES.none}
          </Chip>
          {UNLOCKS.filter((u) => u.kind === "accessory").map((u) => (
            <Chip
              key={u.id}
              active={cat.equipped.accessory === u.id}
              locked={!isUnlocked(u, level) ? u.level : undefined}
              onClick={() => setAccessory(u.id as AccessoryId)}
            >
              {u.name}
            </Chip>
          ))}
        </div>

        <p className="mb-2 text-xs text-cocoa-soft">Backgrounds</p>
        <div className="flex flex-wrap gap-2">
          <Chip active={cat.equipped.background === "milk"} onClick={() => setBackground("milk")}>
            {BACKGROUNDS.milk.name}
          </Chip>
          {UNLOCKS.filter((u) => u.kind === "background").map((u) => (
            <Chip
              key={u.id}
              active={cat.equipped.background === u.id}
              locked={!isUnlocked(u, level) ? u.level : undefined}
              onClick={() => setBackground(u.id as BackgroundId)}
            >
              {u.name}
            </Chip>
          ))}
        </div>
      </section>

      {/* Recent chats */}
      <section>
        <h2 className="mb-3 font-bold">Recent chats</h2>
        {cat.log.length === 0 ? (
          <p className="text-sm text-cocoa-soft">No chats yet.</p>
        ) : (
          <ul className="space-y-2">
            {cat.log.slice(0, 10).map((e) => (
              <li key={e.at} className="rounded-2xl bg-white px-4 py-3 text-sm shadow-sm">
                <p className="leading-relaxed">“{e.line}”</p>
                <p className="mt-1 text-[0.7rem] text-cocoa-soft">
                  {MOOD_LABEL[e.mood].emoji} {e.meaning} · {formatDate(e.at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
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
      className={`rounded-full px-4 py-2 text-sm transition active:scale-95 ${
        active ? "bg-salmon-deep font-bold text-white" : "bg-milk text-cocoa"
      } ${locked !== undefined ? "opacity-50" : ""}`}
    >
      {locked !== undefined ? `🔒 Lv.${locked}` : children}
    </button>
  );
}
