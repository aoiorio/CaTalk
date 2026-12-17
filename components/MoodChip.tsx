import type { Speech } from "@/lib/schema";
import { MOOD_ICON, MOOD_TINT } from "@/lib/icons";

/** A mood shown as a tinted Lucide icon, with an optional label. */
export function MoodBadge({ mood, className = "size-8" }: { mood: Speech["mood"]; className?: string }) {
  const Icon = MOOD_ICON[mood];
  return (
    <span className={`grid shrink-0 place-items-center rounded-full ${MOOD_TINT[mood]} ${className}`}>
      <Icon className="size-[55%]" />
    </span>
  );
}

export default function MoodChip({ mood, label }: { mood: Speech["mood"]; label: string }) {
  const Icon = MOOD_ICON[mood];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold ${MOOD_TINT[mood]}`}>
      <Icon className="size-3.5" />
      {label}
    </span>
  );
}
