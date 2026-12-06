// Δύναμη: γραμμική πρόοδος, εβδομαδιαία κυμάτωση (DUP), κύματα 4 εβδομάδων, μπλοκ, conjugate,
// powerlifting, ολυμπιακή άρση, strongman και powerbuilding.
import { b, j, fmt, lvlIdx, LEVEL_TXT, GOAL, day, program, describe, it, warmup, RPE_NOTE, perLeg, perSide } from "./lib.mjs";

const S = (pool, role, k = 0, o = {}) => [pool, role, k, o];
/** Συνταγή βοηθητικών ασκήσεων σε προγράμματα δύναμης. */
export const rxA = (l) => (role) => {
  const li = lvlIdx(l);
  if (role === "acc") return { sets: 3, reps: ["8-10", "6-10", "6-8", "5-8"][li], rest: 120, load: ["RIR 2-3", "RIR 2", "RIR 1-2", "RIR 1-2"][li] };
  if (role === "iso") return { sets: 3, reps: ["10-12", "10-15", "10-15", "8-12"][li], rest: 75, load: "RIR 1-2" };
  if (role === "core") return { sets: 3, reps: ["10", "12", "12-15", "12-15"][li], rest: 60 };
  if (role === "calf") return { sets: 3, reps: "10-15", rest: 60 };
  throw new Error(role);
};
const L = (ex, sets, reps, rest, load, o = {}) => it(ex, sets, reps, rest, { load, ...o });
const AUD = {
  b: b("Για αρχάριους στη δύναμη: η μπάρα ανεβαίνει σχεδόν σε κάθε προπόνηση.", "For strength beginners: the bar goes up almost every session."),
  i: b("Για μέσο επίπεδο: η γραμμική πρόοδος έχει σταματήσει και χρειάζεται εβδομαδιαία οργάνωση φορτίων.", "For intermediates: linear progress has stalled and loads need weekly organisation."),
  a: b("Για προχωρημένους: η πρόοδος μετριέται σε μήνες και χρειάζεται περιοδισμός.", "For advanced lifters: progress is measured in months and needs periodisation."),
  e: b("Για αθλητές δύναμης υψηλού επιπέδου (εθνικό/διεθνές επίπεδο) με προπονητή.", "For high-level strength athletes (national/international) with a coach."),
};
const TM = b("Τα ποσοστά υπολογίζονται από το 1RM (ή από εκτίμηση: βάρος × (1 + επαναλήψεις/30)).", "Percentages are of 1RM (or an estimate: weight × (1 + reps/30)).");

function mk({ key, name, l, intro, weeks, prog, days, dpw, goal = GOAL.str, sport = null, extra = [] }) {
  return program({ key, name, level: l, goal, sport, days_per_week: dpw ?? days.length, weeks, description: describe(j(" ", intro, AUD[l]), prog, [...extra, TM, RPE_NOTE]), days });
}
const D = (title, items, warm = "full", ctx = "gym") => ({ title, items: [...warmup(warm, ctx), ...items] });
const assist = (l, slots, ctx = "gym", used = new Set()) => day("", slots, { ctx, l, rx: rxA(l), used }).items;

