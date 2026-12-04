// Απώλεια βάρους, γενική φυσική κατάσταση, σύντομες προπονήσεις, επιστροφή μετά από διακοπή,
// προπόνηση στο σπίτι (6 είδη εξοπλισμού), calisthenics, functional fitness, HIIT, σώματα ασφαλείας.
import { b, j, fmt, lvlIdx, LEVEL_TXT, CTX, GOAL, day, program, describe, it, timed, perWeek, warmup, perLeg, perSide, RPE_NOTE, adapt } from "./lib.mjs";

const S = (pool, role, k = 0, o = {}) => [pool, role, k, o];
const LV3 = ["b", "i", "a"];

function mk({ key, name, l, intro, weeks, prog, days, dpw, goal, sport = null, condition = null, notes = null, aud = true }) {
  return program({ key, name, level: l, goal, sport, condition, notes, days_per_week: dpw ?? days.length, weeks, description: describe(aud ? j(" ", intro, AUD[l]) : intro, prog, [RPE_NOTE]), days });
}
const AUD = {
  b: b("Επίπεδο: αρχάριος ή επιστροφή μετά από μεγάλη διακοπή.", "Level: beginner or returning after a long break."),
  i: b("Επίπεδο: μέσο, με 6+ μήνες τακτικής άσκησης.", "Level: intermediate, with 6+ months of regular exercise."),
  a: b("Επίπεδο: προχωρημένο, με καλή τεχνική και φυσική κατάσταση.", "Level: advanced, with good technique and conditioning."),
  e: b("Επίπεδο: ελίτ/αγωνιστικό.", "Level: elite/competitive."),
};

// ---------------------------------------------------------------- καρδιο (διαλειμματικά/σταθερά)
const COND = { gym: ["Air Bike", "Rowing Machine", "Ski Erg", "Treadmill Run"], machines: ["Elliptical", "Stationary Bike", "Stair Climber", "Rowing Machine"], free: ["Jump Rope", "Kettlebell Swing", "Burpee", "Mountain Climber"] };
const hard = (work, easy) => b(`${work} δυνατά / ${easy} χαλαρά`, `${work} hard / ${easy} easy`);
export function intervals(ctx, l, k = 0) {
  const ex = (COND[ctx] ?? COND.free)[k % 4];
  const li = lvlIdx(l);
  const rounds = [6, 8, 10, 12][li];
  const [w, e] = [["20″", "40″"], ["30″", "30″"], ["40″", "20″"], ["40″", "20″"]][li];
  return timed(ex, rounds, w, 0, { note: hard(w, e), load: "RPE 8-9" });
}
export function steady(ctx, minutes, k = 0) {
  const ex = ({ gym: ["Incline Treadmill Walk", "Stationary Bike", "Elliptical", "Rowing Machine"], machines: ["Incline Treadmill Walk", "Elliptical", "Stationary Bike", "Stair Climber"], free: ["Brisk Walking", "Jump Rope", "Brisk Walking", "Brisk Walking"] }[ctx] ?? ["Brisk Walking"])[k % 4];
  return timed(ex, 1, `${minutes}′`, 0, { load: b("ζώνη 2 (μπορείς να μιλάς)", "zone 2 (you can talk)") });
}
const cooldown = () => [it("Hip Flexor Stretch", 1, perSide("30″"), 0, { note: b("αποθεραπεία", "cool-down") }), it("Child's Pose", 1, null, 0, { duration: "45″", note: b("αποθεραπεία", "cool-down") })];

// συνταγή κυκλώματος/υπερσειρών για απώλεια βάρους
const rxF = (l) => (role) => {
  const li = lvlIdx(l);
  if (role === "main") return { sets: [2, 3, 4, 4][li], reps: ["10-12", "8-12", "8-10", "6-10"][li], rest: [60, 75, 90, 90][li], load: ["RIR 3", "RIR 2", "RIR 1-2", "RIR 1"][li] };
  if (role === "sec") return { sets: [2, 3, 3, 4][li], reps: ["12", "10-12", "10-12", "10-12"][li], rest: [45, 60, 60, 60][li], load: "RIR 2" };
  if (role === "iso") return { sets: [2, 2, 3, 3][li], reps: "12-15", rest: 45, load: "RIR 1-2" };
  if (role === "core") return { sets: [2, 3, 3, 3][li], reps: "12", rest: 30 };
  throw new Error(role);
};
const ss = (slots) => slots.map((s, i) => (Array.isArray(s) && s[1] !== "core" ? [s[0], s[1], s[2] ?? 0, { ...(s[3] ?? {}), ss: String.fromCharCode(65 + Math.floor(i / 2)) }] : s));

