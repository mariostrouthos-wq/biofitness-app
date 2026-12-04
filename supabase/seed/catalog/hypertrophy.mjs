// Μυϊκή μάζα (υπερτροφία): γενικά split ανά επίπεδο/εξοπλισμό, εξειδίκευση μυϊκών ομάδων, bodybuilding ελίτ.
import { b, j, fmt, lvlIdx, LEVEL_TXT, CTX, GOAL, day, program, describe, timed, perWeek, RPE_NOTE } from "./lib.mjs";

const S = (pool, role, k = 0, o = {}) => [pool, role, k, o];

/** Συνταγή υπερτροφίας ανά ρόλο. mode: std | heavy | pump */
export function rxH(l, mode = "std") {
  const li = lvlIdx(l);
  const pick = (a) => a[li];
  return (role) => {
    switch (role) {
      case "main":
        return mode === "heavy"
          ? { sets: pick([3, 4, 4, 5]), reps: pick(["6-8", "5-6", "4-6", "4-6"]), rest: pick([150, 180, 180, 180]), load: pick(["RIR 3 → 2", "RIR 2 → 1", "RIR 2 → 1", "RIR 1"]), tempo: "2-0-1-0" }
          : { sets: pick([3, 3, 4, 4]), reps: pick(["8-10", "6-10", "6-10", "6-10"]), rest: pick([120, 150, 150, 180]), load: pick(["RIR 3 → 2", "RIR 2 → 1", "RIR 2 → 0-1", "RIR 1 → 0"]), tempo: pick(["3-0-1-0", "3-0-1-0", "3-1-1-0", "3-1-1-0"]) };
      case "sec":
        return { sets: pick([3, 3, 3, 4]), reps: mode === "pump" ? "12-15" : pick(["10-12", "8-12", "8-12", "8-12"]), rest: pick([90, 120, 120, 120]), load: pick(["RIR 3 → 2", "RIR 2 → 1", "RIR 1-2", "RIR 1 → 0"]), tempo: "2-0-1-0" };
      case "acc":
        return { sets: pick([2, 3, 3, 3]), reps: mode === "pump" ? "12-15" : pick(["10-12", "10-12", "10-15", "10-15"]), rest: pick([75, 90, 90, 75]), load: pick(["RIR 2", "RIR 1-2", "RIR 1", "RIR 0-1"]) };
      case "iso":
        return {
          sets: pick([2, 3, 3, 4]), reps: mode === "pump" ? "15-20" : pick(["12-15", "12-15", "12-20", "12-20"]), rest: pick([60, 60, 60, 45]),
          load: pick(["RIR 2", "RIR 1-2", "RIR 0-1", "RIR 0"]), tempo: "2-1-1-0",
          note: li >= 3 ? b("τελευταίο σετ: myo-reps (3-5 μίνι σετ με 5 ανάσες)", "last set: myo-reps (3-5 mini-sets, 5 breaths apart)") : li >= 2 ? b("τελευταίο σετ: drop set -25%", "last set: drop set -25%") : null,
        };
      case "calf":
        return { sets: pick([3, 3, 4, 4]), reps: pick(["12-15", "10-15", "8-15", "8-15"]), rest: 60, load: pick(["RIR 2", "RIR 1", "RIR 0-1", "RIR 0"]), tempo: "2-2-1-0", note: b("παύση 2″ στο τέντωμα", "2″ pause in the stretch") };
      case "core":
        return { sets: 3, reps: pick(["10-12", "12-15", "12-15", "15"]), rest: 60 };
      default:
        throw new Error(role);
    }
  };
}

