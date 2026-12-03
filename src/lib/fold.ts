/** Same folding as public.search_fold in the database: lower case, no Greek accents. */
export function fold(s: string) {
  const from = "άέήίόύώϊϋΐΰς";
  const to = "αεηιουωιυιυσ";
  return [...s.toLowerCase()].map((c) => {
    const i = from.indexOf(c);
    return i >= 0 ? to[i] : c;
  }).join("");
}