// ---------------------------------------------------------------- απώλεια βάρους
const FAT_PROG = {
  b: [b("Εβδ. 1-2: συνήθεια: 3 προπονήσεις + 6.000-8.000 βήματα την ημέρα.", "Wk 1-2: build the habit: sessions as planned + 6,000-8,000 steps a day."), b("Εβδ. 3-6: +1 επανάληψη ή +1 γύρος διαλειμμάτων την εβδομάδα, βήματα 8.000-10.000.", "Wk 3-6: +1 rep or +1 interval round each week, steps 8,000-10,000."), b("Εβδ. 7-8: RIR 2 στα βάρη, +5′ στο σταθερό καρδιο.", "Wk 7-8: RIR 2 on weights, +5′ of steady cardio."), b("Διατροφή: έλλειμμα ~300-500 kcal και πρωτεΐνη 1,6-2 g/kg. Στόχος -0,5 έως -1% σωματικού βάρους/εβδ.", "Nutrition: ~300-500 kcal deficit and 1.6-2 g/kg protein. Target -0.5 to -1% body weight per week.")],
  i: [b("Εβδ. 1-3: βάρη με διπλή πρόοδο, διαλείμματα όπως γράφονται.", "Wk 1-3: weights with double progression, intervals as written."), b("Εβδ. 4: ελαφριά εβδομάδα (-1 σετ, -2 γύροι).", "Wk 4: light week (-1 set, -2 rounds)."), b("Εβδ. 5-8: +2 γύροι διαλειμμάτων, βήματα 10.000+.", "Wk 5-8: +2 interval rounds, steps 10,000+."), b("Εβδ. 9-10: διατήρηση και μέτρηση (βάρος, μέση, φωτογραφίες).", "Wk 9-10: maintain and measure (weight, waist, photos)."), b("Διατροφή: έλλειμμα ~400-600 kcal, πρωτεΐνη 1,8-2,2 g/kg.", "Nutrition: ~400-600 kcal deficit, 1.8-2.2 g/kg protein.")],
  a: [b("Τα βάρη μένουν βαριά (RIR 1-2) για να κρατηθεί η μυϊκή μάζα.", "Weights stay heavy (RIR 1-2) to keep muscle mass."), b("Εβδ. 1-4: διαλείμματα 2×/εβδ., εβδ. 5-8: 3×/εβδ., εβδ. 9-12: προσθήκη 20′ ζώνης 2 μετά από 2 προπονήσεις.", "Wk 1-4: intervals 2×/wk, wk 5-8: 3×/wk, wk 9-12: add 20′ of zone 2 after 2 sessions."), b("Κάθε 4η εβδομάδα: «διάλειμμα διατροφής» στις θερμίδες συντήρησης.", "Every 4th week: a 'diet break' at maintenance calories."), b("Στόχος -0,5 έως -0,8% σωματικού βάρους/εβδ.", "Target -0.5 to -0.8% body weight per week.")],
};
const FAT_INTRO = b("Πρόγραμμα απώλειας λίπους με διατήρηση μυϊκής μάζας: βάρη σε υπερσειρές (Α1-Α2 εναλλάξ, διάλειμμα μετά το ζευγάρι) για να μείνει η καρδιά ψηλά, και διαλειμματικό ή σταθερό καρδιο.", "Fat-loss plan that keeps muscle: weights in supersets (A1-A2 alternating, rest after the pair) to keep the heart rate up, plus interval or steady cardio.");
function fatLoss() {
  const out = [];
  const cfg = { b: [2, 3, 4], i: [3, 4, 5], a: [3, 4, 5] };
  for (const l of LV3) for (const dpw of cfg[l]) for (const ctx of ["gym", "machines", "free"]) {
    const bg = l === "b";
    const o = { ctx, l, rx: rxF(l), used: new Set() };
    const fbA = ss([S(bg ? "squatB" : "squat", "main"), S(bg ? "hpushB" : "hpush", "main"), S(bg ? "hingeB" : "hinge", "sec"), S("hpull", "sec"), S("coreAntiExt", "core")]);
    const fbB = ss([S("lunge", "main"), S("vpull", "main"), S("glute", "sec"), S("vpush", "sec"), S("coreAntiRot", "core")]);
    const fbC = ss([S(bg ? "hingeB" : "hinge", "main", 1), S("inclinePush", "main"), S("squat2", "sec"), S("hpull", "sec", 1), S("coreFlex", "core")]);
    const W = (t, slots, warm, extra) => { const d = day(t, slots, { ...o, warm }); d.items.push(...extra); return d; };
    const condDay = (t, k) => ({ title: t, items: [...warmup("full", ctx), intervals(ctx, l, k), ...day("", [S("coreAntiExt", "core", 1), S("coreFlex", "core", 1), S("coreAntiRot", "core", 1)], o).items, steady(ctx, bg ? 15 : 20, k)] });
    let days;
    const A = b("Ολόσωμη Α + διαλείμματα", "Full body A + intervals"), B = b("Ολόσωμη Β + σταθερό καρδιο", "Full body B + steady cardio"), C = b("Ολόσωμη Γ + διαλείμματα", "Full body C + intervals");
    if (dpw === 2) days = [W(A, fbA, "full", [intervals(ctx, l)]), W(B, fbB, "full", [steady(ctx, 15)])];
    else if (dpw === 3) days = [W(A, fbA, "full", [intervals(ctx, l)]), W(B, fbB, "full", [steady(ctx, 20, 1)]), W(C, fbC, "full", [intervals(ctx, l, 2)])];
    else if (dpw === 4 && bg) days = [W(A, fbA, "full", [steady(ctx, 10)]), condDay(b("Καρδιο & κορμός", "Cardio & core"), 1), W(B, fbB, "full", [steady(ctx, 10, 2)]), condDay(b("Καρδιο & κορμός Β", "Cardio & core B"), 3)];
    else {
      const up = ss([S("hpush", "main"), S("hpull", "main"), S("vpush", "sec"), S("vpull", "sec"), S("lat", "iso"), S("rear", "iso")]);
      const lo = ss([S("squat", "main"), S("hinge", "main"), S("lunge", "sec"), S("hamCurl", "iso"), S("coreFlex", "core")]);
      days = [W(b("Πάνω σώμα + διαλείμματα", "Upper body + intervals"), up, "upper", [intervals(ctx, l)]), W(b("Κάτω σώμα + σταθερό καρδιο", "Lower body + steady cardio"), lo, "lower", [steady(ctx, 15)]),
        dpw === 5 ? condDay(b("Μεταβολικό κύκλωμα & κορμός", "Metabolic circuit & core"), 1) : null,
        W(b("Ολόσωμη + διαλείμματα", "Full body + intervals"), fbC, "full", [intervals(ctx, l, 2)]),
        W(b("Ολόσωμη Β + σταθερό καρδιο", "Full body B + steady cardio"), fbB, "full", [steady(ctx, 20, 1)])].filter(Boolean);
      if (dpw === 4) {
        // 4 ημέρες: πάνω/κάτω ×2 με διαφορετικές ασκήσεις και σταθερό/διαλειμματικό καρδιο εναλλάξ.
        const up2 = ss([S("inclinePush", "main"), S("hpull", "main", 2), S("vpush", "sec", 1), S("vpull", "sec", 2), S("chestIso", "iso"), S("biceps", "iso")]);
        const lo2 = ss([S("hinge", "main", 2), S("squat2", "main", 1), S("glute", "sec"), S("quadIso", "iso"), S("calf", "iso"), S("coreAntiRot", "core")]);
        days = [days[0], days[1], W(b("Πάνω σώμα Β + σταθερό καρδιο", "Upper body B + steady cardio"), up2, "upper", [steady(ctx, 20, 2)]), W(b("Κάτω σώμα Β + διαλείμματα", "Lower body B + intervals"), lo2, "lower", [intervals(ctx, l, 3)])];
      }
    }
    out.push(mk({ key: `cat-fat-${dpw}d-${ctx}-${l}`, l, weeks: { b: 8, i: 10, a: 12 }[l], goal: GOAL.fat, prog: FAT_PROG[l], intro: j(" ", FAT_INTRO, fmt(b("Εξοπλισμός: {0}.", "Equipment: {0}."), CTX[ctx].label)),
      name: j(" · ", GOAL.fat, LEVEL_TXT[l], fmt(b("{0} ημέρες", "{0} days"), dpw), CTX[ctx].label), days }));
  }
  return out;
}

