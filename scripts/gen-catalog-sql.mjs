// Παράγει το SQL του καταλόγου 1000+ προγραμμάτων (supabase/seed/catalog/sql/catalog-NN.sql)
// και τις αγγλικές μεταφράσεις του (src/lib/i18n/en-catalog.ts).
// Χρήση: node scripts/gen-catalog-sql.mjs          (γράφει τα αρχεία)
//        node scripts/gen-catalog-sql.mjs --check  (μόνο έλεγχοι, δεν γράφει τίποτα)
// Φόρτωση στη βάση: δείτε supabase/seed/catalog/README.md.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { catalog, dict } from "../supabase/seed/catalog/index.mjs";

const CHECK = process.argv.includes("--check");
const seed = new URL("../supabase/seed/", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, seed), "utf8");
const LEVEL = { b: "beginner", i: "intermediate", a: "advanced" };
const q = (v) => (v === null || v === undefined || v === "" ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const arr = (xs) => (xs.length ? `array[${xs.map(q).join(", ")}]` : "'{}'::text[]");

// ---------------------------------------------------------------- ασκήσεις που θα υπάρχουν στη βάση
const parseTxt = (text, file) =>
  text.split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => {
    const f = l.split("|").map((s) => s.trim());
    if (f.length !== 8) throw new Error(`${file}: ${f.length} πεδία αντί για 8 στη γραμμή «${l.slice(0, 60)}»`);
    const [en, el, group, sec, equip, lvl, cat, instr] = f;
    if (!LEVEL[lvl]) throw new Error(`${file}: άγνωστο επίπεδο ${lvl} στο ${en}`);
    return { en, el, group, sec: sec ? sec.split(",").map((s) => s.trim()).filter(Boolean) : [], equip, level: LEVEL[lvl], cat, instr };
  });
const known = new Set();
for (const e of parseTxt(read("exercises.txt"), "exercises.txt")) known.add(e.en.toLowerCase());
for (const f of readdirSync(new URL("rehab/", seed)).filter((f) => /^exercises-.*\.txt$/.test(f)))
  for (const e of parseTxt(read(`rehab/${f}`), f)) known.add(e.en.toLowerCase());