const T = {
  A: b("Ημέρα Α · Ολόσωμη", "Day A · Full body"), B: b("Ημέρα Β · Ολόσωμη", "Day B · Full body"), C: b("Ημέρα Γ · Ολόσωμη", "Day C · Full body"),
  UA: b("Πάνω σώμα Α", "Upper body A"), LA: b("Κάτω σώμα Α", "Lower body A"), UB: b("Πάνω σώμα Β", "Upper body B"), LB: b("Κάτω σώμα Β", "Lower body B"),
  U: b("Πάνω σώμα", "Upper body"), L: b("Κάτω σώμα", "Lower body"),
  PU: b("Ώθηση (στήθος, ώμοι, τρικέφαλα)", "Push (chest, shoulders, triceps)"), PL: b("Έλξη (πλάτη, πίσω ώμοι, δικέφαλα)", "Pull (back, rear delts, biceps)"),
  LG: b("Πόδια & κοιλιακοί", "Legs & abs"),
  PU2: b("Ώθηση Β (όγκος)", "Push B (volume)"), PL2: b("Έλξη Β (όγκος)", "Pull B (volume)"), LG2: b("Πόδια Β (όγκος)", "Legs B (volume)"),
  TO: b("Κορμός (στήθος, πλάτη, ώμοι)", "Torso (chest, back, shoulders)"), LI: b("Άκρα (πόδια, χέρια)", "Limbs (legs, arms)"),
  TO2: b("Κορμός Β", "Torso B"), LI2: b("Άκρα Β", "Limbs B"),
  CH: b("Στήθος & κοιλιακοί", "Chest & abs"), BK: b("Πλάτη & τραπεζοειδείς", "Back & traps"), SH: b("Ώμοι", "Shoulders"), AR: b("Χέρια & πήχεις", "Arms & forearms"),
  CB: b("Στήθος & πλάτη", "Chest & back"), SA: b("Ώμοι & χέρια", "Shoulders & arms"), CB2: b("Στήθος & πλάτη Β", "Chest & back B"), SA2: b("Ώμοι & χέρια Β", "Shoulders & arms B"),
  UPW: b("Πάνω σώμα: δύναμη", "Upper body: strength"), LPW: b("Κάτω σώμα: δύναμη", "Lower body: strength"),
  BSH: b("Πλάτη & ώμοι: υπερτροφία", "Back & shoulders: hypertrophy"), LHY: b("Πόδια: υπερτροφία", "Legs: hypertrophy"), CAR: b("Στήθος & χέρια: υπερτροφία", "Chest & arms: hypertrophy"),
};

// Θέσεις ανά τύπο ημέρας (b = απλούστερες παραλλαγές για αρχάριους).
const D = {
  fullA: (bg) => [S(bg ? "squatB" : "squat", "main"), S(bg ? "hpushB" : "hpush", "main"), S("hpull", "sec"), S("hamCurl", "iso"), S("lat", "iso"), S("coreFlex", "core")],
  fullB: (bg) => [S(bg ? "hingeB" : "hinge", "main"), S("vpush", "sec"), S("vpull", "sec"), S("lunge", "acc"), S("chestIso", "iso"), S("biceps", "iso"), S("coreAntiExt", "core")],
  fullC: (bg) => [S(bg ? "squatB" : "squat2", "sec", bg ? 1 : 0), S("inclinePush", "main"), S("hpull", "main", 1), S("glute", "acc"), S("rear", "iso"), S("triceps", "iso"), S("calf", "calf")],
  upperA: () => [S("hpush", "main"), S("hpull", "main"), S("vpush", "sec"), S("vpull", "sec"), S("lat", "iso"), S("biceps", "iso"), S("triceps", "iso")],
  upperB: () => [S("inclinePush", "main"), S("vpull", "main"), S("hpull", "sec", 1), S("chestIso", "iso"), S("rear", "iso"), S("triceps", "iso", 1), S("biceps", "iso", 1)],
  lowerA: () => [S("squat", "main"), S("hinge", "sec"), S("lunge", "acc"), S("hamCurl", "iso"), S("calf", "calf"), S("coreFlex", "core")],
  lowerB: () => [S("hinge", "main", 1), S("squat2", "sec"), S("glute", "acc"), S("quadIso", "iso"), S("hamCurl", "iso", 1), S("calf", "calf", 1), S("coreAntiRot", "core")],
  push: () => [S("hpush", "main"), S("vpush", "sec"), S("inclinePush", "acc"), S("chestIso", "iso"), S("lat", "iso"), S("triceps", "iso"), S("triceps", "iso", 1)],
  pull: () => [S("vpull", "main"), S("hpull", "main"), S("hpull", "acc", 1), S("latIso", "iso"), S("rear", "iso"), S("biceps", "iso"), S("biceps", "iso", 1)],
  legs: () => [S("squat", "main"), S("hinge", "sec"), S("lunge", "acc"), S("quadIso", "iso"), S("hamCurl", "iso"), S("calf", "calf"), S("coreFlex", "core")],
  torso: () => [S("hpush", "main"), S("hpull", "main"), S("vpush", "sec"), S("vpull", "sec"), S("chestIso", "iso"), S("rear", "iso"), S("coreAntiExt", "core")],
  limbs: () => [S("squat", "main"), S("hinge", "sec"), S("lunge", "acc"), S("hamCurl", "iso"), S("biceps", "iso"), S("triceps", "iso"), S("calf", "calf")],
  chest: () => [S("hpush", "main"), S("inclinePush", "sec"), S("hpush", "acc", 3), S("chestIso", "iso"), S("chestIso", "iso", 1), S("coreFlex", "core"), S("coreAntiExt", "core")],
  back: () => [S("vpull", "main"), S("hpull", "main"), S("vpull", "sec", 1), S("hpull", "acc", 1), S("latIso", "iso"), S("traps", "iso"), S("hinge", "acc", 7)],
  shoulders: () => [S("vpush", "main"), S("lat", "iso"), S("rear", "iso"), S("vpush", "sec", 1), S("lat", "iso", 1), S("rear", "iso", 1), S("traps", "iso", 1)],
  arms: () => [S("triceps", "sec", 4), S("biceps", "sec"), S("triceps", "iso"), S("biceps", "iso", 2), S("triceps", "iso", 1), S("biceps", "iso", 4), S("forearm", "iso", 1)],
  chestBack: () => [S("hpush", "main"), S("hpull", "main"), S("inclinePush", "sec"), S("vpull", "sec"), S("chestIso", "iso"), S("latIso", "iso"), S("coreFlex", "core")],
  shArms: () => [S("vpush", "main"), S("lat", "iso"), S("rear", "iso"), S("biceps", "sec"), S("triceps", "sec"), S("biceps", "iso", 2), S("triceps", "iso", 1)],
  upperPow: () => [S("hpush", "main"), S("hpull", "main"), S("vpush", "sec"), S("vpull", "sec"), S("biceps", "acc"), S("triceps", "acc", 4)],
  lowerPow: () => [S("squat", "main"), S("hinge", "main", 1), S("lunge", "acc"), S("hamCurl", "iso"), S("calf", "calf"), S("coreAntiExt", "core")],
  backSh: () => [S("hpull", "sec", 1), S("vpull", "sec"), S("hpull", "acc", 3), S("lat", "iso"), S("rear", "iso"), S("latIso", "iso"), S("traps", "iso")],
  legsHyp: () => [S("squat2", "sec"), S("lunge", "acc"), S("glute", "acc"), S("quadIso", "iso"), S("hamCurl", "iso", 1), S("calf", "calf", 1), S("coreFlex", "core")],
  chestArms: () => [S("inclinePush", "sec"), S("hpush", "acc", 1), S("chestIso", "iso"), S("triceps", "iso"), S("biceps", "iso"), S("triceps", "iso", 1), S("biceps", "iso", 2)],
};

