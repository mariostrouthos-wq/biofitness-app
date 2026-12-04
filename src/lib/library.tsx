// Κοινές λίστες και βοηθητικά για το ασκησιολόγιο και τα προγράμματα.
import { fold } from "./fold";

export { fold };

export const muscleGroups = [
  "Στήθος", "Πλάτη", "Ώμοι", "Δικέφαλα", "Τρικέφαλα", "Πήχεις",
  "Τετρακέφαλοι", "Οπίσθιοι μηριαίοι", "Γλουτοί", "Προσαγωγοί", "Γάμπες",
  "Καμπτήρες ισχίου", "Κοιλιακοί", "Πλάγιοι κοιλιακοί", "Μέση", "Αυχένας", "Ολόσωμη", "Καρδιο", "Κινητικότητα", "Ισορροπία",
];

export const categories = [
  "Δύναμη", "Ολυμπιακή άρση", "Καρδιο", "Πλειομετρικά", "Λειτουργική", "Σταθεροποίηση", "Ισορροπία", "Κινητικότητα", "Διάταση", "Αποκατάσταση",
];

export const levels = { beginner: "Αρχάριος", intermediate: "Μέσος", advanced: "Προχωρημένος" } as const;
/** Programs also have an "elite" level (competitive/professional athletes); exercises do not. */
export const programLevels = { ...levels, elite: "Ελίτ / επαγγελματίας" } as const;
export type Level = keyof typeof levels;
export type ProgramLevel = keyof typeof programLevels;
export const levelLabel = (l: string | null | undefined) => (l && l in programLevels ? programLevels[l as ProgramLevel] : null);

export const goals = [
  "Γενική φυσική κατάσταση", "Μυϊκή μάζα", "Δύναμη", "Ισχύς & ταχύτητα", "Αντοχή", "Απώλεια βάρους", "Αθλητική απόδοση", "Κινητικότητα", "Υγεία & αποκατάσταση",
];

/** Search words safe to use inside a PostgREST like filter. */
export function searchTerms(q: string) {
  return fold(q).replace(/[%_*,()\\"]/g, " ").split(/\s+/).filter(Boolean).slice(0, 6);
}

/** Ready-made post-surgery protocols (Mass General Brigham), stored with library keys "rehab-…". */
export const isRehabProtocol = (libraryKey: string | null | undefined) => !!libraryKey?.startsWith("rehab-");

/** Text with line breaks kept and web addresses turned into links (used for program descriptions and sources). */
export function LinkedText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <p className={`whitespace-pre-line ${className ?? ""}`}>
      {parts.map((part, i) =>
        i % 2 ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="break-all text-emerald-700 underline dark:text-emerald-400">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  );
}

export const youtubeSearchUrl = (name: string, nameEn?: string | null) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${nameEn || name} exercise technique`)}`;

export function Badge({ children, tone = "zinc" }: { children: React.ReactNode; tone?: "zinc" | "emerald" | "amber" | "sky" | "violet" }) {
  const cls = {
    zinc: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    amber: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    sky: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
    violet: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  }[tone];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${cls}`}>{children}</span>;
}
