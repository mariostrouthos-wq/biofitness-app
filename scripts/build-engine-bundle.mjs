// Builds the program engine (src/lib/engine) for apps without a build step, such as Anatomy 3D Ultimate.
// Writes two plain scripts into the folder given (default: dist/engine/):
//   program-engine.js  window.ProgramEngine: generate, expandWeeks, phaseSummary, nextLoad, attendance, easierVariants,
//                      e1rm, newRecords, recordMsg, warmupSets,
//                      sanitizeProfile, render and the label tables.
//   program-data.js    window.PROGRAM_DATA: the tagged library, Greek exercise names (by English name)
//                      and English text for every Greek sentence the engine writes.
// Run: node scripts/build-engine-bundle.mjs [out folder]
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = new URL("..", import.meta.url);
const outDir = resolve(process.argv[2] ?? new URL("dist/engine/", root).pathname);
const FILES = ["types", "evidence", "pools", "safety", "profile", "generate", "weeks", "adjust", "records"];

// 1. Compile to CommonJS and join the modules behind a small require().
const tmp = mkdtempSync(join(tmpdir(), "engine-bundle-"));
execFileSync("npx", ["tsc", ...FILES.map((f) => `src/lib/engine/${f}.ts`), "--outDir", tmp, "--module", "commonjs", "--target", "es2020",
  "--strict", "--skipLibCheck", "--moduleResolution", "node", "--removeComments"], { stdio: "inherit", cwd: root });
const modules = FILES.map((f) => `"./${f}": function (module, exports, require) {\n${readFileSync(join(tmp, `${f}.js`), "utf8")}\n}`).join(",\n");
rmSync(tmp, { recursive: true, force: true });
const version = readFileSync(new URL("src/lib/engine/generate.ts", root), "utf8").match(/ENGINE_VERSION = "([^"]+)"/)[1];

const engine = `/* Program engine ${version}: GENERATED from biofitness-app/src/lib/engine by scripts/build-engine-bundle.mjs. Do not edit by hand. */
(function () {
  var defs = {
${modules}
  };
  var cache = {};
  function req(name) {
    var key = name.replace(/\\.js$/, "");
    if (cache[key]) return cache[key].exports;
    var module = (cache[key] = { exports: {} });
    defs[key](module, module.exports, req);
    return module.exports;
  }
  var g = req("./generate"), w = req("./weeks"), a = req("./adjust"), rc = req("./records"), p = req("./pools"), pr = req("./profile"), ev = req("./evidence"), sf = req("./safety");
  /** Text of an engine message. t(greek, vars) translates a Greek sentence; exName gives an exercise's display name. */
  function render(msg, t, exName) {
    exName = exName || function (n) { return n; };
    var vars = Object.assign({}, msg.v || {});
    Object.keys(msg.tv || {}).forEach(function (k) { vars[k] = t(msg.tv[k]); });
    Object.keys(msg.ex || {}).forEach(function (k) { vars[k] = exName(msg.ex[k]); });
    Object.keys(msg.exList || {}).forEach(function (k) { vars[k] = msg.exList[k].map(exName).join(", "); });
    return t(t(msg.k, vars), vars);
  }
  window.ProgramEngine = {
    version: ${JSON.stringify(version)},
    generate: g.generate, expandWeeks: w.expandWeeks, phaseSummary: w.phaseSummary, PHASE_LABEL: w.PHASE_LABEL,
    nextLoad: a.nextLoad, attendance: a.attendance, easierVariants: a.easierVariants, readiness: a.readiness,
    swapOptions: a.swapOptions, loadFromTest: a.loadFromTest, learnPrefs: a.learnPrefs,
    e1rm: rc.e1rm, sessionE1rm: rc.sessionE1rm, newRecords: rc.newRecords, recordMsg: rc.recordMsg, warmupSets: rc.warmupSets,
    sanitizeProfile: pr.sanitizeProfile, GOALS: pr.GOALS, LEVELS: pr.LEVELS, DEFAULT_PROFILE: pr.DEFAULT_PROFILE,
    GOAL_LABEL: g.GOAL_LABEL, LEVEL_LABEL: g.LEVEL_LABEL, EQUIPMENT: p.EQUIPMENT, REGIONS: p.REGIONS, REGION_LABEL: p.REGION_LABEL, REHAB_SAFE: p.REHAB_SAFE, PREHAB: p.PREHAB,
    CONDITIONS: p.CONDITIONS, CONDITION_LABEL: p.CONDITION_LABEL, POOL_MUSCLES: p.POOL_MUSCLES,
    MOVES: p.MOVES, MOVE_LABEL: p.MOVE_LABEL, FOCUS: p.FOCUS, SPORTS: p.SPORTS,
    jointLoad: sf.jointLoad, blockedBy: sf.blockedBy, blockLabel: sf.blockLabel, directMuscles: sf.directMuscles, skipsMuscle: sf.skipsMuscle, safeSwap: sf.safeSwap, guardItems: sf.guardItems,
    ALL_TOKENS: p.ALL_TOKENS,
    SOURCES: ev.SOURCES, sourceLabel: ev.sourceLabel, citedSources: ev.citedSources,
    render: render,
  };
})();
`;

