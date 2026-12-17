/** Every icon in the app comes from Lucide. This file maps game concepts to icons. */
import {
  Angry,
  Bell,
  Feather,
  Flashlight,
  Mouse,
  Package,
  TreePine,
  Volleyball,
  CalendarCheck,
  CloudRain,
  Crown,
  Eye,
  Fish,
  Gamepad2,
  Hand,
  Heart,
  HeartHandshake,
  Languages,
  Library,
  Medal,
  MessageCircle,
  MessagesSquare,
  Mic,
  Moon,
  Rainbow,
  Search,
  Smile,
  Flame,
  type LucideIcon,
} from "lucide-react";
import type { BadgeId, EventKind } from "./game/quests";
import type { ToyId } from "./game/toys";
import type { Speech } from "./schema";

export const MOOD_ICON: Record<Speech["mood"], LucideIcon> = {
  happy: Smile,
  sleepy: Moon,
  hungry: Fish,
  annoyed: Angry,
  playful: Gamepad2,
  curious: Eye,
  lonely: CloudRain,
  proud: Crown,
};

/** A soft tint per mood, used behind the icon. */
export const MOOD_TINT: Record<Speech["mood"], string> = {
  happy: "bg-butter/60 text-[#a8791a]",
  sleepy: "bg-[#e3e0f5] text-[#6a62a8]",
  hungry: "bg-[#ffe1cf] text-[#c4622f]",
  annoyed: "bg-[#f9d6d2] text-[#c04b40]",
  playful: "bg-[#d9efd9] text-[#4a8a52]",
  curious: "bg-[#d8ebf5] text-[#3f7ea3]",
  lonely: "bg-[#dfe4ee] text-[#5c6f8f]",
  proud: "bg-[#f3e2b5] text-[#9a7210]",
};

export const BADGE_ICON: Record<BadgeId, LucideIcon> = {
  first_words: MessageCircle,
  chatterbox: MessagesSquare,
  streak3: Flame,
  streak7: CalendarCheck,
  mood_hunter: Search,
  mood_master: Rainbow,
  first_meow: Mic,
  meow_archive: Library,
  translator: Languages,
  petter: Hand,
  quest_hero: Medal,
  bonded: Heart,
  soulmate: HeartHandshake,
};

export const QUEST_ICON: Record<EventKind, LucideIcon> = {
  talk: MessageCircle,
  tell: Languages,
  pet: Hand,
  save: Mic,
};

export const TOY_ICON: Record<ToyId, LucideIcon> = {
  yarn: Volleyball,
  mouse: Mouse,
  feather: Feather,
  box: Package,
  bell: Bell,
  fish: Fish,
  laser: Flashlight,
  tree: TreePine,
};
