// Lists Greek UI text in src/ that has no English translation yet.
// Run: npm run i18n:check   (exits with code 1 if something is missing)
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const GREEK = /[Ͱ-Ͽἀ-῿]/;
const STRING = /"((?:[^"\\\n]|\\.)*)"/g;

// Files that hold data rather than UI text.
const SKIP_FILES = ["src/lib/i18n/", "src/lib/import.ts", "src/lib/library.tsx", "src/lib/health-form.ts", "src/lib/nutrition/sports.ts"];
// Greek text that is intentionally not translated (or translated inline).
const IGNORE = new Set(["ΕΛ", "Ελληνικά", "χιλ.", "Δεν υπάρχουν δεδομένα.", "CRM και προγράμματα προπόνησης BioFitness",
  "μαριος", "Μάριος", // example in a comment of member-picker.tsx
  "άέήίόύώϊϋΐΰς", "αεηιουωιυιυσ", // accent-folding alphabet in library.tsx
]);

const keys = new Set();
const missing = new Map();
for (const f of ["src/lib/i18n/en.ts", "src/lib/i18n/en-library.ts", "src/lib/i18n/en-rehab.ts", "src/lib/i18n/en-catalog.ts", "src/lib/i18n/en-calendar.ts", "src/lib/i18n/en-payments.ts", "src/lib/i18n/en-usability.ts"]) {
  for (const m of readFileSync(f, "utf8").matchAll(/"((?:[^"\\]|\\.)*)"\s*:/g)) keys.add(JSON.parse(`"${m[1]}"`));
}
// The library lists are data, but their values are shown through t().
for (const m of readFileSync("src/lib/library.tsx", "utf8").matchAll(STRING)) {
  check(m[1], "src/lib/library.tsx");
}

function check(text, file) {
  if (!GREEK.test(text) || IGNORE.has(text) || keys.has(text)) return;
  if (!missing.has(text)) missing.set(text, file);
}

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(p) && !SKIP_FILES.some((s) => p.startsWith(s))) {
      for (const line of readFileSync(p, "utf8").split("\n")) {
        const s = line.trim();
        if (s.startsWith("//") || s.startsWith("*") || s.includes("i18n-ignore")) continue;
        for (const m of line.matchAll(STRING)) check(m[1], p);
      }
    }
  }
}
walk("src");

if (missing.size) {
  console.log(`${missing.size} Greek text(s) without English translation (add them to src/lib/i18n/en.ts):`);
  for (const [text, file] of missing) console.log(`  ${file}: ${JSON.stringify(text)}`);
  process.exit(1);
}
console.log(`OK: ${keys.size} translations, nothing missing.`);