// [κλειδί, τίτλος, θέσεις, ζέσταμα, mode, shift]
const SPLITS = {
  fb2: { days: 2, levels: ["b"], name: b("Full body 2 ημέρες", "Full body, 2 days"),
    intro: b("Δύο ολόσωμες προπονήσεις την εβδομάδα (π.χ. Δευτέρα και Πέμπτη): κάθε μυϊκή ομάδα δουλεύει δύο φορές με άφθονη ξεκούραση.", "Two full-body sessions a week (e.g. Monday and Thursday): every muscle group is trained twice with plenty of recovery."),
    plan: (bg) => [[T.A, D.fullA(bg), "full"], [T.B, D.fullB(bg), "full"]] },
  fb3: { days: 3, levels: ["b", "i"], name: b("Full body 3 ημέρες", "Full body, 3 days"),
    intro: b("Τρεις ολόσωμες προπονήσεις (Δευτέρα-Τετάρτη-Παρασκευή) με διαφορετική κύρια άσκηση κάθε μέρα: υψηλή συχνότητα, ιδανική για γρήγορη πρόοδο.", "Three full-body sessions (Mon-Wed-Fri) with a different main lift each day: high frequency, ideal for fast progress."),
    plan: (bg) => [[T.A, D.fullA(bg), "full"], [T.B, D.fullB(bg), "full"], [T.C, D.fullC(bg), "full"]] },
  ul4: { days: 4, levels: ["b", "i", "a"], name: b("Upper/Lower 4 ημέρες", "Upper/Lower, 4 days"),
    intro: b("Πάνω-κάτω σώμα 4 φορές την εβδομάδα (Δευ πάνω, Τρι κάτω, Πεμ πάνω, Παρ κάτω): κάθε μυς 2 φορές, με ισορροπία όγκου και ξεκούρασης.", "Upper/lower 4 times a week (Mon upper, Tue lower, Thu upper, Fri lower): each muscle twice, balancing volume and recovery."),
    plan: () => [[T.UA, D.upperA(), "upper"], [T.LA, D.lowerA(), "lower"], [T.UB, D.upperB(), "upper"], [T.LB, D.lowerB(), "lower"]] },
  ppl3: { days: 3, levels: ["i"], name: b("Push/Pull/Legs 3 ημέρες", "Push/Pull/Legs, 3 days"),
    intro: b("Ώθηση, έλξη, πόδια μία φορά την εβδομάδα, με υψηλό όγκο ανά προπόνηση. Καλό για όσους έχουν μόνο 3 ημέρες αλλά θέλουν διάσπαση.", "Push, pull and legs once a week each, with high volume per session. Good for those with only 3 days who prefer a split."),
    plan: () => [[T.PU, D.push(), "upper"], [T.PL, D.pull(), "upper"], [T.LG, D.legs(), "lower"]] },
  ppl6: { days: 6, levels: ["i", "a", "e"], name: b("Push/Pull/Legs 6 ημέρες", "Push/Pull/Legs, 6 days"),
    intro: b("Ώθηση-έλξη-πόδια δύο φορές την εβδομάδα: ο πρώτος κύκλος πιο βαρύς, ο δεύτερος με περισσότερες επαναλήψεις και άλλες παραλλαγές. Μία ημέρα ξεκούρασης.", "Push-pull-legs twice a week: the first round heavier, the second with higher reps and different variations. One rest day."),
    plan: () => [[T.PU, D.push(), "upper", "heavy"], [T.PL, D.pull(), "upper", "heavy"], [T.LG, D.legs(), "lower", "heavy"], [T.PU2, D.push(), "upper", "pump", 1], [T.PL2, D.pull(), "upper", "pump", 1], [T.LG2, D.legs(), "lower", "pump", 1]] },
  tl4: { days: 4, levels: ["i", "a"], name: b("Κορμός/Άκρα 4 ημέρες", "Torso/Limbs, 4 days"),
    intro: b("Διάσπαση κορμός-άκρα: στήθος/πλάτη/ώμοι σε μία μέρα, πόδια και χέρια σε άλλη. Τα χέρια παίρνουν περισσότερη άμεση δουλειά από το κλασικό upper/lower.", "Torso/limbs split: chest/back/shoulders on one day, legs and arms on another. Arms get more direct work than a classic upper/lower."),
    plan: () => [[T.TO, D.torso(), "upper"], [T.LI, D.limbs(), "lower"], [T.TO2, D.torso(), "upper", "pump", 1], [T.LI2, D.limbs(), "lower", "pump", 1]] },
  ulppl5: { days: 5, levels: ["i", "a", "e"], name: b("Upper/Lower + PPL 5 ημέρες", "Upper/Lower + PPL, 5 days"),
    intro: b("Υβριδικό 5ήμερο: πάνω και κάτω σώμα με έμφαση στη δύναμη στην αρχή της εβδομάδας, ώθηση-έλξη-πόδια με έμφαση στον όγκο στο τέλος.", "Hybrid 5-day plan: strength-biased upper and lower days early in the week, volume-biased push, pull and legs at the end."),
    plan: () => [[T.U, D.upperA(), "upper", "heavy"], [T.L, D.lowerA(), "lower", "heavy"], [T.PU, D.push(), "upper", "pump", 1], [T.PL, D.pull(), "upper", "pump", 1], [T.LG, D.legs(), "lower", "pump", 1]] },
  bro5: { days: 5, levels: ["i", "a"], name: b("Μία μυϊκή ομάδα την ημέρα, 5 ημέρες", "Body-part split, 5 days"),
    intro: b("Κλασική διάσπαση bodybuilding: στήθος, πλάτη, ώμοι, πόδια, χέρια. Υψηλός όγκος ανά μυϊκή ομάδα μία φορά την εβδομάδα. Για όσους απολαμβάνουν μεγάλες προπονήσεις ανά μυ.", "Classic bodybuilding split: chest, back, shoulders, legs, arms. High volume per muscle once a week. For lifters who enjoy long single-muscle sessions."),
    plan: () => [[T.CH, D.chest(), "upper"], [T.BK, D.back(), "upper"], [T.SH, D.shoulders(), "upper"], [T.LG, D.legs(), "lower"], [T.AR, D.arms(), "upper"]] },
  arnold6: { days: 6, levels: ["a", "e"], name: b("Στήθος-πλάτη / ώμοι-χέρια / πόδια, 6 ημέρες", "Chest-back / shoulders-arms / legs, 6 days"),
    intro: b("Ανταγωνιστικοί μύες στην ίδια προπόνηση (στήθος με πλάτη) και κάθε ομάδα δύο φορές την εβδομάδα. Πολύ υψηλός όγκος: μόνο με καλό ύπνο και διατροφή.", "Antagonist muscles in the same session (chest with back) and every group twice a week. Very high volume: only with good sleep and nutrition."),
    plan: () => [[T.CB, D.chestBack(), "upper", "heavy"], [T.SA, D.shArms(), "upper", "heavy"], [T.LG, D.legs(), "lower", "heavy"], [T.CB2, D.chestBack(), "upper", "pump", 1], [T.SA2, D.shArms(), "upper", "pump", 1], [T.LG2, D.legs(), "lower", "pump", 1]] },
  pwrhyp5: { days: 5, levels: ["a", "e"], name: b("Δύναμη + υπερτροφία 5 ημέρες", "Power + hypertrophy, 5 days"),
    intro: b("Δύο ημέρες βαριάς δύναμης (πάνω-κάτω, 4-6 επαναλήψεις) και τρεις ημέρες υπερτροφίας ανά περιοχή. Χτίζει μύες χωρίς να χάνεις δύναμη.", "Two heavy strength days (upper/lower, 4-6 reps) and three hypertrophy days by region. Builds muscle without losing strength."),
    plan: () => [[T.UPW, D.upperPow(), "upper", "heavy"], [T.LPW, D.lowerPow(), "lower", "heavy"], [T.BSH, D.backSh(), "upper", "pump"], [T.LHY, D.legsHyp(), "lower", "pump"], [T.CAR, D.chestArms(), "upper", "pump"]] },
};