// ---------------------------------------------------------------- γενική φυσική κατάσταση
const rxG = (l) => (role) => {
  const li = lvlIdx(l);
  if (role === "main") return { sets: [2, 3, 3][li], reps: ["10-12", "8-12", "6-10"][li], rest: [75, 90, 120][li], load: ["RIR 3", "RIR 2", "RIR 2"][li] };
  if (role === "sec") return { sets: [2, 3, 3][li], reps: "10-12", rest: [60, 75, 90][li], load: "RIR 2" };
  if (role === "iso") return { sets: 2, reps: "12-15", rest: 45 };
  if (role === "core") return { sets: [2, 3, 3][li], reps: ["8-10", "10-12", "12-15"][li], rest: 45 };
  if (role === "plyo") return { sets: 3, reps: "5", rest: 60 };
  throw new Error(role);
};
function fitness() {
  const out = [];
  const prog = {
    b: [b("Εβδ. 1-2: χαμηλή ένταση, έμφαση στην τεχνική.", "Wk 1-2: low intensity, focus on technique."), b("Εβδ. 3-6: +1 επανάληψη/εβδ., +5′ καρδιο κάθε 2 εβδομάδες.", "Wk 3-6: +1 rep/wk, +5′ cardio every 2 weeks."), b("Εβδ. 7-8: μικρή αύξηση βάρους, επαναξιολόγηση (κάμψεις, plank, 6′ περπάτημα).", "Wk 7-8: small load increase, reassess (push-ups, plank, 6-minute walk).")],
    i: [b("Εβδ. 1-4: διπλή πρόοδος στα βάρη, καρδιο ζώνη 2.", "Wk 1-4: double progression on weights, zone-2 cardio."), b("Εβδ. 5: ελαφριά.", "Wk 5: light week."), b("Εβδ. 6-9: μία συνεδρία καρδιο γίνεται διαλειμματική.", "Wk 6-9: one cardio block becomes intervals."), b("Εβδ. 10: επαναξιολόγηση.", "Wk 10: reassess.")],
    a: [b("Κύκλοι 4 εβδομάδων: 3 πρόοδος + 1 ελαφριά.", "4-week cycles: 3 progressing + 1 light."), b("Δύναμη: +2,5% όταν βγαίνουν όλα τα σετ με RIR 2.", "Strength: +2.5% when all sets are done at RIR 2."), b("Καρδιο: 80% χαμηλή ένταση, 20% υψηλή.", "Cardio: 80% low intensity, 20% high.")],
  };
  for (const l of LV3) for (const dpw of [2, 3, 4]) for (const ctx of ["gym", "machines"]) {
    const o = { ctx, l, rx: rxG(l), used: new Set() };
    const bg = l === "b";
    const mkDay = (t, slots, warm, extra) => { const d = day(t, slots, { ...o, warm }); d.items.push(...extra, ...cooldown()); return d; };
    const full1 = [S(bg ? "squatB" : "squat", "main"), S(bg ? "hpushB" : "hpush", "main"), S("hpull", "sec"), S("glute", "sec"), S("coreAntiExt", "core")];
    const full2 = [S(bg ? "hingeB" : "hinge", "main"), S("vpull", "main"), S("lunge", "sec"), S("vpush", "sec"), S("coreAntiRot", "core")];
    const full3 = [S("squat2", "main"), S("inclinePush", "sec"), S("hpull", "sec", 1), S("hamCurl", "iso"), S("rear", "iso"), S("coreFlex", "core")];
    const full4 = [l === "a" ? S("jumpV", "plyo") : null, S("hinge", "main", 1), S("hpush", "sec", 1), S("vpull", "sec", 1), S("carry", "core"), S("calf", "iso")];
    const days = [mkDay(b("Ημέρα 1 · Δύναμη + καρδιο", "Day 1 · Strength + cardio"), full1, "full", [steady(ctx, 15)]),
      mkDay(b("Ημέρα 2 · Δύναμη + καρδιο", "Day 2 · Strength + cardio"), full2, "full", [l === "a" ? intervals(ctx === "machines" ? "machines" : "gym", "i", 1) : steady(ctx, 15, 1)]),
      mkDay(b("Ημέρα 3 · Δύναμη + καρδιο", "Day 3 · Strength + cardio"), full3, "full", [steady(ctx, 20, 2)]),
      mkDay(b("Ημέρα 4 · Αθλητική + καρδιο", "Day 4 · Athletic + cardio"), full4, "full", [intervals(ctx === "machines" ? "machines" : "gym", l, 3)])].slice(0, dpw);
    out.push(mk({ key: `cat-fit-${dpw}d-${ctx}-${l}`, l, weeks: { b: 8, i: 10, a: 12 }[l], goal: GOAL.fit, prog: prog[l],
      name: j(" · ", GOAL.fit, LEVEL_TXT[l], fmt(b("{0} ημέρες", "{0} days"), dpw), CTX[ctx].label),
      intro: b("Ισορροπημένο πρόγραμμα για υγεία και ευεξία: δύναμη σε όλο το σώμα, αερόβια και αποθεραπεία σε κάθε προπόνηση (~60′).", "A balanced plan for health and wellbeing: full-body strength, cardio and a cool-down in every session (~60′)."), days }));
  }
  // πρώτος μήνας, επιστροφή μετά από διακοπή
  for (const dpw of [2, 3]) {
    const o = { ctx: "machines", l: "b", rx: () => ({ sets: 2, reps: "12", rest: 60, load: b("άνετο βάρος (RIR 4)", "comfortable weight (RIR 4)") }), used: new Set() };
    const days = [day(b("Γνωριμία Α · Μηχανήματα", "Intro A · Machines"), [S("squatB", "main", 1), S("hpushB", "main", 1), S("vpull", "main", 1), S("hamCurl", "main"), S("coreAntiExt", "main")], { ...o, warm: "full" }),
      day(b("Γνωριμία Β · Μηχανήματα", "Intro B · Machines"), [S("quadIso", "main"), S("vpush", "main", 2), S("hpull", "main", 4), S("glute", "main", 1), S("coreAntiRot", "main", 3)], { ...o, warm: "full" }),
      day(b("Γνωριμία Γ · Ελεύθερα βάρη", "Intro C · Free weights"), [S("squatB", "main"), S("hpushB", "main"), S("hpull", "main", 1), S("hingeB", "main"), S("coreFlex", "main", 3)], { ...o, warm: "full" })].slice(0, dpw);
    days.forEach((d, i) => d.items.push(steady("machines", 10, i)));
    out.push(mk({ key: `cat-fit-first-month-${dpw}d-b`, l: "b", weeks: 4, goal: GOAL.fit,
      prog: [b("Εβδ. 1: 2 σετ, εκμάθηση ρυθμίσεων στα μηχανήματα.", "Wk 1: 2 sets, learn the machine settings."), b("Εβδ. 2: 2 σετ, λίγο πιο βαριά.", "Wk 2: 2 sets, a little heavier."), b("Εβδ. 3-4: 3 σετ, RIR 3. Μετά: πρόγραμμα αρχαρίων 8 εβδομάδων.", "Wk 3-4: 3 sets, RIR 3. Then: an 8-week beginner plan.")],
      name: j(" · ", GOAL.fit, LEVEL_TXT.b, fmt(b("Ο πρώτος μήνας στο γυμναστήριο, {0} ημέρες", "Your first month in the gym, {0} days"), dpw)),
      intro: b("Ομαλή είσοδος: μαθαίνεις μηχανήματα και βασικές κινήσεις με χαμηλή ένταση, ώστε να μην πονάς και να συνεχίσεις.", "A gentle start: learn the machines and basic movements at low intensity, so you don't get too sore and keep coming."), days }));
  }
  for (const l of LV3) {
    const o = { ctx: "gym", l, rx: rxG(l), used: new Set() };
    const days = [day(b("Επιστροφή Α", "Return A"), [S("squat2", "main"), S("hpushB", "main"), S("vpull", "sec"), S("hingeB", "sec"), S("coreAntiExt", "core")], { ...o, warm: "full" }),
      day(b("Επιστροφή Β", "Return B"), [S("lunge", "main"), S("hpull", "main"), S("vpush", "sec"), S("glute", "sec"), S("coreAntiRot", "core")], { ...o, warm: "full" }),
      day(b("Επιστροφή Γ", "Return C"), [S("hingeB", "main", 1), S("inclinePush", "main"), S("hpull", "sec", 1), S("quadIso", "iso"), S("coreFlex", "core")], { ...o, warm: "full" })];
    days.forEach((d, i) => d.items.push(steady("gym", 15, i)));
    out.push(mk({ key: `cat-fit-return-3d-${l}`, l, weeks: 6, goal: GOAL.fit,
      prog: [b("Εβδ. 1-2: 50-60% των παλιών βαρών, 2 σετ.", "Wk 1-2: 50-60% of your old loads, 2 sets."), b("Εβδ. 3-4: 70-80%, 3 σετ.", "Wk 3-4: 70-80%, 3 sets."), b("Εβδ. 5-6: 85-90% και επιστροφή στο κανονικό σου πρόγραμμα.", "Wk 5-6: 85-90% and back to your normal plan.")],
      name: j(" · ", GOAL.fit, LEVEL_TXT[l], b("Επιστροφή μετά από διακοπή (6 εβδομάδες)", "Coming back after a break (6 weeks)")),
      intro: b("Μετά από διακοπές, ασθένεια ή μήνες εκτός: η «μυϊκή μνήμη» φέρνει γρήγορα πίσω τη δύναμη, αρκεί να μην βιαστείς τις πρώτες 2 εβδομάδες.", "After holidays, illness or months off: muscle memory brings strength back fast, as long as you don't rush the first 2 weeks."), days }));
  }
  return out;
}

// ---------------------------------------------------------------- σύντομες προπονήσεις
const UNI = (ex, reps) => adapt(ex, { reps }, "i").reps;
function express() {
  const out = [];
  for (const l of LV3) for (const dpw of [3, 4]) for (const mins of [20, 30]) {
    const li = lvlIdx(l);
    const pool = [["squat2", "hpush", "hpull"], ["hinge", "vpush", "vpull"], ["lunge", "inclinePush", "hpull"], ["squat", "hpushB", "vpull"]];
    const days = [];
    for (let d = 0; d < dpw; d++) {
      const p = pool[d];
      const used = new Set();
      const ex = p.map((pl) => (pl === "hpushB" && l !== "b" ? "hpush" : pl)).map((pl) => {
        const n = day("", [S(pl, "x", d % 2)], { ctx: "gym", l, rx: () => ({}), used }).items[0].ex; used.add(n); return n;
      });
      const reps = ["10", "8", "6"][li];
      const items = mins === 20
        ? [it(ex[0], [4, 5, 6][li], UNI(ex[0], reps), 0, { note: b(`EMOM: ${reps} επαναλήψεις στην αρχή κάθε λεπτού, εναλλάξ με την επόμενη`, `EMOM: ${reps} reps at the top of every minute, alternating with the next`), ss: "A", load: "RIR 2" }),
          it(ex[1], [4, 5, 6][li], reps, 0, { ss: "A", load: "RIR 2" }), it(ex[2], [4, 5, 6][li], reps, 0, { ss: "A", load: "RIR 2" }),
          intervals("gym", l, d)]
        : [it(ex[0], 3, UNI(ex[0], ["10-12", "8-10", "6-8"][li]), 60, { ss: "A", load: "RIR 2" }), it(ex[1], 3, ["10-12", "8-10", "6-8"][li], 60, { ss: "A", load: "RIR 2" }),
          it(ex[2], 3, "10-12", 45, { ss: "B", load: "RIR 2" }), adapt(["Plank", "Side Plank", "Dead Bug", "Hollow Hold"][d], { ...it(["Plank", "Side Plank", "Dead Bug", "Hollow Hold"][d], 3, "10", 30), ss: "B" }, l), intervals("gym", l, d + 1)];
      days.push({ title: fmt(b("Γρήγορη προπόνηση {0} · {1}′", "Express workout {0} · {1}′"), d + 1, mins), items: [timed("Jumping Jacks", 1, "2′", 0, { note: b("ζέσταμα", "warm-up") }), ...items] });
    }
    out.push(mk({ key: `cat-fit-express${mins}-${dpw}d-${l}`, l, weeks: 8, goal: GOAL.fit,
      prog: [b("Κάθε εβδομάδα: λίγο περισσότερο βάρος ή 1 επιπλέον γύρος.", "Each week: a little more weight or 1 extra round."), b("Εβδ. 4 και 8: ίδιο πρόγραμμα με 20% λιγότερα σετ.", "Wk 4 and 8: same plan with 20% fewer sets.")],
      name: j(" · ", GOAL.fit, LEVEL_TXT[l], fmt(b("Γρήγορες προπονήσεις {0} λεπτών, {1} ημέρες", "Express {0}-minute workouts, {1} days"), mins, dpw)),
      intro: mins === 20 ? b("Για όσους έχουν ελάχιστο χρόνο: τρεις βασικές ασκήσεις σε EMOM (κάθε λεπτό) και ένα σύντομο διαλειμματικό. Συνολικά 20 λεπτά.", "For very little time: three key exercises as an EMOM (every minute on the minute) and a short interval finisher. 20 minutes total.")
        : b("Υπερσειρές με τις βασικές κινήσεις και σύντομο διαλειμματικό: ολοκληρωμένη προπόνηση σε 30 λεπτά.", "Supersets on the key movements and a short interval finisher: a complete workout in 30 minutes."), days }));
  }
  return out;
}