// ---------------------------------------------------------------- γενική δύναμη
function general() {
  const out = [];
  const lpLoad = b("+2,5 kg κάθε προπόνηση (κάτω σώμα +5 kg τις 3 πρώτες εβδομάδες)", "+2.5 kg every session (lower body +5 kg for the first 3 weeks)");
  const lpUp = b("+1-2,5 kg κάθε προπόνηση", "+1-2.5 kg every session");
  const lpProg = [b("Εβδ. 1: ξεκίνα με βάρος που βγαίνει άνετα για 5 καθαρές επαναλήψεις.", "Wk 1: start with a weight you can lift for 5 clean reps comfortably."),
    b("Κάθε προπόνηση: πρόσθεσε το βάρος της στήλης «ένταση» αν βγήκαν όλα τα σετ.", "Every session: add the load in the 'intensity' column if all sets were completed."),
    b("Αν αποτύχεις 2 φορές στο ίδιο βάρος: μείωσε 10% και ξαναχτίσε.", "If you fail twice at the same weight: drop 10% and build back up."),
    b("Μετά από ~12 εβδομάδες ή 3 αποτυχίες σε σειρά: πέρασε σε πρόγραμμα μέσου επιπέδου.", "After ~12 weeks or 3 stalls in a row: move to an intermediate plan.")];
  const l = "b";
  out.push(mk({ key: "cat-str-lp3-b", l, weeks: 12, prog: lpProg,
    name: j(" · ", GOAL.str, LEVEL_TXT.b, b("Γραμμική πρόοδος με μπάρα 3 ημέρες (Α/Β)", "Barbell linear progression, 3 days (A/B)")),
    intro: b("Το κλασικό ξεκίνημα στη δύναμη: τρεις προπονήσεις την εβδομάδα με εναλλαγή Α-Β-Α / Β-Α-Β, λίγες ασκήσεις, 3 σετ × 5.", "The classic start in strength: three sessions a week alternating A-B-A / B-A-B, few exercises, 3 sets × 5."),
    days: [D(b("Προπόνηση Α", "Workout A"), [L("Back Squat", 3, "5", 180, lpLoad), L("Barbell Bench Press", 3, "5", 180, lpUp), L("Deadlift", 1, "5", 180, lpLoad), ...assist(l, [S("vpull", "acc"), S("coreAntiExt", "core")])], "lower"),
      D(b("Προπόνηση Β", "Workout B"), [L("Back Squat", 3, "5", 180, lpLoad), L("Overhead Press", 3, "5", 180, lpUp), L("Barbell Row", 3, "5", 120, lpUp), ...assist(l, [S("triceps", "iso", 1), S("coreFlex", "core")])], "lower")] }));
  out.push(mk({ key: "cat-str-lp2-b", l, weeks: 12, prog: lpProg,
    name: j(" · ", GOAL.str, LEVEL_TXT.b, b("Γραμμική πρόοδος με μπάρα 2 ημέρες", "Barbell linear progression, 2 days")),
    intro: b("Για όσους έχουν μόνο 2 ημέρες: όλες οι βασικές ασκήσεις κάθε εβδομάδα, με λίγο περισσότερο όγκο ανά προπόνηση.", "For those with only 2 days: all the main lifts every week, with slightly more volume per session."),
    days: [D(b("Ημέρα 1 · Κάθισμα & πάγκος", "Day 1 · Squat & bench"), [L("Back Squat", 3, "5", 180, lpLoad), L("Barbell Bench Press", 3, "5", 180, lpUp), L("Chin-up", 3, "5-8", 120, b("με λάστιχο αν χρειάζεται", "band-assisted if needed")), L("Dumbbell Romanian Deadlift", 2, "8", 90, "RIR 2"), ...assist(l, [S("coreAntiExt", "core")])], "lower"),
      D(b("Ημέρα 2 · Άρση θανάτου & πιέσεις ώμων", "Day 2 · Deadlift & overhead press"), [L("Deadlift", 2, "5", 180, lpLoad), L("Overhead Press", 3, "5", 180, lpUp), L("Barbell Row", 3, "6", 120, lpUp), L("Goblet Squat", 2, "8", 90, "RIR 2"), ...assist(l, [S("carry", "core")], "free")], "lower")] }));
  out.push(mk({ key: "cat-str-db3-b", l, weeks: 10, prog: [b("Κάθε εβδομάδα: +1 επανάληψη ανά σετ μέχρι το πάνω όριο, μετά επόμενο ζευγάρι αλτήρων.", "Every week: +1 rep per set up to the top of the range, then the next pair of dumbbells."), b("Εβδ. 5 και 10: ελαφριά εβδομάδα (2 σετ).", "Wk 5 and 10: light week (2 sets).")],
    name: j(" · ", GOAL.str, LEVEL_TXT.b, b("Δύναμη με αλτήρες 3 ημέρες", "Dumbbell strength, 3 days")),
    intro: b("Θεμελιώδης δύναμη μόνο με αλτήρες και πάγκο: κατάλληλο για αρχάριους που δεν νιώθουν ακόμη άνετα με τη μπάρα.", "Foundational strength with dumbbells and a bench only: suited to beginners not yet comfortable with the barbell."),
    days: [D(b("Ημέρα Α", "Day A"), [L("Goblet Squat", 4, "6-8", 120, "RIR 2"), L("Dumbbell Bench Press", 4, "6-8", 120, "RIR 2"), L("One-arm Dumbbell Row", 3, b("8 ανά χέρι", "8 per arm"), 90, "RIR 2"), L("Plank", 3, null, 60, null, { duration: "30″" })], "full", "db"),
      D(b("Ημέρα Β", "Day B"), [L("Dumbbell Romanian Deadlift", 4, "6-8", 120, "RIR 2"), L("Seated Dumbbell Shoulder Press", 4, "6-8", 120, "RIR 2"), L("Bulgarian Split Squat", 3, perLeg(8), 90, "RIR 2"), L("Farmer's Walk", 3, null, 90, null, { distance: "30 m" })], "full", "db"),
      D(b("Ημέρα Γ", "Day C"), [L("Reverse Lunge", 3, perLeg(8), 90, "RIR 2"), L("Incline Dumbbell Press", 4, "6-8", 120, "RIR 2"), L("Chest-supported Row", 4, "8", 90, "RIR 2"), L("Single-leg Glute Bridge", 3, perLeg(10), 60), L("Side Plank", 3, null, 45, null, { duration: "20″" })], "full", "db")] }));

  // ---- μέσο επίπεδο
  const hlmProg = [b("Δευτέρα (όγκος): 5 × 5 στο ίδιο βάρος, +2,5 kg την εβδομάδα.", "Monday (volume): 5 × 5 at the same weight, +2.5 kg a week."),
    b("Τετάρτη (ελαφριά): 80% του βάρους της Δευτέρας για ταχύτητα και τεχνική.", "Wednesday (light): 80% of Monday's load for speed and technique."),
    b("Παρασκευή (ένταση): ένα βαρύ σετ του 5 (ή 3, 2, 1 αργότερα) με νέο ρεκόρ.", "Friday (intensity): one heavy set of 5 (later 3, 2, 1) for a new record."),
    b("Κάθε 6η εβδομάδα: αποφόρτιση (Δευτέρα 3 × 5).", "Every 6th week: deload (Monday 3 × 5).")];
  out.push(mk({ key: "cat-str-hlm3-i", l: "i", weeks: 12, prog: hlmProg,
    name: j(" · ", GOAL.str, LEVEL_TXT.i, b("Βαρύ-ελαφρύ-μέτριο 3 ημέρες (όγκος/αποκατάσταση/ένταση)", "Heavy-light-medium, 3 days (volume/recovery/intensity)")),
    intro: b("Εβδομαδιαία πρόοδος αντί για ανά προπόνηση: μια μέρα όγκου, μια ελαφριά και μια έντασης με ρεκόρ.", "Weekly instead of per-session progress: one volume day, one light day and one intensity day with a record."),
    days: [D(b("Δευτέρα · Όγκος", "Monday · Volume"), [L("Back Squat", 5, "5", 180, b("ίδιο βάρος σε όλα τα σετ, +2,5 kg/εβδ.", "same weight on all sets, +2.5 kg/wk")), L("Barbell Bench Press", 5, "5", 180, b("+2,5 kg/εβδ.", "+2.5 kg/wk")), L("Barbell Row", 5, "5", 120, b("+2,5 kg/εβδ.", "+2.5 kg/wk")), ...assist("i", [S("coreFlex", "core")])], "lower"),
      D(b("Τετάρτη · Ελαφριά", "Wednesday · Light"), [L("Back Squat", 2, "5", 120, b("80% του βάρους της Δευτέρας", "80% of Monday's load"), { tempo: "2-0-X-0" }), L("Overhead Press", 4, "5", 150, b("+1 kg/εβδ.", "+1 kg/wk")), L("Deadlift", 1, "5", 180, b("βαρύ σετ, +2,5 kg/εβδ.", "heavy set, +2.5 kg/wk")), L("Chin-up", 3, "6-8", 120, "RIR 2")], "lower"),
      D(b("Παρασκευή · Ένταση", "Friday · Intensity"), [L("Back Squat", 1, "5", 240, b("νέο ρεκόρ 5 επαναλήψεων μετά από σετ προσέγγισης", "new 5-rep record after ramp-up sets")), L("Barbell Bench Press", 1, "5", 240, b("νέο ρεκόρ 5 επαναλήψεων", "new 5-rep record")), L("Power Clean", 5, "3", 120, b("γρήγορα, τέλεια τεχνική", "fast, perfect technique")), ...assist("i", [S("triceps", "iso", 4), S("coreAntiExt", "core")])], "lower")] }));

  const dupProg = [b("Εβδ. 1: ποσοστά όπως γράφονται.", "Wk 1: percentages as written."), b("Εβδ. 2-3: +2,5% ανά εβδομάδα σε κάθε τύπο ημέρας.", "Wk 2-3: +2.5% per week on every day type."),
    b("Εβδ. 4: αποφόρτιση (-10%, μισά σετ).", "Wk 4: deload (-10%, half the sets)."), b("Εβδ. 5-7: ξεκίνα 2,5% ψηλότερα από την εβδ. 2 και επανάλαβε.", "Wk 5-7: start 2.5% above week 2 and repeat."),
    b("Εβδ. 8: δοκιμή 1RM ή 3RM και νέα ποσοστά.", "Wk 8: test 1RM or 3RM and set new percentages.")];
  out.push(mk({ key: "cat-str-dup3-i", l: "i", weeks: 8, prog: dupProg,
    name: j(" · ", GOAL.str, LEVEL_TXT.i, b("Ημερήσια κυμάτωση (DUP) 3 ημέρες", "Daily undulating periodisation (DUP), 3 days")),
    intro: b("Κάθε προπόνηση έχει άλλο στόχο: υπερτροφία (8 επαναλήψεις), ισχύ (εκρηκτικά διπλά) και μέγιστη δύναμη (4άρια). Οι βασικές ασκήσεις γίνονται 3 φορές την εβδομάδα.", "Each session has a different target: hypertrophy (8s), power (explosive doubles) and maximal strength (4s). The main lifts are trained 3 times a week."),
    days: [D(b("Ημέρα 1 · Υπερτροφία", "Day 1 · Hypertrophy"), [L("Back Squat", 4, "8", 150, "@67% 1RM"), L("Barbell Bench Press", 4, "8", 150, "@67% 1RM"), L("Romanian Deadlift", 3, "8", 120, "RIR 2"), ...assist("i", [S("vpull", "acc"), S("lat", "iso")])], "lower"),
      D(b("Ημέρα 2 · Ισχύς", "Day 2 · Power"), [L("Back Squat", 6, "2", 120, "@75% 1RM", { tempo: "2-0-X-0", note: b("μέγιστη ταχύτητα ανόδου", "maximal speed up") }), L("Barbell Bench Press", 6, "2", 120, "@75% 1RM", { tempo: "2-0-X-0" }), L("Box Jump", 3, "3", 90, null), ...assist("i", [S("hpull", "acc"), S("coreAntiRot", "core")])], "lower"),
      D(b("Ημέρα 3 · Μέγιστη δύναμη", "Day 3 · Max strength"), [L("Back Squat", 5, "4", 210, "@82% 1RM"), L("Barbell Bench Press", 5, "4", 210, "@82% 1RM"), L("Deadlift", 3, "3", 210, "@85% 1RM"), ...assist("i", [S("triceps", "iso", 4), S("coreFlex", "core")])], "lower")] }));

  out.push(mk({ key: "cat-str-dup4-i", l: "i", weeks: 8, prog: dupProg,
    name: j(" · ", GOAL.str, LEVEL_TXT.i, b("Upper/Lower κυμάτωση 4 ημέρες", "Upper/Lower undulating, 4 days")),
    intro: b("Δύο ημέρες βαριές (3-5 επαναλήψεις) και δύο ημέρες όγκου (8-10) σε διάσπαση πάνω-κάτω. Ισορροπία δύναμης και μυϊκής μάζας.", "Two heavy days (3-5 reps) and two volume days (8-10) on an upper/lower split. Balances strength and muscle."),
    days: [D(b("Κάτω σώμα · Βαριά", "Lower · Heavy"), [L("Back Squat", 5, "3-5", 210, "@80-85% 1RM"), L("Romanian Deadlift", 3, "6", 150, "RIR 2"), ...assist("i", [S("lunge", "acc"), S("coreAntiExt", "core")])], "lower"),
      D(b("Πάνω σώμα · Βαριά", "Upper · Heavy"), [L("Barbell Bench Press", 5, "3-5", 210, "@80-85% 1RM"), L("Barbell Row", 4, "5", 150, "RIR 2"), L("Overhead Press", 3, "6", 150, "RIR 2"), L("Pull-up", 3, "5-8", 120, "RIR 1-2")], "upper"),
      D(b("Κάτω σώμα · Όγκος", "Lower · Volume"), [L("Deadlift", 4, "5", 180, "@75% 1RM"), L("Front Squat", 3, "8", 150, "@65% 1RM"), ...assist("i", [S("hamCurl", "iso"), S("calf", "calf"), S("coreFlex", "core")])], "lower"),
      D(b("Πάνω σώμα · Όγκος", "Upper · Volume"), [L("Incline Barbell Bench Press", 4, "8", 120, "@65% 1RM"), L("Chest-supported Row", 4, "10", 90, "RIR 2"), L("Seated Dumbbell Shoulder Press", 3, "10", 90, "RIR 2"), ...assist("i", [S("triceps", "iso"), S("biceps", "iso")])], "upper")] }));

  // κύματα 4 εβδομάδων
  const waveProg = [b("Μέγιστο προπόνησης (TM) = 90% του 1RM.", "Training max (TM) = 90% of 1RM."),
    b("Εβδ. 1: 3 σετ × 5 @65-75-85% TM (το τελευταίο όσες περισσότερες καθαρές).", "Wk 1: 3 sets × 5 @65-75-85% TM (the last one for as many clean reps as possible)."),
    b("Εβδ. 2: 3 × 3 @70-80-90% TM.", "Wk 2: 3 × 3 @70-80-90% TM."),
    b("Εβδ. 3: 5-3-1 @75-85-95% TM.", "Wk 3: 5-3-1 @75-85-95% TM."),
    b("Εβδ. 4: αποφόρτιση 3 × 5 @40-50-60% TM. Μετά: TM +2,5 kg (πάνω) / +5 kg (κάτω) και νέος κύκλος.", "Wk 4: deload 3 × 5 @40-50-60% TM. Then: TM +2.5 kg (upper) / +5 kg (lower) and a new cycle.")];
  const waveMain = (ex) => L(ex, 3, b("5 / 3 / 5-3-1 (κατά εβδομάδα)", "5 / 3 / 5-3-1 (by week)"), 180, b("@65-95% TM, τελευταίο σετ μέγιστες επαναλήψεις", "@65-95% TM, last set max reps"));
  const waveSupp = (ex, l) => l === "i" ? L(ex, 5, "10", 90, "@50% TM") : L(ex, 5, "5", 120, b("βάρος του 1ου σετ", "first-set weight"));
  for (const [l, dpw] of [["i", 4], ["i", 3], ["a", 4]]) {
    const days4 = [[b("Κάθισμα", "Squat"), "Back Squat", [S("hinge", "acc"), S("lunge", "acc"), S("coreFlex", "core")], "lower"],
      [b("Πάγκος", "Bench"), "Barbell Bench Press", [S("hpull", "acc"), S("triceps", "iso"), S("rear", "iso")], "upper"],
      [b("Άρση θανάτου", "Deadlift"), "Deadlift", [S("squat2", "acc"), S("hamCurl", "iso"), S("coreAntiExt", "core")], "lower"],
      [b("Πιέσεις ώμων", "Overhead press"), "Overhead Press", [S("vpull", "acc"), S("biceps", "iso"), S("lat", "iso")], "upper"]];
    const days = dpw === 4
      ? days4.map(([t, ex, slots, w]) => D(j(" · ", b("Ημέρα", "Day"), t), [waveMain(ex), waveSupp(ex, l), ...assist(l, slots)], w))
      : [D(b("Ημέρα 1 · Κάθισμα + πάγκος", "Day 1 · Squat + bench"), [waveMain("Back Squat"), waveMain("Barbell Bench Press"), waveSupp("Back Squat", l), ...assist(l, [S("hpull", "acc"), S("coreFlex", "core")])], "lower"),
        D(b("Ημέρα 2 · Άρση θανάτου + πιέσεις ώμων", "Day 2 · Deadlift + overhead press"), [waveMain("Deadlift"), waveMain("Overhead Press"), waveSupp("Overhead Press", l), ...assist(l, [S("vpull", "acc"), S("coreAntiExt", "core")])], "lower"),
        D(b("Ημέρα 3 · Βοηθητικές δύναμης", "Day 3 · Strength accessories"), [L("Front Squat", 3, "5", 150, "RIR 2"), L("Close-grip Bench Press", 3, "6", 150, "RIR 2"), L("Romanian Deadlift", 3, "8", 120, "RIR 2"), ...assist(l, [S("hpull", "acc", 1), S("carry", "core")])], "full")];
    out.push(mk({ key: `cat-str-wave${dpw}-${l}`, l, weeks: 12, prog: waveProg,
      name: j(" · ", GOAL.str, LEVEL_TXT[l], fmt(b("Κύματα 4 εβδομάδων (5/3/1) {0} ημέρες", "4-week waves (5/3/1), {0} days"), dpw)),
      intro: b("Κάθε κύριο ανέβασμα ακολουθεί κύμα τεσσάρων εβδομάδων (5άρια, 3άρια, 5-3-1, αποφόρτιση) με ποσοστά ενός συντηρητικού μέγιστου. Αργή αλλά σταθερή πρόοδος για χρόνια.", "Each main lift follows a four-week wave (5s, 3s, 5-3-1, deload) using percentages of a conservative max. Slow but steady progress for years."),
      days }));
  }

  // μπλοκ περιοδισμός
  const blockProg = [b("Εβδ. 1-4 · Συσσώρευση: 4-5 × 6-8 @70-75%, υψηλός όγκος βοηθητικών.", "Wk 1-4 · Accumulation: 4-5 × 6-8 @70-75%, high accessory volume."),
    b("Εβδ. 5-8 · Μετασχηματισμός: 5 × 3-4 @80-87%, βοηθητικά -30%.", "Wk 5-8 · Transmutation: 5 × 3-4 @80-87%, accessories -30%."),
    b("Εβδ. 9-10 · Πραγματοποίηση: μονές/διπλές @90-95%, ελάχιστα βοηθητικά.", "Wk 9-10 · Realisation: singles/doubles @90-95%, minimal accessories."),
    b("Εβδ. 11: χαλάρωση (taper) και δοκιμή μεγίστων.", "Wk 11: taper and max testing.")];
  const bl = (ex, rest = 210) => L(ex, 5, b("6-8 → 3-4 → 1-2 (κατά φάση)", "6-8 → 3-4 → 1-2 (by phase)"), rest, b("@70-75% → 80-87% → 90-95% 1RM", "@70-75% → 80-87% → 90-95% 1RM"));
  for (const [l, dpw] of [["a", 4], ["a", 5], ["e", 5]]) {
    const days = [D(b("Κάθισμα · Βαριά", "Squat · Heavy"), [bl("Back Squat"), L("Front Squat", 3, "5", 150, "RIR 2", { note: b("παύση 2″ στο κάτω σημείο", "2″ pause at the bottom") }), ...assist(l, [S("hamCurl", "iso"), S("coreAntiExt", "core")])], "lower"),
      D(b("Πάγκος · Βαριά", "Bench · Heavy"), [bl("Barbell Bench Press"), L("Close-grip Bench Press", 3, "6", 150, "RIR 2"), ...assist(l, [S("hpull", "acc"), S("rear", "iso")])], "upper"),
      D(b("Άρση θανάτου", "Deadlift"), [bl("Deadlift", 240), L("Good Morning", 3, "6", 150, "RIR 2"), ...assist(l, [S("vpull", "acc"), S("coreFlex", "core")])], "lower"),
      D(b("Πάνω σώμα · Όγκος", "Upper · Volume"), [L("Overhead Press", 4, "6", 150, "RIR 2"), L("Incline Barbell Bench Press", 3, "8", 120, "RIR 2"), ...assist(l, [S("hpull", "acc", 1), S("triceps", "iso"), S("biceps", "iso")])], "upper")];
    if (dpw === 5) days.push(D(b("Κάθισμα · Ελαφριά & τεχνική", "Squat · Light & technique"), [L("Back Squat", 4, "3", 150, "@65-70% 1RM", { tempo: "3-1-X-0" }), L("Romanian Deadlift", 3, "8", 120, "RIR 2"), ...assist(l, [S("lunge", "acc"), S("coreAntiRot", "core")])], "lower"));
    out.push(mk({ key: `cat-str-block${dpw}-${l}`, l, weeks: 11, prog: blockProg,
      name: j(" · ", GOAL.str, LEVEL_TXT[l], fmt(b("Μπλοκ περιοδισμός 11 εβδομάδων, {0} ημέρες", "11-week block periodisation, {0} days"), dpw)),
      intro: b("Τρία διαδοχικά μπλοκ (συσσώρευση, μετασχηματισμός, πραγματοποίηση): κάθε μπλοκ χτίζει πάνω στο προηγούμενο και καταλήγει σε δοκιμή μεγίστων.", "Three consecutive blocks (accumulation, transmutation, realisation): each builds on the last and ends in a max test."),
      days }));
  }

  // conjugate
  const conjProg = [b("Μέγιστη προσπάθεια: άλλαξε την παραλλαγή κάθε 1-3 εβδομάδες και δούλεψε μέχρι μέγιστο 1-3 επαναλήψεων.", "Max effort: rotate the variation every 1-3 weeks and work up to a 1-3 rep max."),
    b("Δυναμική προσπάθεια: κύμα 3 εβδομάδων 50% → 55% → 60% 1RM (+ λάστιχα αν υπάρχουν), μετά επανάληψη.", "Dynamic effort: 3-week wave 50% → 55% → 60% 1RM (+ bands if available), then repeat."),
    b("Βοηθητικά: στοχεύουν το αδύναμο σημείο (οπίσθιοι, πλάτη, τρικέφαλα), 3-5 σετ × 8-15.", "Accessories: target the weak point (hamstrings, back, triceps), 3-5 sets × 8-15.")];
  for (const l of ["a", "e"]) {
    const E = l === "e";
    out.push(mk({ key: `cat-str-conjugate4-${l}`, l, weeks: 12, prog: conjProg,
      name: j(" · ", GOAL.str, LEVEL_TXT[l], b("Conjugate (μέγιστη/δυναμική προσπάθεια) 4 ημέρες", "Conjugate (max/dynamic effort), 4 days")),
      intro: b("Τέσσερις ημέρες: μέγιστη προσπάθεια κάτω και πάνω σώμα με εναλλασσόμενες παραλλαγές, και δυναμική προσπάθεια με ελαφριά βάρη σε μέγιστη ταχύτητα.", "Four days: max-effort lower and upper with rotating variations, and dynamic-effort days with light loads at maximal speed."),
      days: [D(b("Κάτω σώμα · Μέγιστη προσπάθεια", "Lower · Max effort"), [L("Box Squat", 1, "1-3", 240, b("μέγιστο ημέρας (εναλλαγή: box squat / good morning / rack pull)", "daily max (rotate: box squat / good morning / rack pull)")), ...(E ? [L("Box Squat", 2, "3", 180, b("-10-15% από το μέγιστο ημέρας", "-10-15% of the daily max"))] : []), L("Glute Ham Raise", E ? 5 : 4, "8-10", 90, "RIR 1"), L("Reverse Hyperextension", E ? 5 : 4, "12", 75), ...assist(l, [S("coreFlex", "core")])], "lower"),
        D(b("Πάνω σώμα · Μέγιστη προσπάθεια", "Upper · Max effort"), [L("Floor Press", 1, "1-3", 240, b("μέγιστο ημέρας (εναλλαγή: floor press / pin press / close-grip)", "daily max (rotate: floor press / pin press / close-grip)")), ...(E ? [L("Floor Press", 2, "3", 150, b("-10-15% από το μέγιστο ημέρας", "-10-15% of the daily max"))] : []), L("Skull Crusher", E ? 5 : 4, "10", 90, "RIR 1"), L("Barbell Row", E ? 5 : 4, "8", 90, "RIR 1-2"), L("Face Pull", 3, "15", 60)], "upper"),
        D(b("Κάτω σώμα · Δυναμική προσπάθεια", "Lower · Dynamic effort"), [L("Speed Box Squat", E ? 12 : 10, "2", 60, E ? "@55-65% 1RM" : "@50-60% 1RM", { tempo: "X", note: b("μέγιστη ταχύτητα, 45-60″ διάλειμμα", "max speed, 45-60″ rest") }), L("Deadlift", E ? 8 : 6, "1", 60, E ? "@65-75% 1RM" : "@60-70% 1RM", { tempo: "X" }), L("Good Morning", E ? 4 : 3, "8", 120, "RIR 2"), L(E ? "Depth Jump" : "Box Jump", 4, "3", 60)], "lower"),
        D(b("Πάνω σώμα · Δυναμική προσπάθεια", "Upper · Dynamic effort"), [L("Bench Press - With Bands", 9, "3", 60, "@50% 1RM", { tempo: "X", note: b("3 φαρδιά, 3 μέτρια, 3 στενά πιασίματα", "3 wide, 3 medium, 3 close grips") }), L("Close-grip Bench Press", E ? 4 : 3, E ? "5" : "6", 120, E ? "RIR 1" : "RIR 2"), L("Chest-supported Row", 4, "10", 75), L("Triceps Pushdown", E ? 5 : 4, "15", 60)], "upper")] }));
  }

  out.push(mk({ key: "cat-str-hf6-e", l: "e", weeks: 12, prog: [b("Εβδ. 1-4: πολλά σετ 3-5 επαναλήψεων @70-80%, συνολικά 60-90 ανεβάσματα ανά κύρια άσκηση/εβδ.", "Wk 1-4: many sets of 3-5 reps @70-80%, 60-90 total lifts per main lift per week."), b("Εβδ. 5-8: 2-4 επαναλήψεις @75-85%, όγκος -15%.", "Wk 5-8: 2-4 reps @75-85%, volume -15%."), b("Εβδ. 9-11: 1-3 επαναλήψεις @85-95%, όγκος -30%.", "Wk 9-11: 1-3 reps @85-95%, volume -30%."), b("Εβδ. 12: taper και αγώνας/δοκιμή.", "Wk 12: taper and meet/test.")],
    name: j(" · ", GOAL.str, LEVEL_TXT.e, b("Υψηλή συχνότητα 6 ημέρες (κάθισμα/πάγκος 4×, θανάτου 2×)", "High frequency, 6 days (squat/bench 4×, deadlift 2×)")),
    intro: b("Μοντέλο υψηλής συχνότητας: πολλά υπομέγιστα σετ με τέλεια τεχνική, κάθε μέρα. Απαιτεί άριστη αποκατάσταση (8+ ώρες ύπνο) και προπονητή.", "High-frequency model: many sub-maximal sets with perfect technique, every day. Requires excellent recovery (8+ hours of sleep) and a coach."),
    days: [D(b("Ημέρα 1 · Κάθισμα + πάγκος", "Day 1 · Squat + bench"), [L("Back Squat", 5, "4", 180, "@75% 1RM"), L("Barbell Bench Press", 6, "4", 150, "@75% 1RM"), L("Chest Dip", 3, "8", 90)], "lower"),
      D(b("Ημέρα 2 · Θανάτου + πάγκος", "Day 2 · Deadlift + bench"), [L("Deadlift", 5, "3", 180, "@80% 1RM"), L("Barbell Bench Press", 5, "5", 150, "@70% 1RM", { note: b("παύση 1″ στο στήθος", "1″ pause on the chest") }), L("Barbell Row", 4, "8", 90)], "lower"),
      D(b("Ημέρα 3 · Κάθισμα + πάγκος (ελαφριά)", "Day 3 · Squat + bench (light)"), [L("Back Squat", 4, "5", 150, "@70% 1RM", { tempo: "3-1-X-0" }), L("Incline Barbell Bench Press", 4, "6", 120, "RIR 3"), L("Pull-up", 4, "6", 90)], "lower"),
      D(b("Ημέρα 4 · Πάγκος βαρύς", "Day 4 · Heavy bench"), [L("Barbell Bench Press", 6, "2", 180, "@85% 1RM"), L("Close-grip Bench Press", 4, "5", 150, "@72% 1RM"), L("Face Pull", 4, "15", 60)], "upper"),
      D(b("Ημέρα 5 · Κάθισμα βαρύ + θανάτου ελλείμματος", "Day 5 · Heavy squat + deficit deadlift"), [L("Back Squat", 6, "2", 210, "@85% 1RM"), L("Deficit Deadlift", 4, "4", 180, "@70% 1RM"), L("Hanging Leg Raise", 3, "12", 60)], "lower"),
      D(b("Ημέρα 6 · Πάγκος όγκου + βοηθητικά", "Day 6 · Bench volume + accessories"), [L("Barbell Bench Press", 5, "6", 150, "@68% 1RM"), L("Seated Dumbbell Shoulder Press", 3, "10", 90), L("Chest-supported Row", 4, "10", 75), L("Triceps Pushdown", 3, "15", 60)], "upper")] }));

  // 2 ημέρες για απασχολημένους, δύναμη για γυναίκες
  for (const l of ["i", "a"]) {
    out.push(mk({ key: `cat-str-min2-${l}`, l, weeks: 10, prog: [b("Κάθε εβδομάδα: +2,5 kg όταν βγαίνουν όλα τα σετ με RPE ≤ 8.", "Every week: +2.5 kg when all sets are done at RPE ≤ 8."), b("Εβδ. 5 και 10: ελαφριά εβδομάδα (-15%).", "Wk 5 and 10: light week (-15%).")],
      name: j(" · ", GOAL.str, LEVEL_TXT[l], b("Ελάχιστη αποτελεσματική δόση: 2 ημέρες", "Minimum effective dose: 2 days")),
      intro: b("Για απασχολημένους: δύο ολόσωμες προπονήσεις 60 λεπτών που διατηρούν και ανεβάζουν τη δύναμη με λίγα αλλά βαριά σετ.", "For busy people: two 60-minute full-body sessions that keep and build strength with few but heavy sets."),
      days: [D(b("Ημέρα 1", "Day 1"), [L("Back Squat", l === "i" ? 3 : 4, "5", 180, "RPE 7-8"), L("Barbell Bench Press", l === "i" ? 3 : 4, "5", 180, "RPE 7-8"), L("Pull-up", 3, "6-8", 120, "RIR 2"), ...assist(l, [S("coreAntiExt", "core")])], "lower"),
        D(b("Ημέρα 2", "Day 2"), [L("Deadlift", l === "i" ? 2 : 3, "4", 210, "RPE 7-8"), L("Overhead Press", l === "i" ? 3 : 4, "5", 150, "RPE 7-8"), L("Barbell Row", 3, "6-8", 120, "RIR 2"), ...assist(l, [S("lunge", "acc"), S("carry", "core")])], "lower")] }));
  }
  for (const l of ["b", "i"]) {
    out.push(mk({ key: `cat-str-women3-${l}`, l, weeks: 10, condition: null,
      prog: l === "b" ? [b("Εβδ. 1-3: τεχνική, RIR 3.", "Wk 1-3: technique, RIR 3."), b("Εβδ. 4-9: +2,5 kg ή +1 επανάληψη κάθε εβδομάδα.", "Wk 4-9: +2.5 kg or +1 rep each week."), b("Εβδ. 10: ελαφριά εβδομάδα και μέτρηση 5RM.", "Wk 10: light week and 5RM test.")] : dupProg.slice(0, 4),
      name: j(" · ", GOAL.str, LEVEL_TXT[l], b("Δύναμη για γυναίκες 3 ημέρες", "Strength for women, 3 days")),
      intro: b("Βασικές ασκήσεις με μπάρα και έμφαση σε γλουτούς, πλάτη και κορμό. Η δύναμη προστατεύει τα οστά και τις αρθρώσεις σε κάθε ηλικία.", "Main barbell lifts with emphasis on glutes, back and core. Strength protects bones and joints at every age."),
      days: [D(b("Ημέρα Α", "Day A"), [L(l === "b" ? "Goblet Squat" : "Back Squat", 4, "5-6", 150, l === "b" ? "RIR 3" : "@75-80% 1RM"), L("Hip Thrust", 3, "6-8", 120, "RIR 2"), L("Dumbbell Bench Press", 3, "6-8", 120, "RIR 2"), L("Lat Pulldown", 3, "8", 90, "RIR 2"), L("Pallof Press", 3, perSide(10), 60)], "lower"),
        D(b("Ημέρα Β", "Day B"), [L(l === "b" ? "Trap Bar Deadlift" : "Deadlift", 3, "5", 180, l === "b" ? "RIR 3" : "@75-80% 1RM"), L("Overhead Press", 3, "6", 120, "RIR 2"), L("Bulgarian Split Squat", 3, perLeg(8), 90, "RIR 2"), L("Chest-supported Row", 3, "8", 90), L("Farmer's Walk", 3, null, 90, null, { distance: "30 m" })], "lower"),
        D(b("Ημέρα Γ", "Day C"), [L(l === "b" ? "Leg Press" : "Front Squat", 3, "6", 150, "RIR 2"), L("Romanian Deadlift", 3, "8", 120, "RIR 2"), L(l === "b" ? "Assisted Pull-up" : "Pull-up", 3, "5-8", 120, "RIR 1-2"), L("Incline Dumbbell Press", 3, "8", 90), L("Dead Bug", 3, perSide(8), 45)], "full")] }));
  }
  return out;
}