const CTX_BY_LEVEL = { b: ["gym", "machines"], i: ["gym", "free", "machines"], a: ["gym", "free"], e: ["gym"] };
const WEEKS = { b: 8, i: 10, a: 12, e: 16 };
const AUDIENCE = {
  b: b("Για αρχάριους με 0-6 μήνες σωστής προπόνησης.", "For beginners with 0-6 months of proper training."),
  i: b("Για μέσο επίπεδο: 6 μήνες έως 2 χρόνια σταθερής προπόνησης.", "For intermediates: 6 months to 2 years of consistent training."),
  a: b("Για προχωρημένους με 2+ χρόνια προπόνησης και καλή τεχνική στις βασικές ασκήσεις.", "For advanced lifters with 2+ years of training and solid technique on the main lifts."),
  e: b("Για αθλητές bodybuilding/physique ή ασκούμενους υψηλού επιπέδου με 5+ χρόνια προπόνησης.", "For bodybuilding/physique athletes or high-level trainees with 5+ years of training."),
};
export const PROG_H = {
  b: [b("Εβδ. 1-2: μάθε την τεχνική με RIR 3 (3 επαναλήψεις «ρεζέρβα»).", "Wk 1-2: learn the technique at RIR 3 (3 reps in reserve)."),
    b("Εβδ. 3-6: διπλή πρόοδος: όταν βγαίνει το πάνω όριο επαναλήψεων σε όλα τα σετ, ανέβασε το βάρος 2,5-5%.", "Wk 3-6: double progression: when you hit the top of the rep range on all sets, add 2.5-5% load."),
    b("Εβδ. 7-8: RIR 1-2 στα τελευταία σετ. Μετά: επανάληψη του κύκλου ή πέρασμα σε μέσο επίπεδο.", "Wk 7-8: RIR 1-2 on the last sets. Then: repeat the cycle or move to an intermediate plan.")],
  i: [b("Εβδ. 1: όπως γράφεται, RIR 3.", "Wk 1: as written, RIR 3."),
    b("Εβδ. 2-4: +1 σετ ανά εβδομάδα στις 2 πρώτες ασκήσεις κάθε ημέρας, RIR 2 → 1.", "Wk 2-4: +1 set per week on the first 2 exercises of each day, RIR 2 → 1."),
    b("Εβδ. 5: αποφόρτιση: μισά σετ, ίδιο βάρος, RIR 4.", "Wk 5: deload: half the sets, same load, RIR 4."),
    b("Εβδ. 6-9: +2,5-5% στις κύριες ασκήσεις με τον όγκο της εβδ. 4, RIR 1.", "Wk 6-9: +2.5-5% on the main lifts with week-4 volume, RIR 1."),
    b("Εβδ. 10: αποφόρτιση και νέες μετρήσεις (βάρος, περιφέρειες, φωτογραφίες).", "Wk 10: deload and re-measure (weight, girths, photos).")],
  a: [b("3 μεσόκυκλοι × 4 εβδομάδες (3 φόρτωσης + 1 αποφόρτισης).", "3 mesocycles × 4 weeks (3 loading + 1 deload)."),
    b("Εβδ. 1-3, 5-7, 9-11: +1 σετ/εβδ. ανά μυϊκή ομάδα (από ~12 έως ~20 σετ/εβδ.), RIR 2 → 0 στις απομονώσεις.", "Wk 1-3, 5-7, 9-11: +1 set/week per muscle group (from ~12 up to ~20 weekly sets), RIR 2 → 0 on isolation work."),
    b("Εβδ. 4, 8, 12: αποφόρτιση στο 50% των σετ.", "Wk 4, 8, 12: deload to 50% of the sets."),
    b("Μεσόκυκλος 2 και 3: άλλαξε παραλλαγή στην κύρια άσκηση (π.χ. πρόσθιο αντί για πίσω κάθισμα) για νέο ερέθισμα.", "Mesocycles 2 and 3: swap the main-lift variation (e.g. front instead of back squat) for a fresh stimulus.")],
  e: [b("4 μπλοκ × 4 εβδομάδες (3 φόρτωσης + 1 αποφόρτισης), με αλλαγή παραλλαγών κάθε μπλοκ.", "4 blocks × 4 weeks (3 loading + 1 deload), changing variations each block."),
    b("Όγκος: από το ελάχιστο αποτελεσματικό (~12 σετ/μυ) έως το μέγιστο ανεκτό (~22 σετ/μυ) μέσα σε κάθε μπλοκ.", "Volume: from minimum effective (~12 sets/muscle) up to maximum recoverable (~22 sets/muscle) within each block."),
    b("Ένταση: RIR 1 → 0 στις βασικές, αποτυχία με τεχνικές έντασης στην απομόνωση την 3η εβδομάδα κάθε μπλοκ.", "Intensity: RIR 1 → 0 on compounds, failure with intensity techniques on isolation in week 3 of each block."),
    b("Κάθε 4 εβδομάδες: σωματική σύσταση. Στόχος +0,25-0,5% σωματικού βάρους/εβδ. εκτός αγώνων.", "Every 4 weeks: body composition check. Target +0.25-0.5% body weight per week in the off-season.")],
};

