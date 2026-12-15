"use client";

import { useMemo, useState } from "react";

export type PickerMember = { id: string; full_name: string; phone?: string | null; email?: string | null };

/** Lowercase, no Greek/Latin accents, so "μαριος" finds "Μάριος". */
function fold(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** True when the member's name, email or phone matches the typed text. Phones compare by digits only, so spaces, dashes and +357 don't matter. */
export function memberMatches(m: PickerMember, query: string) {
  const q = fold(query);
  if (!q) return true;
  const words = q.split(/\s+/);
  const text = fold(`${m.full_name} ${m.email ?? ""}`);
  if (words.every((w) => text.includes(w))) return true;
  const digits = q.replace(/\D/g, "");
  return digits.length >= 3 && (m.phone ?? "").replace(/\D/g, "").includes(digits);
}

/**
 * A member dropdown with a search box above it: type part of a name, a phone number or an email
 * and the list narrows to the matching members. Sends the chosen id as `name` (default member_id).
 */
export function MemberPicker({ members, label, searchPlaceholder, noMatch, name = "member_id", emptyLabel }: {
  members: PickerMember[];
  label: string;
  searchPlaceholder: string;
  noMatch: string;
  name?: string;
  /** When set, choosing no member is allowed and the empty choice shows this text. */
  emptyLabel?: string;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");
  const shown = useMemo(() => members.filter((m) => memberMatches(m, query)), [members, query]);
  // Keep the choice valid: when the search narrows to members that don't include it, pick the first match.
  const value = shown.some((m) => m.id === picked) ? picked : (query ? shown[0]?.id ?? "" : "");
  const box = "rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950";

  return (
    <div className="flex flex-col gap-1 text-sm">
      <span className="text-zinc-600 dark:text-zinc-400">{label}</span>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
        placeholder={searchPlaceholder}
        aria-label={searchPlaceholder}
        className={box}
      />
      <select name={name} required={!emptyLabel} value={value} onChange={(e) => setPicked(e.target.value)} aria-label={label} className={box}>
        <option value="" disabled={!emptyLabel}>{emptyLabel ?? (shown.length ? "—" : noMatch)}</option>
        {shown.slice(0, 300).map((m) => (
          <option key={m.id} value={m.id}>
            {[m.full_name, m.phone, m.email].filter(Boolean).join(" · ")}
          </option>
        ))}
      </select>
    </div>
  );
}