// ---------------------------------------------------------------- powerlifting
function powerlifting() {
  const out = [];
  const PL = b("Powerlifting", "Powerlifting");
  const prepProg = [b("Εβδ. 1-4 · Όγκος: 4-6 × 5-6 @70-77%, βοηθητικά υψηλού όγκου.", "Wk 1-4 · Volume: 4-6 × 5-6 @70-77%, high-volume accessories."),
    b("Εβδ. 5-8 · Δύναμη: 4-5 × 3-4 @78-85%, παραλλαγές αγώνα (παύση στον πάγκο, βαθύ κάθισμα).", "Wk 5-8 · Strength: 4-5 × 3-4 @78-85%, competition variations (paused bench, full-depth squat)."),
    b("Εβδ. 9-11 · Κορύφωση: μονές @88-95% με εντολές κριτών, βοηθητικά -50%.", "Wk 9-11 · Peaking: singles @88-95% with judges' commands, accessories -50%."),
    b("Εβδ. 12 · Εβδομάδα αγώνα: δύο ελαφριές προπονήσεις @60-70% και πρώτα ανεβάσματα, ξεκούραση 2 ημέρες πριν.", "Wk 12 · Meet week: two light sessions @60-70% with openers, rest 2 days before.")];
  const ph = (reps = "5-6 → 3-4 → 1") => b(`${reps} (κατά φάση)`, `${reps} (by phase)`);
  const pct = b("@70-77% → 78-85% → 88-95% 1RM", "@70-77% → 78-85% → 88-95% 1RM");
  const sq = L("Back Squat", 5, ph(), 240, pct, { note: b("βάθος αγώνα: ισχίο κάτω από το γόνατο", "competition depth: hip below knee") });
  const bp = L("Bench Press - Powerlifting", 5, ph(), 210, pct, { note: b("παύση στο στήθος σε κάθε επανάληψη", "pause on the chest every rep") });
  const dl = L("Deadlift", 4, ph("4-5 → 2-3 → 1"), 240, pct, { note: b("στυλ αγώνα (κλασική ή sumo)", "competition style (conventional or sumo)") });
  const configs = [["b", 3], ["i", 3], ["i", 4], ["a", 4], ["a", 5], ["e", 4], ["e", 5]];
  for (const [l, dpw] of configs) {
    const days = [];
    if (dpw === 3) {
      days.push(D(b("Ημέρα 1 · Κάθισμα + πάγκος", "Day 1 · Squat + bench"), [sq, bp, ...assist(l, [S("hpull", "acc"), S("coreAntiExt", "core")])], "lower"),
        D(b("Ημέρα 2 · Θανάτου + πάγκος όγκου", "Day 2 · Deadlift + bench volume"), [dl, L("Close-grip Bench Press", 4, "6", 150, "@70% 1RM"), ...assist(l, [S("vpull", "acc"), S("hamCurl", "iso")])], "lower"),
        D(b("Ημέρα 3 · Κάθισμα παραλλαγή + πάγκος", "Day 3 · Squat variation + bench"), [L(l === "b" ? "Box Squat" : "Front Squat", 4, "5", 180, "RIR 2"), L("Barbell Bench Press", 4, "6", 150, "@72% 1RM"), L("Romanian Deadlift", 3, "8", 120, "RIR 2"), ...assist(l, [S("coreFlex", "core")])], "lower"));
    } else {
      days.push(D(b("Ημέρα 1 · Κάθισμα αγώνα", "Day 1 · Competition squat"), [sq, L("Front Squat", 3, "5", 150, "RIR 2"), ...assist(l, [S("hamCurl", "iso"), S("coreAntiExt", "core")])], "lower"),
        D(b("Ημέρα 2 · Πάγκος αγώνα", "Day 2 · Competition bench"), [bp, L("Overhead Press", 3, "6", 150, "RIR 2"), ...assist(l, [S("hpull", "acc"), S("triceps", "iso")])], "upper"),
        D(b("Ημέρα 3 · Άρση θανάτου αγώνα", "Day 3 · Competition deadlift"), [dl, L("Deficit Deadlift", 3, "4", 180, "@70% 1RM"), ...assist(l, [S("vpull", "acc"), S("coreFlex", "core")])], "lower"),
        D(b("Ημέρα 4 · Πάγκος όγκου + βοηθητικά", "Day 4 · Bench volume + accessories"), [L("Close-grip Bench Press", 4, "6", 150, "@72% 1RM"), L("Incline Barbell Bench Press", 3, "8", 120, "RIR 2"), ...assist(l, [S("hpull", "acc", 1), S("rear", "iso"), S("biceps", "iso")])], "upper"));
      if (dpw === 5) days.push(D(b("Ημέρα 5 · Κάθισμα ελαφρύ + πάγκος ταχύτητας", "Day 5 · Light squat + speed bench"), [L("Back Squat", 4, "3", 150, "@65% 1RM", { tempo: "3-2-X-0", note: b("παύση 2″ στο κάτω σημείο", "2″ pause at the bottom") }), L("Barbell Bench Press", 6, "3", 90, "@60% 1RM", { tempo: "X" }), ...assist(l, [S("lunge", "acc"), S("coreAntiRot", "core")])], "lower"));
    }
    out.push(mk({ key: `cat-pl-meet${dpw}-${l}`, l, weeks: 12, sport: PL, prog: prepProg,
      name: j(" · ", PL, LEVEL_TXT[l], l === "b" ? b("Πρώτος αγώνας: προετοιμασία 12 εβδομάδων, 3 ημέρες", "First meet: 12-week prep, 3 days") : fmt(b("Προετοιμασία αγώνα 12 εβδομάδων, {0} ημέρες", "12-week meet prep, {0} days"), dpw)),
      intro: b("Προετοιμασία για αγώνα powerlifting (κάθισμα, πάγκος, άρση θανάτου) με κανονισμούς ομοσπονδίας: βάθος, παύση στο στήθος, εντολές κριτών.", "Prep for a powerlifting meet (squat, bench, deadlift) under federation rules: depth, paused bench, judges' commands."),
      days }));
  }
  for (const l of ["a", "e"]) {
    const E = l === "e";
    out.push(mk({ key: `cat-pl-peak4-${l}`, l, weeks: 6, sport: PL,
      prog: [b("Εβδ. 1-2: 3-4 × 2-3 @85-88%.", "Wk 1-2: 3-4 × 2-3 @85-88%."), b("Εβδ. 3-4: μονές @90-95%, βοηθητικά μόνο για τον κορμό.", "Wk 3-4: singles @90-95%, accessories for the trunk only."), b("Εβδ. 5: ανοίγματα (opener) @90%, όγκος -50%.", "Wk 5: openers @90%, volume -50%."), b("Εβδ. 6: αγώνας.", "Wk 6: meet.")],
      name: j(" · ", PL, LEVEL_TXT[l], b("Κορύφωση (peaking) 6 εβδομάδων, 4 ημέρες", "6-week peaking, 4 days")),
      intro: b("Τελικές 6 εβδομάδες πριν τον αγώνα: ο όγκος πέφτει, η ένταση ανεβαίνει, η κόπωση «διαλύεται» ώστε να εκφραστεί η μέγιστη δύναμη.", "The final 6 weeks before a meet: volume drops, intensity rises, fatigue dissipates so maximal strength can show."),
      days: [D(b("Ημέρα 1 · Κάθισμα", "Day 1 · Squat"), [L("Back Squat", E ? 5 : 4, "1-3", 240, E ? "@87-97% 1RM" : "@85-95% 1RM"), L("Back Squat", E ? 3 : 2, E ? "2" : "3", 180, E ? b("-15%, παύση 2″ στο κάτω σημείο", "-15%, 2″ pause at the bottom") : b("-10% (back-off)", "-10% (back-off)")), L("Plank", 3, null, 60, null, { duration: "45″" })], "lower"),
        D(b("Ημέρα 2 · Πάγκος", "Day 2 · Bench"), [L("Bench Press - Powerlifting", E ? 6 : 5, "1-3", 210, E ? "@87-97% 1RM" : "@85-95% 1RM", { note: b("με εντολές κριτή", "with judge's commands") }), L("Close-grip Bench Press", 3, "4", 150, "@75% 1RM"), L("Chest-supported Row", 3, "8", 90)], "upper"),
        D(b("Ημέρα 3 · Άρση θανάτου", "Day 3 · Deadlift"), [L("Deadlift", E ? 4 : 3, "1-2", 270, E ? "@87-97% 1RM" : "@85-95% 1RM"), ...(E ? [L("Rack Pull", 2, "2", 180, "@95-100% 1RM deadlift")] : []), L("Hanging Leg Raise", 3, "10", 60)], "lower"),
        D(b("Ημέρα 4 · Πάγκος ταχύτητας + κάθισμα ελαφρύ", "Day 4 · Speed bench + light squat"), [L("Barbell Bench Press", E ? 8 : 6, "2", 90, E ? "@70% 1RM" : "@65% 1RM", { tempo: "X" }), L("Back Squat", 3, "2", 150, "@70% 1RM", { tempo: "X" }), L("Face Pull", 3, "15", 60)], "lower")] }));
  }
  for (const [l, dpw] of [["i", 3], ["a", 4]]) {
    const days = [D(b("Πάγκος · Βαρύς", "Bench · Heavy"), [L("Bench Press - Powerlifting", 5, "3", 210, "@80-87% 1RM"), L("Pin Presses", 3, "3", 180, "RPE 8"), L("Barbell Row", 4, "6", 120, "RIR 2"), L("Triceps Dip", 3, "8", 90)], "upper"),
      D(b("Πάγκος · Όγκος", "Bench · Volume"), [L("Barbell Bench Press", 5, "6", 150, "@70% 1RM"), L("Incline Dumbbell Press", 3, "10", 90, "RIR 2"), L("Chest-supported Row", 4, "10", 75), L("Skull Crusher", 3, "10", 75)], "upper"),
      D(b("Πάγκος · Ταχύτητα + κάτω σώμα συντήρηση", "Bench · Speed + lower-body maintenance"), [L("Bench Press - With Bands", 8, "3", 60, "@50-55% 1RM", { tempo: "X" }), L("Back Squat", 3, "5", 150, "RPE 7"), L("Romanian Deadlift", 3, "6", 120, "RPE 7"), L("Face Pull", 3, "15", 60)], "lower")];
    if (dpw === 4) days.push(D(b("Ώμοι & τρικέφαλα", "Shoulders & triceps"), [L("Overhead Press", 4, "6", 150, "RIR 2"), L("Close-grip Bench Press", 4, "6", 150, "@72% 1RM"), L("Lat Pulldown", 4, "10", 75), L("Rope Pushdown", 3, "15", 60)], "upper"));
    out.push(mk({ key: `cat-pl-bench${dpw}-${l}`, l, weeks: 10, sport: PL, prog: [b("Εβδ. 1-4: όγκος (5 × 5-6 @72-78%).", "Wk 1-4: volume (5 × 5-6 @72-78%)."), b("Εβδ. 5-8: ένταση (5 × 2-3 @82-90%).", "Wk 5-8: intensity (5 × 2-3 @82-90%)."), b("Εβδ. 9: χαλάρωση. Εβδ. 10: δοκιμή 1RM.", "Wk 9: taper. Wk 10: 1RM test.")],
      name: j(" · ", PL, LEVEL_TXT[l], fmt(b("Εξειδίκευση πάγκου (bench only) {0} ημέρες", "Bench press specialisation (bench only), {0} days"), dpw)),
      intro: b("Για αγώνες μόνο πάγκου ή για όσους θέλουν να «σπάσουν» το πλατό στον πάγκο: τρεις διαφορετικοί τύποι πάγκου την εβδομάδα, κάτω σώμα σε συντήρηση.", "For bench-only meets or anyone stuck on the bench: three different bench sessions a week, lower body on maintenance."),
      days }));
  }
  return out;
}