function build({ key, name, intro, plan, l, ctx, weeks, extraWeeks = [], dpw, extraDays }) {
  const used = new Set();
  const days = plan.map(([title, slots, warm, mode = "std", shift = 0]) =>
    day(title, slots, { ctx, l, rx: rxH(l, mode), warm, used: mode === "std" ? used : new Set(), shift, sort: true }));
  if (extraDays) extraDays(days);
  return program({
    key, name, level: l, goal: GOAL.hyp, days_per_week: dpw ?? days.length, weeks,
    description: describe(j(" ", intro, AUDIENCE[l], fmt(b("Εξοπλισμός: {0}.", "Equipment: {0}."), CTX[ctx].label)), [...PROG_H[l], ...extraWeeks], [RPE_NOTE]),
    days,
  });
}

export function hypertrophy() {
  const out = [];
  for (const [sk, sp] of Object.entries(SPLITS)) {
    for (const l of sp.levels) {
      for (const ctx of CTX_BY_LEVEL[l]) {
        out.push(build({
          key: `cat-hyp-${sk}-${ctx}-${l}`,
          name: j(" · ", GOAL.hyp, LEVEL_TXT[l], sp.name, CTX[ctx].label),
          intro: sp.intro, plan: sp.plan(l === "b"), l, ctx, weeks: WEEKS[l],
        }));
      }
    }
  }
  out.push(...specialization(), ...elite());
  return out;
}