// 2. Data: library, Greek names, English text.
const library = JSON.parse(readFileSync(new URL("src/lib/engine/library.json", root), "utf8"));
const seed = new URL("supabase/seed/", root);
const read = (rel) => readFileSync(new URL(rel, seed), "utf8");
const el = new Map();
const put = (en, gr) => { if (en && gr && !el.has(en.toLowerCase())) el.set(en.toLowerCase(), gr); };
const txt = (text) => text.split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.split("|").map((s) => s.trim()));
for (const [en, gr] of [...txt(read("exercises.txt")), ...txt(read("catalog/exercises.txt"))]) put(en, gr);
for (const f of readdirSync(new URL("rehab/", seed)).filter((f) => /^exercises-.*\.txt$/.test(f))) for (const [en, gr] of txt(read(`rehab/${f}`))) put(en, gr);
for (const m of read("fedb.sql").matchAll(/^ {2}\('((?:[^']|'')*)', '((?:[^']|'')*)'/gm)) put(m[2].replace(/''/g, "'"), m[1].replace(/''/g, "'"));
for (const f of readdirSync(new URL("variants/sql/", seed)).filter((f) => f.endsWith(".sql"))) {
  for (const r of JSON.parse(read(`variants/sql/${f}`).split("$variants$")[1])) put(r.e, r.n);
}
const wanted = new Set([...library.map((e) => e.n), ...readFileSync(new URL("src/lib/engine/pools.ts", root), "utf8").matchAll(/"([A-Z][^"]+)"/g)].map((x) => (typeof x === "string" ? x : x[1]).toLowerCase()));
for (const m of readFileSync(new URL("src/lib/engine/generate.ts", root), "utf8").matchAll(/"([A-Z][A-Za-z' -]+)"/g)) wanted.add(m[1].toLowerCase());
const names = Object.fromEntries([...el].filter(([k]) => wanted.has(k)));

// English: every entry of en.ts whose Greek text appears in the engine's source or in the profile form's labels.
const enSrc = ["en", "en-catalog", "en-library", "en-rehab"].map((f) => readFileSync(new URL(`src/lib/i18n/${f}.ts`, root), "utf8")).join("\n");
const engineSrc = [...FILES.map((f) => `src/lib/engine/${f}.ts`), "src/app/(staff)/members/[id]/generate/labels.ts"]
  .map((f) => readFileSync(new URL(f, root), "utf8")).join("\n");
const en = {};
for (const m of enSrc.matchAll(/^\s*"((?:[^"\\]|\\.)*)":\s*"((?:[^"\\]|\\.)*)",?$/gm)) {
  const k = JSON.parse(`"${m[1]}"`);
  if (!(k in en) && /[α-ωΑ-Ω]/.test(k) && engineSrc.includes(JSON.stringify(k).slice(1, -1))) en[k] = JSON.parse(`"${m[2]}"`);
}

const data = `/* Program engine ${version} data: GENERATED by biofitness-app/scripts/build-engine-bundle.mjs. Do not edit by hand. */
window.PROGRAM_DATA = ${JSON.stringify({ version, library, el: names, en })};
`;
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "program-engine.js"), engine);
writeFileSync(join(outDir, "program-data.js"), data);
console.log(`${outDir}: program-engine.js ${Math.round(engine.length / 1024)} KB, program-data.js ${Math.round(data.length / 1024)} KB`
  + ` (${library.length} library exercises, ${Object.keys(names).length} Greek names, ${Object.keys(en).length} English sentences)`);