// ---------------------------------------------------------------- ολυμπιακή άρση
function weightlifting() {
  const WL = b("Άρση βαρών (ολυμπιακή)", "Olympic weightlifting");
  const out = [];
  const prog = {
    b: [b("Εβδ. 1-4: τεχνική με άδεια μπάρα ή ελαφριά βάρη, 3-5 επαναλήψεις.", "Wk 1-4: technique with an empty bar or light weights, 3-5 reps."), b("Εβδ. 5-8: +2-5 kg/εβδ. μόνο αν η τεχνική μένει ίδια.", "Wk 5-8: +2-5 kg/wk only if technique stays the same."), b("Εβδ. 9-10: δοκιμή 3RM στις παραλλαγές «power».", "Wk 9-10: 3RM test in the power variations.")],
    i: [b("Εβδ. 1-3: 5-6 × 3 @70-75% στις άρσεις, 5 × 5 στα καθίσματα.", "Wk 1-3: 5-6 × 3 @70-75% on the lifts, 5 × 5 on squats."), b("Εβδ. 4: αποφόρτιση.", "Wk 4: deload."), b("Εβδ. 5-7: 5 × 2 @78-85%.", "Wk 5-7: 5 × 2 @78-85%."), b("Εβδ. 8: μέγιστα στο αρασέ και στο επολέ-ζετέ.", "Wk 8: maxes in the snatch and clean & jerk.")],
    a: [b("Μεσόκυκλοι 4 εβδομάδων: όγκος (70-80%) → ένταση (80-90%) → κορύφωση (90-100%).", "4-week mesocycles: volume (70-80%) → intensity (80-90%) → peak (90-100%)."), b("Μια ημέρα την εβδομάδα: βαριές μονές μέχρι το μέγιστο ημέρας.", "One day a week: heavy singles up to the daily max."), b("Εβδ. 12: αγώνας ή δοκιμή.", "Wk 12: competition or test.")],
    e: [b("Μεσόκυκλοι 4 εβδομάδων με 2 προπονήσεις κάποιες ημέρες, 400-600 ανεβάσματα/μήνα.", "4-week mesocycles with double sessions on some days, 400-600 lifts/month."), b("Ένταση 80-100% με τον προπονητή να ορίζει το μέγιστο ημέρας.", "Intensity 80-100% with the coach setting the daily max."), b("Κορύφωση 3 εβδομάδων πριν από κάθε αγώνα.", "3-week peak before each competition.")],
  };
  const pc = (l) => ({ b: "@60-70%", i: "@70-85%", a: "@75-90%", e: "@80-100%" })[l] + " 1RM";
  const configs = [["b", 3], ["i", 3], ["i", 4], ["a", 4], ["a", 5], ["e", 5], ["e", 6]];
  for (const [l, dpw] of configs) {
    const bg = l === "b";
    const snatch = bg ? "Power Snatch" : "Snatch";
    const clean = bg ? "Hang Clean" : "Clean and Jerk";
    const pool = [
      D(b("Αρασέ + κάθισμα", "Snatch + squat"), [L(bg ? "Overhead Squat" : "Snatch Balance", 3, "3", 90, bg ? b("ελαφρύ, τεχνική", "light, technique") : "@60-70%"), L(snatch, bg ? 5 : 6, bg ? "3" : "2", 120, pc(l)), L("Snatch Pull", 4, "3", 120, "@90-100% " + (bg ? "Power Snatch" : "Snatch")), L("Back Squat", 5, bg ? "5" : "3", 180, bg ? "RIR 2" : "@75-85% 1RM")], "full", "free"),
      D(b("Επολέ-ζετέ + πιέσεις", "Clean & jerk + presses"), [L(clean, bg ? 5 : 6, bg ? "3" : b("1+1", "1+1"), 120, pc(l)), L(bg ? "Push Press" : "Split Jerk", 4, bg ? "5" : "2", 120, bg ? "RIR 2" : "@80% 1RM"), L("Clean Pull", 4, "3", 120, b("@90-105% του επολέ", "@90-105% of clean")), L("Front Squat", 4, "3", 180, bg ? "RIR 2" : "@75-85% 1RM")], "full", "free"),
      D(b("Παραλλαγές «power» + έλξεις", "Power variations + pulls"), [L("Power Snatch", 5, "2", 90, "@70% 1RM"), L("Power Clean", 5, "2", 90, "@75% 1RM"), L("Romanian Deadlift", 3, "6", 120, "RIR 2"), L("Pull-up", 3, "8", 90), L("Hanging Leg Raise", 3, "10", 60)], "full", "free"),
      D(b("Βαριές μονές", "Heavy singles"), [L(bg ? "Power Snatch" : "Snatch", 1, b("μέγιστο ημέρας", "daily max"), 180, b("+ 3 μονές στο -10%", "+ 3 singles at -10%")), L(bg ? "Power Clean" : "Clean and Jerk", 1, b("μέγιστο ημέρας", "daily max"), 180, b("+ 3 μονές στο -10%", "+ 3 singles at -10%")), L("Back Squat", 3, "2", 180, "@85-90% 1RM")], "full", "free"),
      D(b("Τεχνική από ψηλά + κορμός", "Technique from blocks + trunk"), [L("Snatch from Blocks", 5, "2", 90, "@70-80% 1RM"), L("Clean from Blocks", 5, "2", 90, "@70-80% 1RM"), L("Jerk Dip Squat", 3, "3", 120, "@100% jerk"), L("Back Extension", 3, "10", 60), L("Ab Wheel Rollout", 3, "8", 60)], "full", "free"),
      D(b("Ελαφριά: κινητικότητα + βοηθητικά", "Light: mobility + accessories"), [L("Hang Snatch", 4, "3", 90, "@60-65% 1RM"), L("Hang Clean", 4, "3", 90, "@60-65% 1RM"), L("Overhead Squat", 3, "3", 90, b("ελαφρύ", "light")), L("Deep Squat Hold", 2, null, 30, null, { duration: "45″" }), L("Thoracic Extension on Foam Roller", 2, "10", 0)], "full", "free"),
    ];
    const pickDays = { 3: [0, 1, 2], 4: [0, 1, 2, 3], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] }[dpw];
    out.push(mk({ key: `cat-wl-${dpw}d-${l}`, l, weeks: { b: 10, i: 8, a: 12, e: 12 }[l], sport: WL, prog: prog[l],
      name: j(" · ", WL, LEVEL_TXT[l], fmt(b("{0} ημέρες", "{0} days"), dpw)),
      intro: bg ? b("Εισαγωγή στις ολυμπιακές άρσεις: θέσεις, έλξη, υποδοχή της μπάρας, με τις παραλλαγές «power» και από ψηλά. Ιδανικά με προπονητή άρσης βαρών.", "Introduction to the Olympic lifts: positions, pull and receiving the bar, using power and hang variations. Ideally with a weightlifting coach.")
        : b("Αρασέ και επολέ-ζετέ με τα βασικά βοηθητικά τους (έλξεις, καθίσματα, ζετέ). Τα ποσοστά αναφέρονται στο μέγιστο της κάθε άρσης.", "Snatch and clean & jerk with their main accessories (pulls, squats, jerks). Percentages refer to the max of each lift."),
      days: pickDays.map((i) => pool[i]) }));
  }
  return out;
}