for (const m of read("fedb.sql").matchAll(/^ {2}\('(?:[^']|'')*', '((?:[^']|'')*)'/gm)) known.add(m[1].replace(/''/g, "'").toLowerCase());
const extra = parseTxt(read("catalog/exercises.txt"), "catalog/exercises.txt");
for (const e of extra) {
  if (known.has(e.en.toLowerCase())) throw new Error(`catalog/exercises.txt: η άσκηση «${e.en}» υπάρχει ήδη`);
  known.add(e.en.toLowerCase());
}

// ---------------------------------------------------------------- προγράμματα
const programs = catalog();
const seenKey = new Set();
const seenName = new Set();
let rows = 0;
for (const p of programs) {
  if (seenKey.has(p.key)) throw new Error(`Διπλό key ${p.key}`);
  if (seenName.has(p.name)) throw new Error(`Διπλό όνομα «${p.name}»`);
  seenKey.add(p.key);
  seenName.add(p.name);
  if (!["beginner", "intermediate", "advanced", "elite"].includes(p.level)) throw new Error(`${p.key}: επίπεδο ${p.level}`);
  if (!(p.days_per_week >= 1 && p.days_per_week <= 7)) throw new Error(`${p.key}: ημέρες/εβδ. ${p.days_per_week}`);
  if (!p.days.length) throw new Error(`${p.key}: χωρίς ημέρες`);
  for (const d of p.days) {
    if (!d.items.length) throw new Error(`${p.key}: κενή ημέρα «${d.title}»`);
    for (const x of d.items) {
      rows++;
      if (!known.has(x.ex.toLowerCase())) throw new Error(`${p.key}: άγνωστη άσκηση «${x.ex}»`);
      if (x.sets !== null && !(Number.isInteger(x.sets) && x.sets > 0)) throw new Error(`${p.key}: σετ ${x.sets} στο ${x.ex}`);
      if (x.rest !== null && !(Number.isInteger(x.rest) && x.rest >= 0)) throw new Error(`${p.key}: διάλειμμα ${x.rest} στο ${x.ex}`);
      if (!x.reps && !x.duration && !x.distance && !x.note) throw new Error(`${p.key}: «${x.ex}» χωρίς δοσολογία`);
    }
  }
}
if (programs.length < 1000) throw new Error(`Μόνο ${programs.length} προγράμματα`);

// ---------------------------------------------------------------- μεταφράσεις
const existing = new Map();
for (const f of ["en.ts", "en-library.ts", "en-rehab.ts"]) {
  const src = readFileSync(new URL(`../src/lib/i18n/${f}`, import.meta.url), "utf8");
  for (const m of src.matchAll(/^\s*("(?:[^"\\]|\\.)*")\s*:\s*("(?:[^"\\]|\\.)*"),?\s*$/gm)) existing.set(JSON.parse(m[1]), JSON.parse(m[2]));
}
const conflicts = [];
const own = [];
for (const [el, en] of [...dict].sort((a, b) => a[0].localeCompare(b[0], "el"))) {
  if (!existing.has(el)) own.push([el, en]);
  else if (existing.get(el) !== en) conflicts.push(`«${el}»: «${existing.get(el)}» ≠ «${en}»`);
}
if (conflicts.length) throw new Error(`Διαφορετικές μεταφράσεις από τις υπάρχουσες:\n${conflicts.join("\n")}`);

console.log(`${programs.length} προγράμματα, ${rows} γραμμές ασκήσεων, ${extra.length} νέες ασκήσεις, ${own.length} νέες μεταφράσεις`);
if (CHECK) process.exit(0);

// ---------------------------------------------------------------- αρχεία SQL (~700 KB το καθένα)
const sqlDir = new URL("catalog/sql/", seed);
rmSync(sqlDir, { recursive: true, force: true });
mkdirSync(sqlDir, { recursive: true });
const LIMIT = 700_000;
const chunks = [];
let cur = [];
let size = 0;
for (const p of programs) {
  const json = JSON.stringify(p);
  if (cur.length && size + json.length > LIMIT) { chunks.push(cur); cur = []; size = 0; }
  cur.push(json);
  size += json.length + 2;
}
if (cur.length) chunks.push(cur);
const pad = (n) => String(n).padStart(2, "0");
chunks.forEach((c, i) => {
  const body = `[\n${c.join(",\n")}\n]`;
  if (body.includes("$catalog$")) throw new Error("Το κείμενο περιέχει $catalog$");
  const head = [
    "-- ΠΑΡΑΓΕΤΑΙ ΑΥΤΟΜΑΤΑ από scripts/gen-catalog-sql.mjs. Μην το επεξεργάζεστε με το χέρι.",
    `-- Κατάλογος προγραμμάτων: αρχείο ${i + 1} από ${chunks.length} (${c.length} προγράμματα).`,
    "-- Προϋποθέσεις: migration 20261204000000_program_catalog.sql και supabase/seed/library.sql.",
    "",
  ];
  if (i === 0)
    head.push(
      "-- Επιπλέον ασκήσεις που χρειάζεται ο κατάλογος",
      "insert into public.exercises (name, name_en, muscle_group, secondary_muscles, equipment, level, category, instructions) values",
      extra.map((e) => `  (${q(e.el)}, ${q(e.en)}, ${q(e.group)}, ${arr(e.sec)}, ${q(e.equip)}, ${q(e.level)}, ${q(e.cat)}, ${q(e.instr)})`).join(",\n"),
      "on conflict (lower(name_en)) where name_en is not null do nothing;",
      "",
    );
  writeFileSync(new URL(`catalog-${pad(i + 1)}.sql`, sqlDir), `${head.join("\n")}select public.load_library_programs($catalog$${body}$catalog$::jsonb) as added;\n`);
});

// ---------------------------------------------------------------- μεταφράσεις
writeFileSync(
  new URL("../src/lib/i18n/en-catalog.ts", import.meta.url),
  [
    "// ΠΑΡΑΓΕΤΑΙ ΑΥΤΟΜΑΤΑ από scripts/gen-catalog-sql.mjs (πηγή: supabase/seed/catalog). Μην το επεξεργάζεστε με το χέρι.",
    "export const enCatalog: Record<string, string> = {",
    ...own.map(([el, en]) => `  ${JSON.stringify(el)}: ${JSON.stringify(en)},`),
    "};",
    "",
  ].join("\n"),
);
console.log(`${chunks.length} αρχεία SQL στο supabase/seed/catalog/sql/`);
