// Κοινές λίστες και βοηθητικά για το ασκησιολόγιο και τα προγράμματα.

export const muscleGroups = [
  "Στήθος", "Πλάτη", "Ώμοι", "Δικέφαλα", "Τρικέφαλα", "Πήχεις",
  "Τετρακέφαλοι", "Οπίσθιοι μηριαίοι", "Γλουτοί", "Προσαγωγοί", "Γάμπες",
  "Κοιλιακοί", "Πλάγιοι κοιλιακοί", "Μέση", "Αυχένας", "Ολόσωμη", "Καρδιο", "Κινητικότητα",
];

export const categories = [
  "Δύναμη", "Καρδιο", "Πλειομετρικά", "Λειτουργική", "Σταθεροποίηση", "Ισορροπία", "Κινητικότητα", "Διάταση", "Αποκατάσταση",
];

export const levels = { beginner: "Αρχάριος", intermediate: "Μέσος", advanced: "Προχωρημένος" } as const;
export type Level = keyof typeof levels;
export const levelLabel = (l: string | null | undefined) => (l && l in levels ? levels[l as Level] : null);

export const goals = [
  "Γενική φυσική κατάσταση", "Μυϊκή μάζα", "Δύναμη", "Απώλεια βάρους", "Αθλητική απόδοση", "Κινητικότητα", "Υγεία & αποκατάσταση",
];

/** Same folding as public.search_fold in the database: lower case, no Greek accents. */
export function fold(s: string) {
  const from = "άέήίόύώϊϋΐΰς";
  const to = "αεηιουωιυιυσ";
  return [...s.toLowerCase()].map((c) => {
    const i = from.indexOf(c);
    return i >= 0 ? to[i] : c;
  }).join("");
}

/** Search words safe to use inside a PostgREST like filter. */
export function searchTerms(q: string) {
  return fold(q).replace(/[%_*,()\\"]/g, " ").split(/\s+/).filter(Boolean).slice(0, 6);
}

export const youtubeSearchUrl = (name: string, nameEn?: string | null) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${nameEn || name} exercise technique`)}`;

export function Badge({ children, tone = "zinc" }: { children: React.ReactNode; tone?: "zinc" | "emerald" | "amber" | "sky" }) {
  const cls = {
    zinc: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    amber: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    sky: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  }[tone];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${cls}`}>{children}</span>;
}
