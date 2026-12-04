// Παράγει τα supabase/seed/variants/sql/variants-NN.sql από τη γεννήτρια παραλλαγών (supabase/seed/variants/).
// Χρήση: node scripts/gen-variants-sql.mjs          (γράφει τα αρχεία)
//        node scripts/gen-variants-sql.mjs --check  (μόνο έλεγχος και στατιστικά)
// Παραλείπει ό,τι υπάρχει ήδη στη βιβλιοθήκη (ίδιο ή ισοδύναμο αγγλικό όνομα, ίδιο ελληνικό όνομα).
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { variants } from "../supabase/seed/variants/index.mjs";

const seed = new URL("../supabase/seed/", import.meta.url);
const check = process.argv.includes("--check");

// Ασκήσεις που υπάρχουν ήδη: exercises.txt, catalog, rehab, free-exercise-db.
const known = [];
const txt = (u) => readFileSync(u, "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.split("|").map((s) => s.trim()));
for (const [en, el] of [...txt(new URL("exercises.txt", seed)), ...txt(new URL("catalog/exercises.txt", seed))]) known.push({ en, el });
for (const f of readdirSync(new URL("rehab/", seed)).filter((f) => /^exercises-.*\.txt$/.test(f)))
  for (const [en, el] of txt(new URL(`rehab/${f}`, seed))) known.push({ en, el });
for (const m of readFileSync(new URL("fedb.sql", seed), "utf8").matchAll(/^ {2}\('((?:[^']|'')*)', '((?:[^']|'')*)'/gm))
  known.push({ el: m[1].replace(/''/g, "'"), en: m[2].replace(/''/g, "'") });

// Κανονικοποίηση αγγλικού ονόματος: ίδιες λέξεις με άλλη σειρά/πληθυντικό = ίδια άσκηση.
const STOP = new Set(["with", "the", "a", "on", "and", "to", "of", "medium", "grip", "exercise", "standard", "s"]);
const SYN = { dumbbells: "dumbbell", db: "dumbbell", bb: "barbell", kettlebells: "kettlebell", kb: "kettlebell", cables: "cable", raises: "raise", curls: "curl", presses: "press", rows: "row", squats: "squat", lunges: "lunge", extensions: "extension", flyes: "fly", flye: "fly", flys: "fly", crunches: "crunch", pulldowns: "pulldown", deadlifts: "deadlift", bridges: "bridge", jumps: "jump", hops: "hop", 1: "one", single: "one", bodyweight: "" };
const norm = (s) => s.toLowerCase().replace(/(\w)-(\w)/g, "$1$2").replace(/[^a-z0-9½]+/g, " ").split(" ").map((w) => SYN[w] ?? w).filter((w) => w && !STOP.has(w)).sort().join(" ");
const lowerEl = (s) => s.toLocaleLowerCase("el");

const seenEn = new Set(known.map((k) => k.en.toLowerCase()));
const seenNorm = new Set(known.map((k) => norm(k.en)));
const seenEl = new Set(known.map((k) => lowerEl(k.el ?? "")));
const LEVEL = { b: "beginner", i: "intermediate", a: "advanced" };

const all = variants();
const rows = [];
const skipped = [];
for (const v of all) {
  const n = norm(v.en);
  if (seenEn.has(v.en.toLowerCase()) || seenNorm.has(n) || seenEl.has(lowerEl(v.el))) { skipped.push(v.en); continue; }
  seenEn.add(v.en.toLowerCase()); seenNorm.add(n); seenEl.add(lowerEl(v.el));
  for (const [k, x] of Object.entries({ en: v.en, el: v.el, group: v.group, equipment: v.equipment, category: v.category, instr: v.instr, instrEn: v.instrEn }))
    if (!x || /\s{2}|^\s|\s$|undefined|null/.test(x)) throw new Error(`${v.family}: κακό πεδίο ${k} στο «${v.en}»: ${JSON.stringify(x)}`);
  if (!LEVEL[v.level]) throw new Error(`${v.en}: επίπεδο ${v.level}`);
  rows.push({ n: v.el, e: v.en, g: v.group, s: v.sec.filter((m) => m !== v.group), q: v.equipment, l: LEVEL[v.level], c: v.category, i: v.instr, ie: v.instrEn });
}

const byLevel = Object.groupBy(rows, (r) => r.l);
const byCat = Object.groupBy(rows, (r) => r.c);
console.log(`${all.length} παραλλαγές, ${skipped.length} υπάρχουν ήδη, ${rows.length} νέες ασκήσεις`);
console.log("επίπεδα:", Object.fromEntries(Object.entries(byLevel).map(([k, v]) => [k, v.length])));
console.log("κατηγορίες:", Object.fromEntries(Object.entries(byCat).map(([k, v]) => [k, v.length])));
if (check) process.exit(0);

const dir = new URL("variants/sql/", seed);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const LIMIT = 700_000;
const chunks = [[]];
let size = 0;
for (const r of rows) {
  const len = JSON.stringify(r).length + 2;
  if (size + len > LIMIT && chunks.at(-1).length) { chunks.push([]); size = 0; }
  chunks.at(-1).push(r); size += len;
}
chunks.forEach((c, i) => {
  const name = `variants-${String(i + 1).padStart(2, "0")}.sql`;
  const body = JSON.stringify(c).replace(/\},\{/g, "},\n{");
  if (body.includes("$variants$")) throw new Error("Μη έγκυρο κείμενο");
  writeFileSync(new URL(name, dir), `-- ΠΑΡΑΓΕΤΑΙ ΑΥΤΟΜΑΤΑ από scripts/gen-variants-sql.mjs. Μην το επεξεργάζεστε με το χέρι.
-- Παραλλαγές ασκήσεων ${i + 1}/${chunks.length}: ${c.length} ασκήσεις. Ασφαλές να ξανατρέξει (όσες υπάρχουν παραλείπονται).
select public.load_exercises($variants$${body}$variants$::jsonb, 'biofitness-variants') as added;
`);
  console.log(name, c.length, "ασκήσεις,", Math.round(Buffer.byteLength(body) / 1024), "KB");
});