// ---------------------------------------------------------------- στο σπίτι
// [αρχάριος, μέσος, προχωρημένος] ανά κίνηση και εξοπλισμό
const HOME = {
  bw: { squat: ["Bodyweight Squat", "Bulgarian Split Squat", "Pistol Squat"], lunge: ["Reverse Lunge", "Bodyweight Walking Lunge", "Elevated Back Lunge"], hinge: ["Glute Bridge", "Single-leg Glute Bridge", "Nordic Hamstring Curl"],
    push: ["Incline Push-up", "Push-up", "Push-Ups With Feet Elevated"], vpush: ["Knee Push-up", "Pike Push-up", "Handstand Push-up"], pull: ["Superman", "Inverted Row", "Inverted Row"], arms: ["Bench Dip", "Diamond Push-up", "Single-Arm Push-Up"],
    core: ["Dead Bug", "Hollow Hold", "V-up"], core2: ["Bird Dog", "Side Plank", "Side Plank"], cond: ["Jumping Jacks", "Burpee", "Burpee"], cond2: ["High Knees", "Mountain Climber", "Tuck Jump"], calf: ["Single-leg Calf Raise", "Single-leg Calf Raise", "Pogo Hops"] },
  bands: { squat: ["Squats - With Bands", "Squats - With Bands", "Bulgarian Split Squat"], lunge: ["Reverse Lunge", "Split Squat", "Elevated Back Lunge"], hinge: ["Band Good Morning (Pull Through)", "Deadlift with Bands", "Deadlift with Bands"],
    push: ["Incline Push-up", "Push-up", "Push-Ups With Feet Elevated"], vpush: ["Shoulder Press - With Bands", "Shoulder Press - With Bands", "Pike Push-up"], pull: ["Low Row (band)", "Low Row (band)", "Back Flyes - With Bands"], arms: ["Band Curl", "Band Skull Crusher", "Band Curl"],
    core: ["Dead Bug", "Pallof Press", "Hollow Hold"], core2: ["Bird Dog", "Side Plank", "Pallof Press"], cond: ["Jumping Jacks", "Skater Jump", "Burpee"], cond2: ["High Knees", "Mountain Climber", "Split Jump"], calf: ["Calf Raises - With Bands", "Calf Raises - With Bands", "Single-leg Calf Raise"],
    extra: ["Banded Lateral Walk", "Monster Walk", "Lateral Raise - With Bands"] },
  db: { squat: ["Goblet Squat", "Goblet Squat", "Bulgarian Split Squat"], lunge: ["Reverse Lunge", "Walking Lunge", "Step-up"], hinge: ["Dumbbell Romanian Deadlift", "Dumbbell Romanian Deadlift", "Single-leg Romanian Deadlift"],
    push: ["Dumbbell Floor Press", "Dumbbell Bench Press", "Incline Dumbbell Press"], vpush: ["Seated Dumbbell Shoulder Press", "Arnold Press", "Arnold Press"], pull: ["One-arm Dumbbell Row", "Bent Over Two-Dumbbell Row", "Alternating Renegade Row"], arms: ["Dumbbell Curl", "Hammer Curl", "Overhead Triceps Extension"],
    core: ["Dead Bug", "Russian Twist", "V-up"], core2: ["Bird Dog", "Suitcase Carry", "Side Plank"], cond: ["Jumping Jacks", "Thruster", "Man Maker"], cond2: ["High Knees", "Mountain Climber", "Burpee"], calf: ["Single-leg Calf Raise", "Single-leg Calf Raise", "Single-leg Calf Raise"],
    extra: ["Lateral Raise", "Rear Delt Fly", "Dumbbell Pullover"] },
  kb: { squat: ["Goblet Squat", "Front Squats With Two Kettlebells", "Kettlebell Pistol Squat"], lunge: ["Reverse Lunge", "Kettlebell One-Legged Deadlift", "Reverse Lunge"], hinge: ["Kettlebell Swing", "One-Arm Kettlebell Swings", "Kettlebell Snatch"],
    push: ["Push-up", "One-Arm Kettlebell Floor Press", "Extended Range One-Arm Kettlebell Floor Press"], vpush: ["Alternating Kettlebell Press", "Two-Arm Kettlebell Military Press", "Double Kettlebell Push Press"], pull: ["One-Arm Kettlebell Row", "Two-Arm Kettlebell Row", "Alternating Renegade Row"], arms: ["Kettlebell Halo", "Kettlebell Overhead Triceps Extension", "Kettlebell Windmill"],
    core: ["Dead Bug", "Kettlebell Halo", "Turkish Get-up"], core2: ["Bird Dog", "Suitcase Carry", "Kettlebell Windmill"], cond: ["Kettlebell Swing", "Kettlebell Clean", "Kettlebell Snatch"], cond2: ["Jumping Jacks", "Goblet Squat", "Burpee"], calf: ["Single-leg Calf Raise", "Single-leg Calf Raise", "Single-leg Calf Raise"] },
  trx: { squat: ["Bodyweight Squat", "Suspended Split Squat", "Pistol Squat"], lunge: ["Reverse Lunge", "Suspended Split Squat", "Lateral Lunge"], hinge: ["Glute Bridge", "Single-leg Glute Bridge", "Nordic Hamstring Curl"],
    push: ["Incline Push-up", "Suspended Push-Up", "Suspended Push-Up"], vpush: ["Pike Push-up", "Pike Push-up", "Handstand Push-up"], pull: ["TRX Row", "TRX Row", "TRX Row"], arms: ["Bench Dip", "Diamond Push-up", "Suspended Fallout"],
    core: ["Dead Bug", "Suspended Reverse Crunch", "Suspended Fallout"], core2: ["Bird Dog", "Side Plank", "Suspended Reverse Crunch"], cond: ["Jumping Jacks", "Burpee", "Burpee"], cond2: ["High Knees", "Mountain Climber", "Split Jump"], calf: ["Single-leg Calf Raise", "Single-leg Calf Raise", "Pogo Hops"] },
  bar: { squat: ["Bodyweight Squat", "Bulgarian Split Squat", "Pistol Squat"], lunge: ["Reverse Lunge", "Bodyweight Walking Lunge", "Elevated Back Lunge"], hinge: ["Glute Bridge", "Single-leg Glute Bridge", "Nordic Hamstring Curl"],
    push: ["Push-up", "Chest Dip", "Ring Dips"], vpush: ["Pike Push-up", "Pike Push-up", "Handstand Push-up"], pull: ["Scapular Pull-Up", "Chin-up", "Pull-up"], arms: ["Bench Dip", "Triceps Dip", "Muscle Up"],
    core: ["Hanging Knee Raise", "Hanging Leg Raise", "Hanging Pike"], core2: ["Dead Hang", "Side Plank", "L-sit"], cond: ["Jumping Jacks", "Burpee", "Burpee"], cond2: ["High Knees", "Mountain Climber", "Tuck Jump"], calf: ["Single-leg Calf Raise", "Single-leg Calf Raise", "Pogo Hops"] },
};
const HOME_CTX = ["bw", "bands", "db", "kb", "trx", "bar"];
function home() {
  const out = [];
  const goals = {
    fit: { goal: GOAL.fit, name: b("Φυσική κατάσταση στο σπίτι", "Home fitness"), intro: b("Ολοκληρωμένη προπόνηση στο σπίτι: δύναμη σε όλο το σώμα και λίγο καρδιο, περίπου 40 λεπτά.", "A complete home workout: full-body strength plus a little cardio, about 40 minutes.") },
    hyp: { goal: GOAL.hyp, name: b("Μυϊκή μάζα στο σπίτι", "Home muscle building"), intro: b("Υπερτροφία με περιορισμένο εξοπλισμό: αργό tempo, σετ κοντά στην αποτυχία και δυσκολότερες παραλλαγές κάθε 2-3 εβδομάδες αντί για περισσότερα κιλά.", "Hypertrophy with limited equipment: slow tempo, sets close to failure and harder variations every 2-3 weeks instead of more kilos.") },
    fat: { goal: GOAL.fat, name: b("Καύση λίπους στο σπίτι", "Home fat burning"), intro: b("Κυκλική προπόνηση με χρόνο (40″ δουλειά / 20″ ανάπαυση) που ανεβάζει τους παλμούς και διατηρεί τη μυϊκή μάζα.", "Timed circuit training (40″ work / 20″ rest) that raises the heart rate and keeps muscle.") },
  };
  const progs = {
    fit: [b("Εβδ. 1-2: 2 γύροι/σετ.", "Wk 1-2: 2 rounds/sets."), b("Εβδ. 3-5: 3 σετ, +1-2 επαναλήψεις την εβδομάδα.", "Wk 3-5: 3 sets, +1-2 reps per week."), b("Εβδ. 6-8: δυσκολότερη παραλλαγή ή περισσότερη αντίσταση.", "Wk 6-8: harder variation or more resistance.")],
    hyp: [b("Εβδ. 1-3: RIR 2, tempo 3-1-1-0.", "Wk 1-3: RIR 2, tempo 3-1-1-0."), b("Εβδ. 4-6: RIR 0-1 στο τελευταίο σετ, +1 σετ στις 2 πρώτες ασκήσεις.", "Wk 4-6: RIR 0-1 on the last set, +1 set on the first 2 exercises."), b("Εβδ. 7: ελαφριά. Εβδ. 8-10: δυσκολότερες παραλλαγές (π.χ. πόδια ψηλά, ένα χέρι/πόδι, παύσεις).", "Wk 7: light. Wk 8-10: harder variations (e.g. feet elevated, single arm/leg, pauses).")],
    fat: [b("Εβδ. 1-2: 3 γύροι, 30″/30″.", "Wk 1-2: 3 rounds, 30″/30″."), b("Εβδ. 3-5: 4 γύροι, 40″/20″.", "Wk 3-5: 4 rounds, 40″/20″."), b("Εβδ. 6-8: 5 γύροι ή δυσκολότερες παραλλαγές. Βήματα 8.000-10.000/ημέρα.", "Wk 6-8: 5 rounds or harder variations. Steps 8,000-10,000/day.")],
  };
  for (const ctx of HOME_CTX) for (const l of LV3) for (const g of ["fit", "hyp", "fat"]) {
    const li = lvlIdx(l);
    const H = (k) => HOME[ctx][k][li];
    const H2 = (k) => HOME[ctx][k][Math.max(0, li - 1)];
    const dpw = g === "hyp" ? [3, 4, 4][li] : [3, 3, 4][li];
    const rx = {
      fit: (ex) => adapt(ex, { sets: [2, 3, 3][li], reps: ["10-12", "10-15", "12-15"][li], rest: 60 }, l),
      hyp: (ex) => adapt(ex, { sets: [3, 3, 4][li], reps: ["10-15", "8-15", "6-12"][li], rest: 90, tempo: "3-1-1-0", load: ["RIR 2", "RIR 1", "RIR 0-1"][li] }, l),
      fat: () => ({ sets: [3, 4, 5][li], reps: null, duration: ["30″", "40″", "40″"][li], rest: 20 }),
    }[g];
    const row = (ex, extra = {}) => { const r = rx(ex); return it(ex, r.sets, r.reps, r.rest, { duration: r.duration, distance: r.distance, tempo: r.tempo, load: r.load, ...extra }); };
    const circuit = g === "fat" ? (i) => ({ ss: "A", note: i === 0 ? b("κύκλωμα: όλες οι ασκήσεις στη σειρά, 1′ ανάπαυση στο τέλος του γύρου", "circuit: all exercises in a row, 1′ rest at the end of each round") : null }) : () => ({});
    const mkDay = (title, list, warm) => ({ title, items: [...warmup(warm, ctx === "db" ? "db" : "bw"), ...list.map((ex, i) => row(ex, circuit(i)))] });
    const A = [H("squat"), H("push"), H("pull"), H("hinge"), H("core")];
    const B = [H("lunge"), H("vpush"), H("pull") === H2("pull") ? H("pull") : H2("pull"), H("calf"), H("core2")];
    const C = [H2("squat"), H("push"), H("arms"), H("hinge"), H("cond")];
    const D = [H("lunge"), H2("push"), H("pull"), HOME[ctx].extra?.[li] ?? H("core"), H("cond2")];
    const dedupe = (list) => [...new Set(list)];
    let days = [mkDay(b("Ημέρα Α · Ολόσωμη", "Day A · Full body"), dedupe(A), "full"), mkDay(b("Ημέρα Β · Ολόσωμη", "Day B · Full body"), dedupe(B), "full"), mkDay(b("Ημέρα Γ · Ολόσωμη", "Day C · Full body"), dedupe(C), "full"), mkDay(b("Ημέρα Δ · Ολόσωμη", "Day D · Full body"), dedupe(D), "full")].slice(0, dpw);
    if (g === "fit") days.forEach((d) => d.items.push(timed(H("cond2"), 1, ["5′", "8′", "10′"][li], 0, { note: b("χαλαρός σταθερός ρυθμός ή 20″/40″", "easy steady pace or 20″/40″") })));
    out.push(mk({ key: `cat-home-${g}-${ctx}-${l}`, l, weeks: 8 + (g === "hyp" ? 2 : 0), goal: goals[g].goal, prog: progs[g], intro: j(" ", goals[g].intro, fmt(b("Εξοπλισμός: {0}.", "Equipment: {0}."), CTX[ctx].label)),
      name: j(" · ", goals[g].name, LEVEL_TXT[l], CTX[ctx].label, perWeek(dpw)), days }));
  }
  return out;
}

