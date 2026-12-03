// Παράγει το supabase/seed/fedb.sql από το free-exercise-db (vendor/) και τα ελληνικά ονόματα (fedb-el.txt).
// Χρήση: node scripts/gen-fedb-sql.mjs   (εκτελείται ξανά με ασφάλεια)
import { readFileSync, writeFileSync } from "node:fs";

const seed = new URL("../supabase/seed/", import.meta.url);
const COMMIT = "f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5";
const IMG = `https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@${COMMIT}/exercises/`;

const MUSCLE = {
  abdominals: "Κοιλιακοί", hamstrings: "Οπίσθιοι μηριαίοι", adductors: "Προσαγωγοί", abductors: "Γλουτοί",
  quadriceps: "Τετρακέφαλοι", biceps: "Δικέφαλα", triceps: "Τρικέφαλα", shoulders: "Ώμοι", traps: "Ώμοι",
  chest: "Στήθος", "middle back": "Πλάτη", lats: "Πλάτη", "lower back": "Μέση", calves: "Γάμπες",
  glutes: "Γλουτοί", forearms: "Πήχεις", neck: "Αυχένας",
};
const EQUIP = {
  "body only": "Σωματικό βάρος", machine: "Μηχάνημα", "foam roll": "Foam roller", kettlebells: "Kettlebell",
  dumbbell: "Αλτήρες", cable: "Τροχαλία", barbell: "Μπάρα", bands: "Λάστιχο", "medicine ball": "Medicine ball",
  "exercise ball": "Fitball", "e-z curl bar": "Μπάρα EZ",
};
const CATEGORY = {
  strength: "Δύναμη", stretching: "Διάταση", plyometrics: "Πλειομετρικά", strongman: "Λειτουργική",
  powerlifting: "Δύναμη", cardio: "Καρδιο", "olympic weightlifting": "Ολυμπιακή άρση",
};
const LEVEL = { beginner: "beginner", intermediate: "intermediate", expert: "advanced" };

function equipment(e) {
  const n = e.name.toLowerCase();
  if (n.includes("smith")) return "Smith";
  if (e.equipment && EQUIP[e.equipment]) return EQUIP[e.equipment];
  if (n.includes("sled") || n.includes("prowler")) return "Έλκηθρο";
  if (n.includes("suspended") || n.includes("with straps")) return "TRX";
  if (n.includes("plate")) return "Δίσκος";
  if (n.includes("battling rope")) return "Battle rope";
  if (n.includes("box") || n.includes("bench")) return "Box";
  if (n.includes("cone") || n.includes("hurdle")) return "Κώνοι";
  if (n.includes("chain")) return "Αλυσίδες";
  if (n.includes("tire")) return "Λάστιχο τρακτέρ";
  if (n.includes("trap bar")) return "Μπάρα hex";
  if (n.includes("muscle up") || n.includes("chin") || n.includes("pull-up") || n.includes("hang")) return "Μονόζυγο";
  if (n.includes("dip") || n.includes("parallel bar")) return "Δίζυγο";
  if (e.equipment === "other") return "Άλλο";
  return "Σωματικό βάρος";
}

const q = (v) => (v === null || v === undefined || v === "" ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const arr = (xs) => (xs.length ? `array[${xs.map(q).join(", ")}]` : "'{}'::text[]");

const data = JSON.parse(readFileSync(new URL("vendor/free-exercise-db.json", seed), "utf8"));
const own = new Set(
  readFileSync(new URL("exercises.txt", seed), "utf8").split("\n")
    .filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.split("|")[0].trim().toLowerCase()),
);
const el = new Map();
for (const line of readFileSync(new URL("fedb-el.txt", seed), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [i, name, key] = line.split("|").map((s) => s.trim());
  el.set(Number(i), { name, key: key?.startsWith("@") ? key.slice(1) : null });
}
if (el.size !== data.length) throw new Error(`fedb-el.txt έχει ${el.size} γραμμές, το dataset ${data.length}`);

const rows = [];
const seen = new Set();
let merged = 0;
data.forEach((e, i) => {
  const t = el.get(i);
  if (!t) throw new Error(`Λείπει μετάφραση για ${i} ${e.name}`);
  let nameEn = t.key ?? e.name;
  let nameEl = t.name;
  if (t.name.startsWith("=")) {
    nameEn = t.name.slice(1);
    if (!own.has(nameEn.toLowerCase())) throw new Error(`${i}: άγνωστο κλειδί ${nameEn}`);
  }
  if (own.has(nameEn.toLowerCase())) merged++;
  if (seen.has(nameEn.toLowerCase())) return; // ίδια άσκηση δύο φορές: κρατάμε την πρώτη
  seen.add(nameEn.toLowerCase());
  if (nameEl.startsWith("=")) nameEl = nameEn; // αγνοείται: υπάρχει ήδη
  const category = CATEGORY[e.category] ?? "Δύναμη";
  const smr = /-SMR$/.test(e.name);
  const group = e.category === "cardio" ? "Καρδιο" : MUSCLE[e.primaryMuscles[0]] ?? "Ολόσωμη";
  const secondary = [...new Set([...e.primaryMuscles.slice(1), ...e.secondaryMuscles].map((m) => MUSCLE[m]).filter((m) => m && m !== group))];
  rows.push(
    `  (${[nameEl, nameEn, group].map(q).join(", ")}, ${arr(secondary)}, ${q(equipment(e))}, ${q(LEVEL[e.level] ?? "beginner")}, ` +
      `${q(smr ? "Αποκατάσταση" : category)}, ${q(e.instructions.join("\n"))}, ${arr(e.images.map((p) => IMG + p))}, 'free-exercise-db')`,
  );
});

const sql = [
  "-- ΠΑΡΑΓΕΤΑΙ ΑΥΤΟΜΑΤΑ από scripts/gen-fedb-sql.mjs. Μην το επεξεργάζεστε με το χέρι.",
  `-- free-exercise-db (Unlicense): ${data.length} ασκήσεις, ${merged} υπάρχουν ήδη και παίρνουν μόνο φωτογραφίες/οδηγίες.`,
  "insert into public.exercises (name, name_en, muscle_group, secondary_muscles, equipment, level, category, instructions_en, image_urls, source) values",
  rows.join(",\n"),
  "on conflict (lower(name_en)) where name_en is not null do update set",
  "  image_urls = case when public.exercises.image_urls = '{}' then excluded.image_urls else public.exercises.image_urls end,",
  "  instructions_en = coalesce(public.exercises.instructions_en, excluded.instructions_en);",
  "",
].join("\n");
writeFileSync(new URL("fedb.sql", seed), sql);
console.log(`OK: ${rows.length} γραμμές, ${merged} συγχωνεύσεις με υπάρχουσες, ${rows.length - merged} νέες`);
