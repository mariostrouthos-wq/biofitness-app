import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Badge, fold, goals, levelLabel, levels } from "@/lib/library";
import { Button, Card, ErrorNote, Field, PageTitle } from "@/components/ui";
import { createProgram } from "./actions";

type Program = {
  id: string;
  name: string;
  description: string | null;
  library_key: string | null;
  level: string | null;
  goal: string | null;
  sport: string | null;
  condition: string | null;
  days_per_week: number | null;
  duration_weeks: number | null;
  program_days: { count: number }[];
};

const one = (v: string | string[] | undefined) => (typeof v === "string" && v.trim() ? v.trim() : "");
const SECTIONS = [
  { key: "general", title: "Γενικά προγράμματα", test: (p: Program) => !p.sport && !p.condition },
  { key: "sport", title: "Ανά άθλημα", test: (p: Program) => !!p.sport },
  { key: "condition", title: "Ειδικές ανάγκες, παθήσεις και ηλικίες", test: (p: Program) => !p.sport && !!p.condition },
];

export default async function ProgramsPage({ searchParams }: PageProps<"/programs">) {
  const { supabase } = await requireStaff();
  const sp = await searchParams;
  const q = one(sp.q);
  const level = one(sp.level);
  const goal = one(sp.goal);
  const kind = one(sp.kind);
  const { data } = await supabase
    .from("programs")
    .select("id, name, description, library_key, level, goal, sport, condition, days_per_week, duration_weeks, program_days(count)")
    .eq("is_template", true)
    .order("name");
  const all = (data ?? []) as unknown as Program[];

  const terms = fold(q).split(/\s+/).filter(Boolean);
  const filtered = all.filter((p) => {
    const hay = fold([p.name, p.description, p.goal, p.sport, p.condition, levelLabel(p.level)].filter(Boolean).join(" "));
    return (
      terms.every((t) => hay.includes(t)) &&
      (!level || p.level === level) &&
      (!goal || p.goal === goal) &&
      (!kind || SECTIONS.find((s) => s.key === kind)?.test(p))
    );
  });
  const select = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

  return (
    <>
      <PageTitle>Προγράμματα</PageTitle>
      <ErrorNote message={one(sp.error) || null} />

      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Αναζήτηση: π.χ. ποδόσφαιρο, μέση, εγκυμοσύνη, αρχάριος…" className="min-w-64 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
        <select name="kind" defaultValue={kind} className={select}>
          <option value="">Όλα</option>
          {SECTIONS.map((s) => <option key={s.key} value={s.key}>{s.title}</option>)}
        </select>
        <select name="level" defaultValue={level} className={select}>
          <option value="">Κάθε επίπεδο</option>
          {Object.entries(levels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="goal" defaultValue={goal} className={select}>
          <option value="">Κάθε στόχος</option>
          {goals.map((g) => <option key={g}>{g}</option>)}
        </select>
        <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">Αναζήτηση</button>
        {(q || level || goal || kind) && <Link href="/programs" className="self-center text-sm text-zinc-500 underline">Καθαρισμός</Link>}
      </form>

      <p className="mb-4 text-sm text-zinc-500">
        Ανάθεση σε μέλος γίνεται από την καρτέλα του μέλους: κάθε μέλος παίρνει δικό του αντίγραφο που προσαρμόζεις ελεύθερα.
      </p>

      {SECTIONS.map((s) => {
        const list = filtered.filter(s.test);
        if (!list.length) return null;
        return (
          <section key={s.key} className="mb-6">
            <h2 className="mb-3 text-lg font-semibold">{s.title} <span className="text-sm font-normal text-zinc-400">{list.length}</span></h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((p) => (
                <Link key={p.id} href={`/programs/${p.id}`} className="flex flex-col rounded-xl border border-zinc-200 bg-white p-4 hover:shadow dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-medium leading-snug">{p.name}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {levelLabel(p.level) && <Badge tone="sky">{levelLabel(p.level)}</Badge>}
                    {p.goal && <Badge tone="emerald">{p.goal}</Badge>}
                    {p.sport && <Badge>{p.sport}</Badge>}
                    {p.condition && <Badge tone="amber">{p.condition}</Badge>}
                  </div>
                  {p.description && <p className="mt-2 line-clamp-3 text-sm text-zinc-600 dark:text-zinc-400">{p.description}</p>}
                  <p className="mt-auto pt-2 text-xs text-zinc-500">
                    {p.days_per_week ? `${p.days_per_week} φορές/εβδ. · ` : ""}
                    {p.program_days[0]?.count ?? 0} {p.program_days[0]?.count === 1 ? "ημέρα" : "ημέρες"}
                    {p.duration_weeks ? ` · ${p.duration_weeks} εβδομάδες` : ""}
                    {p.library_key ? " · έτοιμο" : ""}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
      {!filtered.length && <p className="text-sm text-zinc-500">Δεν βρέθηκαν προγράμματα.</p>}

      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-medium text-emerald-700 dark:text-emerald-400">+ Νέο δικό μου πρόγραμμα</summary>
        <div className="mt-3">
          <Card>
            <form action={createProgram} className="grid gap-3 sm:grid-cols-4 sm:items-end">
              <Field label="Όνομα" name="name" required placeholder="π.χ. Full body αρχάριοι" />
              <div className="sm:col-span-2"><Field label="Περιγραφή" name="description" /></div>
              <Button type="submit">Δημιουργία</Button>
            </form>
          </Card>
        </div>
      </details>
    </>
  );
}