// ---------------------------------------------------------------- εξειδίκευση
const SPEC = {
  chest: { name: b("Εξειδίκευση στήθους", "Chest specialization"), focus: [S("inclinePush", "main"), S("hpush", "sec", 1), S("chestIso", "iso"), S("chestIso", "iso", 2)] },
  back: { name: b("Εξειδίκευση πλάτης", "Back specialization"), focus: [S("vpull", "main"), S("hpull", "sec", 1), S("latIso", "iso"), S("hpull", "acc", 3)] },
  shoulders: { name: b("Εξειδίκευση ώμων", "Shoulder specialization"), focus: [S("vpush", "main", 1), S("lat", "iso"), S("rear", "iso"), S("lat", "iso", 1)] },
  arms: { name: b("Εξειδίκευση χεριών", "Arm specialization"), focus: [S("biceps", "sec"), S("triceps", "sec", 4), S("biceps", "iso", 2), S("triceps", "iso", 1)] },
  glutes: { name: b("Εξειδίκευση γλουτών", "Glute specialization"), focus: [S("glute", "main"), S("lunge", "acc"), S("abd", "iso"), S("glute", "iso", 3)] },
  legs: { name: b("Εξειδίκευση ποδιών", "Leg specialization"), focus: [S("squat", "main", 1), S("lunge", "acc"), S("quadIso", "iso"), S("hamCurl", "iso")] },
};
const SPEC_INTRO = b(
  "Η επιλεγμένη μυϊκή ομάδα δουλεύει 3 φορές την εβδομάδα και πρώτη στην προπόνηση, ενώ οι υπόλοιπες μένουν σε όγκο συντήρησης (~6-8 σετ/εβδ.). Κράτα την εξειδίκευση 6-8 εβδομάδες και μετά γύρνα σε ισορροπημένο πρόγραμμα.",
  "The chosen muscle group is trained 3 times a week and first in the session, while everything else stays at maintenance volume (~6-8 sets/week). Keep the specialization for 6-8 weeks, then return to a balanced plan.",
);
function specialization() {
  const out = [];
  for (const [tk, t] of Object.entries(SPEC)) {
    for (const l of ["i", "a"]) {
      for (const dpw of [4, 5]) {
        const lower = tk === "glutes" || tk === "legs";
        const tag = b(`Εξειδίκευση: ${t.name.el.replace("Εξειδίκευση ", "")}`, t.name.en);
        const f = t.focus;
        const plan = dpw === 4
          ? [[j(" + ", T.UA, tag), lower ? [...D.upperA().slice(0, 5), f[3]] : [f[0], f[1], ...D.upperA().slice(0, 4)], "upper"],
            [j(" + ", T.LA, tag), lower ? [f[0], f[1], ...D.lowerA().slice(0, 4)] : [...D.lowerA().slice(0, 5), f[2]], "lower"],
            [j(" + ", T.UB, tag), lower ? D.upperB().slice(0, 5) : [f[2], f[3], ...D.upperB().slice(0, 4)], "upper", "pump", 1],
            [j(" + ", T.LB, tag), lower ? [f[2], f[3], ...D.lowerB().slice(0, 4)] : [...D.lowerB().slice(0, 5), f[3]], "lower", "pump", 1]]
          : [[T.U, D.upperA().slice(0, 5), "upper", "heavy"], [T.L, D.lowerA().slice(0, 5), "lower", "heavy"],
            [tag, [...t.focus, ...(lower ? [S("calf", "calf")] : [S("coreFlex", "core")])], lower ? "lower" : "upper"],
            [lower ? T.U : T.L, lower ? D.upperB().slice(0, 5) : D.lowerB().slice(0, 5), lower ? "upper" : "lower", "pump", 1],
            [j(" Β · ", tag, b("όγκος", "volume")), t.focus.map(([p, r, k]) => S(p, r === "main" ? "sec" : r, k + 1)), lower ? "lower" : "upper", "pump", 1]];
        out.push(build({
          key: `cat-hyp-spec-${tk}-${dpw}d-${l}`,
          name: j(" · ", GOAL.hyp, LEVEL_TXT[l], t.name, perWeek(dpw)),
          intro: SPEC_INTRO, plan, l, ctx: "gym", weeks: 8,
        }));
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- bodybuilding ελίτ
function elite() {
  const l = "e";
  const cardio = (mins, note) => timed("Incline Treadmill Walk", 1, `${mins}′`, 0, { note });
  const liss = b("χαμηλή ένταση (ζώνη 2), μετά τα βάρη", "low intensity (zone 2), after lifting");
  const prep = build({
    key: "cat-hyp-prep6-gym-e",
    name: j(" · ", GOAL.hyp, LEVEL_TXT.e, b("Προετοιμασία αγώνων bodybuilding 16 εβδομάδες", "Bodybuilding contest prep, 16 weeks")),
    intro: b("Διατήρηση μυϊκής μάζας σε θερμιδικό έλλειμμα: ο όγκος μειώνεται σταδιακά, η ένταση μένει υψηλή, η αερόβια αυξάνεται βήμα-βήμα. Στόχος απώλεια 0,5-1% σωματικού βάρους/εβδ.", "Keep muscle in a calorie deficit: volume is reduced gradually, intensity stays high, cardio increases step by step. Target loss 0.5-1% body weight per week."),
    // Υψηλή ένταση στις 3 πρώτες ημέρες, χαμηλότερος όγκος/pump στις επόμενες, άλλες παραλλαγές ασκήσεων από το PPL εκτός αγώνων.
    plan: SPLITS.ppl6.plan().map(([t, slots, warm, , shift = 0], i) => [t, slots, warm, i < 3 ? "heavy" : "pump", shift + 1]), l, ctx: "gym", weeks: 16,
    extraWeeks: [b("Προετοιμασία: εβδ. 1-4 αερόβια 3 × 20′, εβδ. 5-10 4 × 30′, εβδ. 11-15 5-6 × 40′, βήματα 10.000 → 14.000/ημέρα.", "Prep: wk 1-4 cardio 3 × 20′, wk 5-10 4 × 30′, wk 11-15 5-6 × 40′, steps 10,000 → 14,000/day."),
      b("Εβδ. 16 (εβδομάδα αγώνα): όγκος -50%, μόνο ελαφριά pump προπόνηση, πόζες καθημερινά.", "Wk 16 (peak week): volume -50%, light pump training only, daily posing.")],
    extraDays: (days) => days.forEach((d, i) => i % 2 === 0 && d.items.push(cardio(30, liss))),
  });
  const physique = build({
    key: "cat-hyp-physique5-gym-e",
    name: j(" · ", GOAL.hyp, LEVEL_TXT.e, b("Men's physique / classic: ώμοι, πλάτη, πάνω στήθος", "Men's physique / classic: shoulders, back, upper chest")),
    intro: b("Για αγωνιζόμενους physique: προτεραιότητα στο «V» (πλάγιοι ώμοι, πλάτος πλάτης) και στο πάνω στήθος, πόδια σε όγκο διατήρησης.", "For physique competitors: priority on the V-taper (side delts, lat width) and upper chest, legs at maintenance volume."),
    plan: [[T.SH, D.shoulders(), "upper"], [T.BK, D.back(), "upper"], [T.CH, [S("inclinePush", "main"), ...D.chest().slice(1)], "upper"], [T.LG, D.legs().slice(0, 6), "lower"], [T.SA, D.shArms(), "upper", "pump", 1]],
    l, ctx: "gym", weeks: 16,
  });
  const bikini = build({
    key: "cat-hyp-bikini5-gym-e",
    name: j(" · ", GOAL.hyp, LEVEL_TXT.e, b("Bikini / wellness: γλουτοί, ώμοι, πλάτη", "Bikini / wellness: glutes, shoulders, back")),
    intro: b("Για αθλήτριες bikini/wellness: γλουτοί 3 φορές την εβδομάδα, πλάγιοι ώμοι και πλάτη για αναλογίες, τετρακέφαλοι σε μέτριο όγκο.", "For bikini/wellness athletes: glutes 3 times a week, side delts and back for proportions, quads at moderate volume."),
    plan: [[b("Γλουτοί & οπίσθιοι Α", "Glutes & hamstrings A"), [S("glute", "main"), S("hinge", "sec"), S("lunge", "acc"), S("abd", "iso"), S("hamCurl", "iso"), S("glute", "iso", 3)], "lower"],
      [T.BSH, D.backSh(), "upper"], [b("Πόδια (τετρακέφαλοι & γλουτοί)", "Legs (quads & glutes)"), [S("squat", "main", 1), S("lunge", "acc", 1), S("quadIso", "iso"), S("abd", "iso", 1), S("calf", "calf")], "lower"],
      [T.SH, D.shoulders().slice(0, 5), "upper"], [b("Γλουτοί Β (όγκος)", "Glutes B (volume)"), [S("glute", "sec", 1), S("hinge", "acc", 3), S("lunge", "acc", 3), S("abd", "iso"), S("glute", "iso", 4)], "lower", "pump", 1]],
    l, ctx: "gym", weeks: 16,
  });
  const offseason = build({
    key: "cat-hyp-offseason4-gym-e",
    name: j(" · ", GOAL.hyp, LEVEL_TXT.e, b("Bodybuilding εκτός αγώνων: upper/lower υψηλής έντασης 4 ημέρες", "Bodybuilding off-season: high-intensity upper/lower, 4 days")),
    intro: b("Χαμηλός όγκος, μέγιστη ένταση: 1-2 σετ εργασίας ανά άσκηση μέχρι την αποτυχία μετά από σετ προσέγγισης. Για έμπειρους που ανακάμπτουν αργά από μεγάλο όγκο.", "Low volume, maximal intensity: 1-2 work sets per exercise to failure after ramp-up sets. For experienced lifters who recover slowly from high volume."),
    plan: [[T.UA, D.upperA(), "upper", "heavy"], [T.LA, D.lowerA(), "lower", "heavy"], [T.UB, D.upperB(), "upper", "heavy", 1], [T.LB, D.lowerB(), "lower", "heavy", 1]],
    l, ctx: "gym", weeks: 12,
  });
  for (const d of offseason.days) for (const x of d.items) if (x.sets && x.sets > 2 && !/ζέσταμα/.test(x.note ?? "")) { x.sets = 2; x.load = "RIR 0"; }
  return [prep, physique, bikini, offseason];
}