// ---------------------------------------------------------------- strongman & powerbuilding
function strongman() {
  const SM = b("Strongman", "Strongman");
  const out = [];
  for (const [l, dpw] of [["i", 3], ["a", 3], ["a", 4], ["e", 4]]) {
    const V = { i: 0, a: 1, e: 2 }[l];
    const T = (arr) => arr[V];
    const days = [D(b("Ημέρα 1 · Πιέσεις πάνω από το κεφάλι", "Day 1 · Overhead"), [L("Log Lift", T([4, 5, 6]), T(["5", "3", "2-3"]), 180, T(["@70-80% 1RM", "@75-85% 1RM", "@80-90% 1RM"])), L(V ? "Push Press" : "Overhead Press", 4, T(["6", "5", "4"]), 150, T(["RIR 3", "RIR 2", "RIR 1"])), L("Farmer's Walk", 4, null, 120, b("βαρύ", "heavy"), { distance: T(["30 m", "40 m", "50 m"]) }), L(V === 2 ? "Weighted Pull Ups" : "Chin-up", 4, T(["6-8", "6-8", "5"]), 90)], "upper", "gym"),
      D(b("Ημέρα 2 · Άρση θανάτου & φορτώσεις", "Day 2 · Deadlift & loading"), [L(V ? "Axle Deadlift" : "Deadlift", T([4, 4, 5]), T(["5", "3", "2"]), 210, T(["@75% 1RM", "@80% 1RM", "@85-90% 1RM"])), L("Atlas Stones", T([4, 5, 6]), "1", 120, b("φόρτωση σε πλατφόρμα", "load to platform")), L("Sled Drag - Harness", 4, null, 90, null, { distance: "30 m" }), L("Back Extension", 3, "12", 60)], "lower", "gym"),
      D(b("Ημέρα 3 · Κάθισμα & μεταφορές", "Day 3 · Squat & carries"), [L(V === 2 ? "Front Squat" : "Back Squat", T([4, 5, 5]), T(["5", "3-5", "3"]), 180, T(["@70-80% 1RM", "@75-85% 1RM", "@80-88% 1RM"])), L("Yoke Walk", 4, null, 120, b("βαρύ", "heavy"), { distance: T(["15 m", "20 m", "25 m"]) }), L(V ? "Keg Load" : "Sandbag Load", 4, "3", 90), L("Ab Wheel Rollout", 3, "10", 60)], "lower", "gym")];
    if (dpw === 4) days.push(D(b("Ημέρα 4 · Αγωνίσματα (event day)", "Day 4 · Event day"), [L("Tire Flip", T([4, 5, 6]), T(["4", "4", "6"]), 120), L("Rickshaw Carry", 4, null, 120, null, { distance: "20 m" }), L("Sledgehammer Swings", 3, perSide(10), 60), L("Medicine Ball Slam", 3, "8", 60)], "full", "gym"));
    out.push(mk({ key: `cat-sm-${dpw}d-${l}`, l, weeks: 12, sport: SM,
      prog: [b("Εβδ. 1-4: τεχνική αγωνισμάτων, ελαφριά-μέτρια φορτία.", "Wk 1-4: event technique, light-moderate loads."), b("Εβδ. 5-8: βαριά, κοντές αποστάσεις.", "Wk 5-8: heavy, short distances."), b("Εβδ. 9-11: φορτία και χρόνοι αγώνα.", "Wk 9-11: competition loads and times."), b("Εβδ. 12: χαλάρωση.", "Wk 12: taper.")],
      name: j(" · ", SM, LEVEL_TXT[l], fmt(b("{0} ημέρες", "{0} days"), dpw)),
      intro: b("Δύναμη με αγωνίσματα strongman: log, axle, πέτρες, yoke, μεταφορές και έλκηθρο, πάνω σε βάση από καθίσματα και άρσεις θανάτου.", "Strength through strongman events: log, axle, stones, yoke, carries and sled, on a base of squats and deadlifts."),
      days }));
  }
  return out;
}
function powerbuilding() {
  const PB = b("Powerbuilding", "Powerbuilding");
  const out = [];
  for (const [l, dpw] of [["i", 4], ["a", 4], ["a", 5], ["e", 5]]) {
    const heavy = (ex) => L(ex, 4, "3-5", 210, l === "i" ? "@80-85% 1RM" : "@82-88% 1RM");
    const rest = (role, pool, k = 0) => [pool, role, k];
    const days = [
      D(b("Κάτω σώμα · Δύναμη", "Lower · Strength"), [heavy("Back Squat"), ...day("", [rest("sec", "hinge"), rest("acc", "lunge"), rest("iso", "hamCurl"), rest("core", "coreFlex")], { ctx: "gym", l, rx: rxP(l) }).items], "lower"),
      D(b("Πάνω σώμα · Δύναμη", "Upper · Strength"), [heavy("Barbell Bench Press"), ...day("", [rest("sec", "hpull"), rest("sec", "vpush"), rest("acc", "vpull"), rest("iso", "triceps")], { ctx: "gym", l, rx: rxP(l) }).items], "upper"),
      D(b("Κάτω σώμα · Υπερτροφία", "Lower · Hypertrophy"), [heavy("Deadlift"), ...day("", [rest("sec", "squat2"), rest("acc", "glute"), rest("iso", "quadIso"), rest("calf", "calf")], { ctx: "gym", l, rx: rxP(l) }).items], "lower"),
      D(b("Πάνω σώμα · Υπερτροφία", "Upper · Hypertrophy"), [L("Overhead Press", 4, "5", 180, "RPE 8"), ...day("", [rest("sec", "inclinePush"), rest("sec", "hpull", 1), rest("iso", "lat"), rest("iso", "biceps"), rest("iso", "rear")], { ctx: "gym", l, rx: rxP(l) }).items], "upper"),
    ];
    if (dpw === 5) days.push(D(b("Χέρια, ώμοι & αδύναμα σημεία", "Arms, shoulders & weak points"), day("", [rest("iso", "lat", 1), rest("iso", "biceps", 2), rest("iso", "triceps", 1), rest("iso", "chestIso"), rest("iso", "rear", 1), rest("core", "coreAntiExt")], { ctx: "gym", l, rx: rxP(l) }).items, "upper"));
    out.push(mk({ key: `cat-pb-${dpw}d-${l}`, l, weeks: 12, goal: GOAL.str,
      prog: [b("Κύριες ασκήσεις: +2,5 kg/εβδ. στα ποσοστά, αποφόρτιση κάθε 4η εβδομάδα.", "Main lifts: +2.5 kg/wk on the percentages, deload every 4th week."), b("Υπερτροφία: διπλή πρόοδος στις 8-12 επαναλήψεις.", "Hypertrophy work: double progression in the 8-12 range."), b("Εβδ. 12: δοκιμή 3RM στις τρεις βασικές.", "Wk 12: 3RM test on the three main lifts.")],
      name: j(" · ", PB, LEVEL_TXT[l], fmt(b("Δύναμη + όγκος {0} ημέρες", "Strength + size, {0} days"), dpw)),
      intro: b("Συνδυασμός powerlifting και bodybuilding: μία βαριά κύρια άσκηση στην αρχή κάθε προπόνησης και μετά δουλειά υπερτροφίας.", "Powerlifting meets bodybuilding: one heavy main lift at the start of every session followed by hypertrophy work."),
      days }));
  }
  return out;
}
const rxP = (l) => (role) => {
  const li = lvlIdx(l);
  if (role === "sec") return { sets: 3, reps: "6-10", rest: 120, load: ["RIR 2", "RIR 2", "RIR 1-2", "RIR 1"][li] };
  if (role === "acc") return { sets: 3, reps: "8-12", rest: 90, load: "RIR 1-2" };
  if (role === "iso") return { sets: 3, reps: "10-15", rest: 60, load: ["RIR 2", "RIR 1-2", "RIR 0-1", "RIR 0-1"][li] };
  if (role === "calf") return { sets: 4, reps: "10-15", rest: 60, load: "RIR 1" };
  if (role === "core") return { sets: 3, reps: "10-15", rest: 60 };
  throw new Error(role);
};

export function strength() {
  return [...general(), ...powerlifting(), ...weightlifting(), ...strongman(), ...powerbuilding()];
}