// ---------------------------------------------------------------- calisthenics
function calisthenics() {
  const out = [];
  const C = b("Calisthenics", "Calisthenics");
  const skills = {
    pull: { name: b("Έλξεις μονόζυγου → muscle-up", "Pull-ups → muscle-up"), lists: [["Scapular Pull-Up", "Band Assisted Pull-Up", "Inverted Row", "Dead Hang"], ["Pull-up", "Chin-up", "Inverted Row", "Hanging Knee Raise"], ["Muscle Up", "Pull-up", "Chest Dip", "Hanging Leg Raise"]] },
    push: { name: b("Κάμψεις, βυθίσεις → κατακόρυφος", "Push-ups, dips → handstand"), lists: [["Incline Push-up", "Push-up", "Bench Dip", "Plank"], ["Push-up", "Chest Dip", "Pike Push-up", "Wall Handstand Hold"], ["Handstand Push-up", "Ring Dips", "Single-Arm Push-Up", "Wall Handstand Hold"]] },
    legs: { name: b("Πόδια χωρίς βάρη → pistol squat", "Legs without weights → pistol squat"), lists: [["Bodyweight Squat", "Reverse Lunge", "Glute Bridge", "Single-leg Calf Raise"], ["Bulgarian Split Squat", "Split Jump", "Single-leg Glute Bridge", "Nordic Hamstring Curl"], ["Pistol Squat", "Sissy Squat", "Nordic Hamstring Curl", "Single-leg Box Jump"]] },
    core: { name: b("Κορμός: L-sit & front lever", "Core: L-sit & front lever"), lists: [["Hollow Hold", "Dead Bug", "Hanging Knee Raise", "Side Plank"], ["Hollow Hold", "Hanging Leg Raise", "L-sit", "Tuck Front Lever"], ["L-sit", "Tuck Front Lever", "Hanging Pike", "Ab Wheel Rollout"]] },
    full: { name: b("Πλήρες πρόγραμμα calisthenics", "Complete calisthenics routine"), lists: [["Push-up", "Inverted Row", "Bodyweight Squat", "Plank"], ["Pull-up", "Chest Dip", "Bulgarian Split Squat", "Hanging Knee Raise"], ["Muscle Up", "Handstand Push-up", "Pistol Squat", "L-sit"]] },
  };
  for (const [sk, s] of Object.entries(skills)) for (const l of LV3) {
    const li = lvlIdx(l);
    const main = s.lists[li];
    const support = s.lists[Math.max(0, li - 1)];
    const r = (ex, sets, reps, rest, load) => adapt(ex, { sets, reps, rest, load }, l);
    const R = (ex, sets, reps, rest, load) => { const x = r(ex, sets, reps, rest, load); return it(ex, x.sets, x.reps, x.rest, { duration: x.duration, load: x.load }); };
    const skillDay = { title: b("Δεξιότητα (φρέσκος)", "Skill (fresh)"), items: [...warmup("upper", "bar"), R(main[0], [5, 5, 6][li], ["3-5", "3-5", "2-3"][li], 150, "RPE 8"), R(main[1], 4, ["5-8", "5-8", "4-6"][li], 120, "RIR 2"), R(main[3], 3, "8-12", 60)] };
    const strengthDay = { title: b("Δύναμη & όγκος", "Strength & volume"), items: [...warmup("full", "bar"), R(main[2], 4, "6-10", 120, "RIR 1-2"), R(support[0], 3, "8-12", 90, "RIR 1"), R(support[1], 3, "8-12", 90, "RIR 1"), R(support[3], 3, "10", 60)] };
    const comboDay = { title: b("Συνδυασμός + κορμός", "Combination + core"), items: [...warmup("full", "bar"), R(main[0], [3, 4, 4][li], ["3-5", "3-5", "2-4"][li], 150, "RPE 7"), R(main[2], 3, "6-8", 90, "RIR 2"), R("Hollow Hold", 3, null, 45), R("Side Plank", 2, null, 30)] };
    out.push(mk({ key: `cat-cali-${sk}-${l}`, l, weeks: 10, goal: sk === "full" ? GOAL.fit : GOAL.str, sport: C,
      prog: [b("Μένεις στην ίδια παραλλαγή μέχρι να κάνεις όλα τα σετ στο πάνω όριο με καλή τεχνική.", "Stay on a variation until you hit the top of the range on all sets with good form."), b("Μετά πέρασε στην επόμενη (π.χ. υποβοηθούμενες → αρνητικές → πλήρεις έλξεις).", "Then move to the next (e.g. assisted → negatives → full pull-ups)."), b("Εβδ. 5 και 10: ελαφριά εβδομάδα και δοκιμή μεγίστων επαναλήψεων/χρόνου.", "Wk 5 and 10: light week and a max reps/hold test.")],
      name: j(" · ", C, LEVEL_TXT[l], s.name),
      intro: b("Δύναμη με το βάρος του σώματος και πρόοδο μέσα από δυσκολότερες παραλλαγές. Οι δεξιότητες γίνονται πρώτες, όταν είσαι ξεκούραστος.", "Bodyweight strength progressing through harder variations. Skills come first, when you are fresh."),
      days: [skillDay, strengthDay, comboDay] }));
  }
  return out;
}

