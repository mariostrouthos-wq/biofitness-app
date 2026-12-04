// Παράγει το supabase/seed/library.sql από τα exercises.txt, programs.mjs και rehab.mjs,
// και τις αγγλικές μεταφράσεις των πρωτοκόλλων αποκατάστασης στο src/lib/i18n/en-rehab.ts.
// Χρήση: node scripts/gen-library-sql.mjs
// Το SQL μπορεί να εκτελεστεί ξανά: ασκήσεις/προγράμματα που υπάρχουν ήδη παραλείπονται.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { programs as basePrograms } from "../supabase/seed/programs.mjs";
import { rehabPrograms, rehabEn } from "../supabase/seed/rehab.mjs";

const programs = [...basePrograms, ...rehabPrograms];

const root = new URL("../supabase/seed/", import.meta.url);
const LEVEL = { b: "beginner", i: "intermediate", a: "advanced" };
const q = (v) => (v === null || v === undefined || v === "" ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const arr = (xs) => (xs.length ? `array[${xs.map(q).join(", ")}]` : "'{}'::text[]");

// Βασικό ασκησιολόγιο + επιπλέον ασκήσεις των πρωτοκόλλων αποκατάστασης (supabase/seed/rehab/exercises-*.txt)
const exerciseFiles = [
  new URL("exercises.txt", root),
  ...readdirSync(new URL("rehab/", root))
    .filter((f) => /^exercises-.*\.txt$/.test(f))
    .sort()
    .map((f) => new URL(`rehab/${f}`, root)),
];
const exercises = exerciseFiles
  .map((u) => readFileSync(u, "utf8"))
  .join("\n")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((l, i) => {
    const f = l.split("|").map((s) => s.trim());
    if (f.length !== 8) throw new Error(`Ασκήσεις: ${f.length} πεδία αντί για 8 στη γραμμή «${l.slice(0, 60)}»`);
    const [en, el, group, sec, equip, lvl, cat, instr] = f;
    if (!LEVEL[lvl]) throw new Error(`Άγνωστο επίπεδο ${lvl} στο ${en}`);
    return { en, el, group, sec: sec ? sec.split(",").map((s) => s.trim()).filter(Boolean) : [], equip, level: LEVEL[lvl], cat, instr };
  });

const keys = new Set(exercises.map((e) => e.en.toLowerCase()));
if (keys.size !== exercises.length) {
  const seenEx = new Set();
  const dups = exercises.filter((e) => seenEx.size === seenEx.add(e.en.toLowerCase()).size).map((e) => e.en);
  throw new Error(`Διπλό name_en: ${dups.join(", ")}`);
}
const CHECK = process.argv.includes("--check");

const out = [
  "-- ΠΑΡΑΓΕΤΑΙ ΑΥΤΟΜΑΤΑ από scripts/gen-library-sql.mjs. Μην το επεξεργάζεστε με το χέρι.",
  `-- ${exercises.length} ασκήσεις, ${programs.length} έτοιμα προγράμματα`,
  "",
  "insert into public.exercises (name, name_en, muscle_group, secondary_muscles, equipment, level, category, instructions) values",
  exercises
    .map((e) => `  (${q(e.el)}, ${q(e.en)}, ${q(e.group)}, ${arr(e.sec)}, ${q(e.equip)}, ${q(e.level)}, ${q(e.cat)}, ${q(e.instr)})`)
    .join(",\n"),
  "on conflict (lower(name_en)) where name_en is not null do nothing;",
  "",
];

const seen = new Set();
for (const p of programs) {
  if (seen.has(p.key)) throw new Error(`Διπλό key ${p.key}`);
  seen.add(p.key);
  const ctes = [
    `p as (insert into public.programs (library_key, name, description, is_template, level, goal, sport, condition, days_per_week, duration_weeks, notes)
    values (${[p.key, p.name, p.description].map(q).join(", ")}, true, ${[p.level, p.goal, p.sport, p.condition].map(q).join(", ")}, ${p.days_per_week ?? "null"}, ${p.duration_weeks ?? "null"}, ${q(p.notes)})
    on conflict (library_key) do nothing returning id)`,
  ];
  const selects = [];
  p.days.forEach((d, di) => {
    ctes.push(`d${di} as (insert into public.program_days (program_id, week, day, title) select id, ${d.week ?? 1}, ${di + 1}, ${q(d.title)} from p returning id)`);
    const rows = d.items.map(([key, sets, reps, rest, note], pos) => {
      if (!keys.has(key.toLowerCase())) throw new Error(`Πρόγραμμα ${p.key}: άγνωστη άσκηση "${key}"`);
      return `(${q(key)}, ${pos}, ${sets ?? "null"}, ${q(reps)}, ${rest ?? "null"}, ${q(note)})`;
    });
    selects.push(
      `select d${di}.id, e.id, v.pos, v.sets, v.reps, v.rest, v.note from d${di}, (values ${rows.join(", ")}) v(key, pos, sets, reps, rest, note) join public.exercises e on lower(e.name_en) = lower(v.key)`,
    );
  });
  out.push(
    `-- ${p.name}`,
    `with ${ctes.join(",\n")}\ninsert into public.program_exercises (program_day_id, exercise_id, position, sets, reps, rest_seconds, note)\n${selects.join("\nunion all\n")};`,
    "",
  );
}

if (CHECK) {
  console.log(`ΕΛΕΓΧΟΣ OK: ${exercises.length} ασκήσεις, ${programs.length} προγράμματα (δεν γράφτηκε τίποτα)`);
  process.exit(0);
}
writeFileSync(new URL("library.sql", root), out.join("\n"));

const enRehab = [
  "// ΠΑΡΑΓΕΤΑΙ ΑΥΤΟΜΑΤΑ από scripts/gen-library-sql.mjs (πηγή: supabase/seed/rehab.mjs). Μην το επεξεργάζεστε με το χέρι.",
  "export const enRehab: Record<string, string> = {",
  ...Object.entries(rehabEn).map(([el, en]) => `  ${JSON.stringify(el)}: ${JSON.stringify(en)},`),
  "};",
  "",
];
writeFileSync(new URL("../src/lib/i18n/en-rehab.ts", import.meta.url), enRehab.join("\n"));
console.log(`OK: ${exercises.length} ασκήσεις, ${programs.length} προγράμματα`);
