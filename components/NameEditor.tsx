"use client";

import { useState, type FormEvent } from "react";
import { Check, Pencil, X } from "lucide-react";
import { renameCat } from "@/lib/game/progress";
import { useLang } from "@/lib/i18n/useLang";
import { NAME_MAX } from "@/lib/schema";
import { updateCat } from "@/lib/storage";

type Props = {
  name: string;
  /** Styles for the displayed name (e.g. text size). */
  className?: string;
};

/** Shows the cat's name with a small pencil; tapping it turns the name into a text field. */
export default function NameEditor({ name, className = "" }: Props) {
  const { t } = useLang();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);

  function submit(e?: FormEvent) {
    e?.preventDefault();
    updateCat((c) => ({ cat: renameCat(c, value), result: null }));
    setEditing(false);
  }

  if (!editing) {
    return (
      <button
        onClick={() => {
          setValue(name);
          setEditing(true);
        }}
        aria-label={`${t("name.edit")}: ${name}`}
        className={`inline-flex items-center gap-1.5 font-bold ${className}`}
      >
        {name}
        <Pencil aria-hidden className="size-[0.7em] text-cocoa-soft" />
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input
        autoFocus
        value={value}
        maxLength={NAME_MAX}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
        aria-label={t("name.aria")}
        title={t("name.hint", { n: NAME_MAX })}
        className="w-36 rounded-full bg-white px-4 py-1.5 text-center font-bold shadow-sm outline-none ring-2 ring-salmon/60 focus:ring-salmon"
      />
      <button type="submit" aria-label={t("common.save")} className="btn-primary grid size-8 place-items-center rounded-full">
        <Check className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => setEditing(false)}
        aria-label={t("common.cancel")}
        className="btn-soft grid size-8 place-items-center rounded-full text-cocoa-soft"
      >
        <X className="size-4" />
      </button>
    </form>
  );
}
