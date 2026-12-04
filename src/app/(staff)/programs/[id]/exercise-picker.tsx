"use client";

import { useEffect, useRef, useState } from "react";
import { searchExercises, type ExerciseOption as Option } from "../actions";

/** Searchable exercise picker (Greek without accents or English), searching on the server. Submits the chosen id as `exercise_id`. */
export function ExercisePicker({
  label = "Άσκηση",
  placeholder = "Γράψε π.χ. πιεσεις, squat, πλατη…",
  empty = "Δεν βρέθηκαν ασκήσεις.",
}: {
  label?: string;
  placeholder?: string;
  empty?: string;
}) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<Option | null>(null);
  const [open, setOpen] = useState(false);
  const [matches, setMatches] = useState<Option[]>([]);
  const [searched, setSearched] = useState("");
  const latest = useRef("");

  useEffect(() => {
    const q = query.trim();
    latest.current = q;
    if (!q) return;
    const timer = setTimeout(async () => {
      const found = await searchExercises(q);
      if (latest.current === q) { setMatches(found); setSearched(q); }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const q = query.trim();
  const shown = q && searched === q ? matches : [];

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
      {open && !chosen && q && searched === q && (
        <ul className="absolute top-full z-20 mt-1 max-h-72 w-full min-w-72 overflow-auto rounded-lg border border-zinc-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
          {shown.map((o) => (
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
          {!shown.length && <li className="px-3 py-2 text-zinc-500">{empty}</li>}
        </ul>
      )}
    </label>
  );
}