// ---------------------------------------------------------------- functional fitness / HIIT / σώματα ασφαλείας
function functional() {
  const out = [];
  const FF = b("Functional fitness", "Functional fitness");
  const wod = (title, strength, metcon, l) => {
    const li = lvlIdx(l);
    return { title, items: [...warmup("full", "gym"), ...strength, ...metcon.map(([ex, reps, o = {}]) => it(ex, [3, 4, 5, 5][li], reps, 0, { ss: "A", ...o }))] };
  };
  const rft = (n) => b(`${n} γύροι για χρόνο`, `${n} rounds for time`);
  for (const l of ["b", "i", "a", "e"]) for (const dpw of [3, 5]) {
    const li = lvlIdx(l);
    const bg = l === "b";
    const sq = bg ? "Goblet Squat" : "Front Squat";
    const days = [
      wod(b("Δύναμη κάτω σώματος + metcon", "Lower strength + metcon"), [it(sq, 5, ["8", "5", "3", "3"][li], 150, { load: ["RIR 3", "@75% 1RM", "@80-85% 1RM", "@85% 1RM"][li] })],
        [["Wall Ball", ["10", "15", "20", "20"][li], { note: rft([3, 4, 5, 5][li]) }], ["Rowing Machine", null, { duration: null, distance: ["200 m", "250 m", "300 m", "400 m"][li] }], ["Burpee", ["5", "10", "12", "15"][li]]], l),
      wod(b("Γυμναστική + metcon", "Gymnastics + metcon"), [it(bg ? "Band Assisted Pull-Up" : li === 3 ? "Muscle Up" : "Pull-up", 5, ["5", "6-8", "8-10", "3-5"][li], 120, { load: "RPE 8" }), it(bg ? "Pike Push-up" : "Handstand Push-up", 4, ["5", "5", "8", "10"][li], 120)],
        [["Kettlebell Swing", ["12", "15", "20", "25"][li], { note: b("AMRAP 12′: όσοι γύροι προλαβαίνεις", "AMRAP 12′: as many rounds as possible") }], ["Box Jump", ["8", "10", "12", "15"][li]], ["Hanging Knee Raise", ["8", "12", "15", "20"][li]]], l),
      wod(b("Ολυμπιακές άρσεις + μεταφορές", "Olympic lifting + carries"), [it(bg ? "Dumbbell Clean" : "Power Clean", 6, "2", 120, { load: bg ? "RIR 3" : "@70-80% 1RM" }), it(bg ? "Seated Dumbbell Shoulder Press" : "Push Press", 4, "5", 120, { load: "RIR 2" })],
        [["Farmer's Walk", null, { distance: "40 m", note: b("EMOM 12′: εναλλαγή των 3 ασκήσεων", "EMOM 12′: rotate the 3 exercises") }], ["Air Bike", null, { duration: "30″" }], ["Thruster", ["8", "10", "12", "15"][li]]], l),
      wod(b("Αερόβια βάση (ζώνη 2)", "Aerobic base (zone 2)"), [], [["Rowing Machine", null, { duration: "10′", note: b("3 γύροι συνεχόμενα, σταθερός ρυθμός", "3 rounds continuously, steady pace") }], ["Ski Erg", null, { duration: "5′" }], ["Air Bike", null, { duration: "10′" }]], l),
      wod(b("Δύναμη άνω σώματος + chipper", "Upper strength + chipper"), [it(bg ? "Dumbbell Bench Press" : "Barbell Bench Press", 5, "5", 150, { load: bg ? "RIR 3" : "@75-80% 1RM" }), it(bg ? "Trap Bar Deadlift" : "Deadlift", 3, "5", 180, { load: bg ? "RIR 3" : "@75-80% 1RM" })],
        [["Sled Push", null, { distance: "20 m", note: b("chipper: όλες μία φορά, για χρόνο", "chipper: all once, for time") }], ["Walking Lunge", perLeg(["10", "15", "20", "25"][li])], ["Battle Rope Waves", null, { duration: "45″" }]], l),
    ].slice(0, dpw);
    out.push(mk({ key: `cat-ff-${dpw}d-${l}`, l, weeks: 8, goal: GOAL.fit, sport: FF,
      prog: [b("Η δύναμη ακολουθεί γραμμική πρόοδο (+2,5 kg/εβδ.).", "Strength follows linear progression (+2.5 kg/wk)."), b("Τα metcon επαναλαμβάνονται κάθε 4 εβδομάδες: σημείωσε χρόνο/γύρους για σύγκριση.", "Metcons repeat every 4 weeks: log time/rounds for comparison."), b("Αρχάριοι: κλιμάκωσε κάθε άσκηση ώστε να κινείσαι συνεχώς χωρίς να χαλάει η τεχνική.", "Beginners: scale each movement so you keep moving without technique breaking down.")],
      name: j(" · ", FF, LEVEL_TXT[l], fmt(b("{0} ημέρες", "{0} days"), dpw)),
      intro: b("Ποικίλη υψηλής έντασης λειτουργική προπόνηση: κομμάτι δύναμης και ένα «metcon» (κύκλωμα για χρόνο, AMRAP ή EMOM) σε κάθε προπόνηση.", "Varied high-intensity functional training: a strength piece and a 'metcon' (for-time circuit, AMRAP or EMOM) in every session."), days }));
  }
  // HIIT & κονδισιονάρισμα
  const styles = {
    hiit: { name: b("HIIT διαλειμματική", "HIIT intervals"), intro: b("Σύντομα, πολύ έντονα διαστήματα για αερόβια ικανότητα (VO2max) και καύση θερμίδων σε λίγο χρόνο.", "Short, very hard intervals for aerobic capacity (VO2max) and calorie burn in little time.") },
    zone2: { name: b("Αερόβια βάση: ζώνη 2 + διαλείμματα", "Aerobic base: zone 2 + intervals"), intro: b("Η κλασική κατανομή 80/20: πολλή χαλαρή αερόβια (ζώνη 2) και λίγη υψηλή ένταση. Βελτιώνει καρδιά, μεταβολισμό και αντοχή.", "The classic 80/20 split: plenty of easy zone-2 work and a little high intensity. Improves the heart, metabolism and endurance.") },
    boxing: { name: b("Boxing fitness", "Boxing fitness"), intro: b("Κονδισιονάρισμα με κινήσεις πυγμαχίας (χωρίς επαφή): γύροι shadow boxing, σάκος αν υπάρχει, σχοινάκι και κορμός.", "Conditioning with boxing moves (no contact): shadow-boxing rounds, the bag if available, jump rope and core.") },
  };
  for (const [sk, s] of Object.entries(styles)) for (const l of LV3) {
    const li = lvlIdx(l);
    let days;
    if (sk === "hiit") days = [
      { title: b("Tabata ποδήλατο + κορμός", "Tabata bike + core"), items: [...warmup("full", "gym"), timed("Air Bike", [4, 8, 8][li], "20″", 10, { note: b("20″ μέγιστη / 10″ ανάπαυση", "20″ all-out / 10″ rest"), load: "RPE 9" }), timed("Plank", 3, ["30″", "45″", "60″"][li], 30), it("Bicycle Crunch", 3, perSide(12), 30)] },
      { title: b("Κωπηλατική 1′ διαστήματα", "Rowing 1′ intervals"), items: [...warmup("full", "gym"), timed("Rowing Machine", [5, 7, 10][li], "1′", [90, 60, 60][li], { load: "RPE 8-9" }), it("Kettlebell Swing", 3, "15", 45)] },
      { title: b("Σπριντ διάδρομου 30″ + βάρη σώματος", "30″ treadmill sprints + bodyweight"), items: [...warmup("run", "gym"), timed("Treadmill Run", [6, 8, 10][li], "30″", [90, 60, 30][li], { note: b("ταχύτητα 85-95% μέγιστης", "speed 85-95% of max"), load: "RPE 9" }), it("Burpee", 3, ["6", "10", "15"][li], 45), it("Jump Squat", 3, "10", 45)] },
    ];
    else if (sk === "zone2") days = [
      { title: b("Ζώνη 2 μεγάλη διάρκεια", "Long zone 2"), items: [warmup("full", "machines")[0], steady("gym", [30, 45, 60][li], 1)] },
      { title: b("4 × 4′ διαστήματα", "4 × 4′ intervals"), items: [...warmup("full", "gym"), timed("Rowing Machine", [3, 4, 5][li], "4′", 180, { note: b("85-95% μέγιστων παλμών, 3′ χαλαρά", "85-95% of max heart rate, 3′ easy"), load: "RPE 8" })] },
      { title: b("Ζώνη 2 + κινητικότητα", "Zone 2 + mobility"), items: [steady("gym", [25, 35, 45][li], 2), it("World's Greatest Stretch", 2, perSide(5), 0), it("Hip 90/90", 2, perSide(5), 0), it("Thread the Needle", 2, perSide(6), 0)] },
      { title: b("Ζώνη 2 ποικιλία μηχανημάτων", "Zone 2 machine mix"), items: [steady("gym", [15, 20, 25][li], 3), steady("gym", [15, 20, 25][li], 2), steady("machines", [10, 15, 20][li], 3)] },
    ].slice(0, [3, 4, 4][li]);
    else days = [
      { title: b("Γύροι πυγμαχίας Α", "Boxing rounds A"), items: [...warmup("full", "free"), timed("Jump Rope", 3, "2′", 60), timed("Shadow Boxing", [4, 6, 8][li], "2′", 60, { note: b("συνδυασμοί: 1-2, 1-2-3, 1-2-3-2 με κινήσεις ποδιών", "combos: 1-2, 1-2-3, 1-2-3-2 with footwork"), load: "RPE 7-8" }), it("Medicine Ball Slam", 3, "10", 45), timed("Plank", 3, "40″", 30)] },
      { title: b("Γύροι πυγμαχίας Β (ένταση)", "Boxing rounds B (intensity)"), items: [...warmup("full", "free"), timed("Shadow Boxing", [5, 8, 10][li], "1′", 30, { note: b("γρήγορα χτυπήματα χωρίς διακοπή", "fast punches without stopping"), load: "RPE 9" }), it("Burpee", 3, "8", 45), it("Russian Twist", 3, perSide(15), 30), it("Push-up", 3, "10-15", 45)] },
      { title: b("Αντοχή & πόδια", "Endurance & footwork"), items: [...warmup("full", "free"), timed("Jump Rope", [5, 8, 10][li], "2′", 30), it("Lateral Shuffle", 4, null, 30, { duration: "20″" }), it("Skater Jump", 3, perSide(10), 45), timed("Shadow Boxing", 3, "3′", 60, { load: "RPE 6" })] },
    ];
    out.push(mk({ key: `cat-cond-${sk}-${l}`, l, weeks: 8, goal: GOAL.end,
      prog: [b("Εβδ. 1-2: όπως γράφεται.", "Wk 1-2: as written."), b("Εβδ. 3-6: +1 γύρος ή +10% χρόνου κάθε εβδομάδα.", "Wk 3-6: +1 round or +10% duration each week."), b("Εβδ. 7: ελαφριά. Εβδ. 8: επανάληψη της 1ης εβδομάδας για σύγκριση (παλμοί, απόσταση).", "Wk 7: light. Wk 8: repeat week 1 to compare (heart rate, distance).")],
      name: j(" · ", GOAL.end, LEVEL_TXT[l], s.name), intro: s.intro, days }));
  }
  // σώματα ασφαλείας & αθλητικές δοκιμασίες
  const tactical = {
    army: { name: b("Προετοιμασία για στρατιωτικές δοκιμασίες", "Military fitness test prep"), test: b("κάμψεις, κοιλιακοί, τρέξιμο 2.000-3.000 m, μεταφορές με φορτίο", "push-ups, sit-ups, 2,000-3,000 m run, loaded carries") },
    police: { name: b("Προετοιμασία για αστυνομία/πυροσβεστική", "Police/fire service test prep"), test: b("δρόμος 1.000-2.000 m, άλμα σε μήκος, ρίψη, έλξεις, δρόμος ταχύτητας", "1,000-2,000 m run, long jump, throw, pull-ups, sprint") },
    pe: { name: b("Προετοιμασία για αθλητικές σχολές (ΤΕΦΑΑ/ΣΣΑΣ)", "Sports-academy entrance test prep"), test: b("100 m, άλμα σε ύψος/μήκος, σφαιροβολία, 1.000 m, κολύμβηση", "100 m, high/long jump, shot put, 1,000 m, swimming") },
    fire: { name: b("Προετοιμασία για ρούχο/εξοπλισμό διάσωσης (ναυαγοσώστες)", "Rescue/lifeguard test prep"), test: b("κολύμβηση 200-400 m, ρυμούλκηση, τρέξιμο σε άμμο, δύναμη κορμού", "200-400 m swim, tow, sand running, trunk strength") },
  };
  for (const [tk, t] of Object.entries(tactical)) for (const l of LV3) {
    const li = lvlIdx(l);
    const run = tk === "fire" ? timed("Swimming", [4, 6, 8][li], ["2′", "3′", "4′"][li], 60, { note: b("ελεύθερο, σταθερός ρυθμός αγώνα", "freestyle, steady race pace") })
      : it("Outdoor Run", [4, 6, 8][li], null, [120, 90, 75][li], { distance: "400 m", note: b("ρυθμός στόχου της δοκιμασίας", "test goal pace"), load: "RPE 8" });
    const V = (arr) => arr[li];
    const maxm2 = b("μέγιστες -2", "max minus 2");
    const pull = l === "b" ? "Band Assisted Pull-Up" : "Pull-up";
    const z2 = b("ζώνη 2", "zone 2");
    const mob = [it("World's Greatest Stretch", 2, perSide(4), 0), it("Hip Flexor Stretch", 2, perSide("30″"), 0)];
    const T = {
      army: [
        { title: b("Τεστ σώματος: κάμψεις & κοιλιακοί", "Body tests: push-ups & sit-ups"), items: [...warmup("full", "gym"), it("Push-up", V([3, 4, 5]), maxm2, 90), it("Sit-up", V([3, 4, 5]), maxm2, 90), it("Trap Bar Deadlift", 4, "5", 150, { load: "RIR 2" }), it("Farmer's Walk", 4, null, 90, { distance: "40 m", load: b("βαρύ", "heavy") }), timed("Plank", 3, V(["45″", "60″", "90″"]), 45)] },
        { title: b("Διαλειμματικό τρέξιμο 400 m", "400 m interval running"), items: [...warmup("run", "gym"), run, it("Broad Jump", 4, "3", 60)] },
        { title: b("Πορεία με φορτίο & δύναμη ποδιών", "Loaded march & leg strength"), items: [...warmup("full", "gym"), timed("Brisk Walking", 1, V(["30′", "45′", "60′"]), 0, { load: V([b("σακίδιο 8 kg", "8 kg backpack"), b("σακίδιο 12 kg", "12 kg backpack"), b("σακίδιο 15-20 kg", "15-20 kg backpack")]) }), it("Step-up", 3, perLeg(10), 60), it("Sandbag Load", 4, "5", 90)] },
        { title: b("Μεγάλη διάρκεια (αερόβια)", "Long aerobic session"), items: [timed("Outdoor Run", 1, V(["20′", "35′", "45′"]), 0, { load: z2 }), ...mob] },
      ],
      police: [
        { title: b("Έλξεις, ρίψη & δύναμη", "Pull-ups, throw & strength"), items: [...warmup("full", "gym"), it(pull, V([3, 4, 5]), maxm2, 120), it("Medicine Ball Chest Pass", 5, "3", 60, { note: b("μέγιστη απόσταση, όπως στη ρίψη της δοκιμασίας", "max distance, as in the test throw") }), it("Back Squat", 4, "5", 150, { load: "RIR 2" }), it("Push-up", 3, maxm2, 60), timed("Hollow Hold", 3, V(["20″", "30″", "40″"]), 45)] },
        { title: b("Ρυθμός 1.000-2.000 m", "1,000-2,000 m pace"), items: [...warmup("run", "gym"), it("Outdoor Run", V([3, 4, 5]), null, V([180, 150, 120]), { distance: "600 m", load: b("ρυθμός στόχου", "goal pace") }), it("Outdoor Run", 4, null, 60, { distance: "200 m", load: "RPE 8" })] },
        { title: b("Ταχύτητα & άλμα σε μήκος", "Sprint & long jump"), items: [...warmup("athletic", "gym"), it("Sprint Intervals", V([5, 6, 8]), null, 90, { distance: V(["30 m", "40 m", "60 m"]), load: "RPE 9" }), it("Broad Jump", 5, "2", 90, { note: b("τεχνική απογείωσης με τα δύο πόδια", "two-foot take-off technique") }), it("Box Jump", 3, "4", 60), it("Lateral Shuffle", 3, null, 45, { duration: "15″" })] },
        { title: b("Αερόβια βάση", "Aerobic base"), items: [timed("Outdoor Run", 1, V(["25′", "35′", "45′"]), 0, { load: z2 }), ...mob] },
      ],
      pe: [
        { title: b("Δύναμη & σφαιροβολία", "Strength & shot put"), items: [...warmup("athletic", "gym"), it(l === "b" ? "Medicine Ball Slam" : "Power Clean", 4, l === "b" ? "6" : "3", 120, { load: l === "b" ? null : "@70-75% 1RM" }), it("Push Press", 4, "4", 120, { load: "RIR 2" }), it("Medicine Ball Chest Pass", 4, "4", 60, { note: b("εκρηκτικά από το στήθος, όπως η σφαιροβολία", "explosive from the chest, like the shot put") }), it("Front Squat", 4, "4", 150, { load: "RIR 2" }), it("Pallof Press", 3, perSide(8), 45)] },
        { title: b("100 m: επιτάχυνση & τεχνική", "100 m: acceleration & technique"), items: [...warmup("athletic", "gym"), it("Pogo Hops", 3, "20", 45), it("Sprint Intervals", V([6, 6, 8]), null, 150, { distance: V(["30 m", "40 m", "60 m"]), load: b("μέγιστη ταχύτητα από χαμηλή εκκίνηση", "max speed from a crouch start") }), it("Sprint Intervals", 2, null, 240, { distance: "100 m", load: "RPE 9" })] },
        { title: b("Άλματα (ύψος & μήκος)", "Jumps (high & long)"), items: [...warmup("athletic", "gym"), it("Hurdle Hops", 4, "5", 60), it("Single-leg Box Jump", 3, perLeg(3), 60, { note: b("πόδι απογείωσης", "take-off leg") }), it(l === "b" ? "Box Jump" : "Depth Jump", 4, "4", 90), it("Broad Jump", 4, "3", 60)] },
        { title: b("1.000 m & κολύμβηση", "1,000 m & swimming"), items: [it("Outdoor Run", V([3, 4, 5]), null, 120, { distance: "400 m", load: b("ρυθμός στόχου 1.000 m", "1,000 m goal pace") }), it("Swimming", V([4, 6, 8]), null, 30, { distance: "50 m", note: b("ελεύθερο, τεχνική στροφής", "freestyle, turn technique") })] },
      ],
      fire: [
        { title: b("Δύναμη για ρυμούλκηση & διάσωση", "Strength for towing & rescue"), items: [...warmup("full", "gym"), it(pull, V([3, 4, 5]), maxm2, 120), it("Trap Bar Deadlift", 4, "5", 150, { load: "RIR 2" }), it("Farmer's Walk", 4, null, 90, { distance: "40 m", note: b("προσομοίωση μεταφοράς θύματος", "simulates carrying a casualty") }), timed("Dead Hang", 3, V(["20″", "30″", "45″"]), 60), it("Flutter Kicks", 3, "20", 45)] },
        { title: b("Κολύμβηση: ρυθμός δοκιμασίας", "Swim: test pace"), items: [it("Swimming", 1, null, 0, { distance: "200 m", note: b("ζέσταμα", "warm-up") }), run, it("Swimming", 4, null, 30, { distance: "25 m", load: b("ρυμούλκηση με σωσίβιο ή μόνο πόδια", "tow with a rescue tube or legs only") })] },
        { title: b("Τρέξιμο σε άμμο & κορμός", "Sand running & core"), items: [...warmup("athletic", "bw"), it("Sprint Intervals", V([5, 6, 8]), null, 90, { distance: V(["30 m", "40 m", "50 m"]), note: b("σε άμμο αν γίνεται", "on sand if possible") }), it("Burpee", 3, "10", 60), it("Walking Lunge", 3, perLeg(12), 60), timed("Hollow Hold", 3, V(["20″", "30″", "40″"]), 30)] },
        { title: b("Κολύμβηση αντοχής", "Endurance swim"), items: [timed("Swimming", 1, V(["15′", "25′", "35′"]), 0, { load: z2 }), ...mob] },
      ],
    };
    const days = T[tk].slice(0, [3, 4, 4][li]);
    out.push(mk({ key: `cat-tac-${tk}-${l}`, l, weeks: 10, goal: GOAL.ath, sport: b("Σώματα ασφαλείας & δοκιμασίες", "Uniformed services & entrance tests"),
      prog: [b("Εβδ. 1: δοκιμή όλων των αγωνισμάτων για αφετηρία.", "Wk 1: test all events for a baseline."), b("Εβδ. 2-8: στα «μέγιστες -2» πρόσθεσε 1 επανάληψη/εβδ., στο τρέξιμο +1 διάστημα/εβδ.", "Wk 2-8: on 'max minus 2' sets add 1 rep/wk, on running +1 interval/wk."), b("Εβδ. 9: ελαφριά. Εβδ. 10: προσομοίωση δοκιμασίας.", "Wk 9: light. Wk 10: full test simulation.")],
      name: j(" · ", t.name, LEVEL_TXT[l]), intro: fmt(b("Στοχευμένη προετοιμασία για τις δοκιμασίες φυσικής κατάστασης ({0}). Ελέγξτε τα επίσημα όρια της προκήρυξης.", "Targeted prep for the physical tests ({0}). Check the official standards in the announcement."), t.test), days }));
  }
  return out;
}

export function general() {
  return [...fatLoss(), ...fitness(), ...express(), ...home(), ...calisthenics(), ...functional()];
}
