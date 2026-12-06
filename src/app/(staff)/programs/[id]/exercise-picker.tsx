"use client";

import { useEffect, useRef, useState } from "react";
import { searchExercises, type ExerciseOption as Option } from "../actions";

/**
 * Searchable exercise picker (Greek without accents or English), searching on the server. Submits the chosen id as
 * `exercise_id` and the typed text as `exercise_query`, so the server can still pick the best match when nothing
 * was tapped in the list (e.g. on a phone). Enter or the arrow keys pick from the list.
 */
export function ExercisePicker({
  label = "Άσκηση",
  placeholder = "Γράψε π.χ. πιεσεις, squat, πλατη…",
  empty = "Δεν βρέθηκαν ασκήσεις.",
  createLabel = "+ Νέα άσκηση «{name}»",
  creatingNote = "Θα δημιουργηθεί νέα άσκηση με αυτό το όνομα. Συμπληρώνεις βίντεο και οδηγίες αργότερα από το ασκησιολόγιο.",
}: {
  label?: string;
  placeholder?: string;
  empty?: string;
  createLabel?: string;
  creatingNote?: string;
}) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<Option | null>(null);
  const [open, setOpen] = useState(false);
  const [matches, setMatches] = useState<Option[]>([]);
  const [searched, setSearched] = useState("");
  const [active, setActive] = useState(0);
  // The trainer's own exercise, when it is not in the library: created on the server when the day is saved.
  const [creating, setCreating] = useState(false);
  const latest = useRef("");

  useEffect(() => {
    const q = query.trim();
    latest.current = q;
    if (!q) return;
    const timer = setTimeout(async () => {
      const found = await searchExercises(q);
      if (latest.current === q) { setMatches(found); setSearched(q); setActive(0); }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const q = query.trim();
  const shown = q && searched === q ? matches : [];

  return (
    <label className="relative flex flex-col gap-1 text-sm">
      <span className="text-zinc-600 dark:text-zinc-400">{label}</span>
      <input type="hidden" name="exercise_id" value={chosen?.id ?? ""} />
      <input type="hidden" name="create_new" value={creating ? "1" : ""} />
      <input
        name="exercise_query"
        autoComplete="off"
        value={chosen ? chosen.name : query}
        onChange={(e) => { setChosen(null); setCreating(false); setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (chosen || creating || !shown.length) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            setActive((i) => (i + (e.key === "ArrowDown" ? 1 : shown.length - 1)) % shown.length);
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            setChosen(shown[Math.min(active, shown.length - 1)]);
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        required
        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
      />
      {creating && <span className="text-xs text-emerald-700 dark:text-emerald-400">{creatingNote}</span>}
      {open && !chosen && !creating && q && searched === q && (
        <ul className="absolute top-full z-20 mt-1 max-h-72 w-full min-w-72 overflow-auto rounded-lg border border-zinc-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
          {shown.map((o, i) => (
            <li key={o.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { setChosen(o); setOpen(false); }}
                className={`block w-full px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 ${i === active ? "bg-zinc-100 dark:bg-zinc-800" : ""}`}
              >
                <span className="font-medium">{o.name}</span>
                <span className="block text-xs text-zinc-500">{[o.name_en, o.muscle_group, o.equipment].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
          {!shown.length && <li className="px-3 py-2 text-zinc-500">{empty}</li>}
          <li className="border-t border-zinc-100 dark:border-zinc-800">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => { setCreating(true); setOpen(false); }}
              className="block w-full px-3 py-2 text-left font-medium text-emerald-700 hover:bg-zinc-100 dark:text-emerald-400 dark:hover:bg-zinc-800"
            >
              {createLabel.replace("{name}", q)}
            </button>
          </li>
        </ul>
      )}
    </label>
  );
}
