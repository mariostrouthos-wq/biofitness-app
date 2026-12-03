"use client";

import { useMemo, useState } from "react";
import { fold } from "@/lib/fold";

type Option = { id: string; name: string; name_en: string | null; muscle_group: string | null; equipment: string | null };

/** Searchable exercise picker (Greek without accents or English). Submits the chosen id as `exercise_id`. */
export function ExercisePicker({
  options,
  label = "Άσκηση",
  placeholder = "Γράψε π.χ. πιεσεις, squat, πλατη…",
}: {
  options: Option[];
  label?: string;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<Option | null>(null);
  const [open, setOpen] = useState(false);
  const indexed = useMemo(
    () => options.map((o) => ({ o, hay: fold(`${o.name} ${o.name_en ?? ""} ${o.muscle_group ?? ""} ${o.equipment ?? ""}`) })),
    [options],
  );
  const terms = fold(query).split(/\s+/).filter(Boolean);
  const matches = terms.length ? indexed.filter((x) => terms.every((t) => x.hay.includes(t))).slice(0, 30) : [];

  return (
    <label className="relative flex flex-col gap-1 text-sm">
      <span className="text-zinc-600 dark:text-zinc-400">{label}</span>
      <input type="hidden" name="exercise_id" value={chosen?.id ?? ""} />
      <input
        value={chosen ? chosen.name : query}
        onChange={(e) => { setChosen(null); setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        required={!chosen}
        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
      />
      {open && !chosen && matches.length > 0 && (
        <ul className="absolute top-full z-20 mt-1 max-h-72 w-full min-w-72 overflow-auto rounded-lg border border-zinc-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
          {matches.map(({ o }) => (
            <li key={o.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { setChosen(o); setOpen(false); }}
                className="block w-full px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <span className="font-medium">{o.name}</span>
                <span className="block text-xs text-zinc-500">{[o.name_en, o.muscle_group, o.equipment].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </label>
  );
}
