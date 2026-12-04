// Πρωτόκολλα αποκατάστασης βασισμένα σε δημοσιευμένα πρωτόκολλα φυσικοθεραπείας πανεπιστημιακών νοσοκομείων
// (Mass General Brigham / Massachusetts General Hospital, Brigham and Women's, UW Health).
// Είναι ΠΕΡΙΛΗΨΗ με δικά μας λόγια, όχι αυτούσιο κείμενο. Κάθε πρόγραμμα έχει σύνδεσμο στο πρωτότυπο PDF.
// Τα πρώτα 7 είναι γραμμένα εδώ. Τα υπόλοιπα είναι ένα JSON ανά πρωτόκολλο στο supabase/seed/rehab/ (μορφή: rehab/README.md).
//
// Κάθε φάση του πρωτοκόλλου είναι μία «ημέρα» του προγράμματος, με week = εβδομάδα έναρξης της φάσης.
// Τα κείμενα γράφονται με b(ελληνικά, αγγλικά): το generator γράφει τα αγγλικά στο src/lib/i18n/en-rehab.ts.
// Ασκήσεις: [name_en από exercises.txt, σετ, επαναλήψεις, διάλειμμα σε δευτερόλεπτα, σημείωση]

import { readdirSync, readFileSync } from "node:fs";

export const rehabEn = {};
const b = (el, en) => {
  // Το ίδιο ελληνικό κείμενο μπορεί να έχει ελαφρώς διαφορετική μετάφραση σε δύο αρχεία: κρατάμε την πρώτη.
  if (rehabEn[el] === undefined) rehabEn[el] = en;
  return el;
};

const PDF = "https://www.massgeneralbrigham.org/content/dam/unified-xwalk/pdf/patient-education/english/";
const sourceLine = (org, title, rev, url) =>
  b(
    `Πηγή: ${org}, «${title}»${rev ? `, αναθεώρηση ${rev}` : ""}. ${url}`,
    `Source: ${org}, "${title}"${rev ? `, revised ${rev}` : ""}. ${url}`,
  );
const source = (title, rev, file) =>
  sourceLine("Mass General Brigham Sports Medicine (Massachusetts General Hospital)", title, rev, PDF + file);

const NOTES = b(
  "Πρωτόκολλο μετά από χειρουργείο: εφαρμόζεται μόνο με έγκριση του χειρουργού και σε συνεργασία με φυσικοθεραπευτή, που μπορεί να το αλλάξει ανάλογα με την επέμβαση. " +
    "Οι εβδομάδες είναι ενδεικτικές: περνάμε στην επόμενη φάση μόνο όταν πληρούνται τα κριτήρια της φάσης. " +
    "Σταματήστε και ενημερώστε τον γιατρό σε αυξανόμενο πόνο, πρήξιμο, πυρετό ή αίσθημα αστάθειας.",
  "Post-surgery protocol: use only with the surgeon's approval and together with a physiotherapist, who may adjust it to the procedure. " +
    "Weeks are a guide: move to the next phase only when that phase's criteria are met. " +
    "Stop and tell the doctor about increasing pain, swelling, fever or a feeling of instability.",
);

const NOTES_CONSERVATIVE = b(
  "Πρόγραμμα αποκατάστασης χωρίς χειρουργείο: ξεκινά μετά από διάγνωση γιατρού ή φυσικοθεραπευτή, που μπορεί να το προσαρμόσει. " +
    "Οι εβδομάδες είναι ενδεικτικές: περνάμε στην επόμενη φάση μόνο όταν πληρούνται τα κριτήρια της φάσης. " +
    "Σταματήστε και ενημερώστε τον γιατρό σε αυξανόμενο πόνο, πρήξιμο, μούδιασμα ή αδυναμία.",
  "Non-surgical rehab program: start after a diagnosis from a doctor or physiotherapist, who may adjust it. " +
    "Weeks are a guide: move to the next phase only when that phase's criteria are met. " +
    "Stop and tell the doctor about increasing pain, swelling, numbness or weakness.",
);

const desc = (summary, phases, src) =>
  b(
    `${summary[0]}\n\nΦάσεις και κριτήρια:\n${phases.map((p) => `• ${p[0]}`).join("\n")}\n\n${src}`,
    `${summary[1]}\n\nPhases and criteria:\n${phases.map((p) => `• ${p[1]}`).join("\n")}\n\n${rehabEn[src]}`,
  );

// Περιοχές σώματος (condition) για τα πρωτόκολλα, με αγγλικά
export const CONDITIONS = {
  "Γόνατο": "Knee", "Ώμος": "Shoulder", "Ισχίο": "Hip", "Αστράγαλος": "Ankle", "Πόδι": "Foot",
  "Αγκώνας": "Elbow", "Καρπός / χέρι": "Wrist / hand", "Οπίσθιοι μηριαίοι": "Hamstrings",
  "Οσφυϊκή μοίρα": "Lower back", "Αυχενική μοίρα": "Neck", "Κνήμη": "Lower leg",
  "Γνάθος (ΚΓΔ)": "Jaw (TMJ)", "Ακρωτηριασμός": "Amputation", "Ρευματολογικά": "Rheumatology",
};
for (const [el, en] of Object.entries(CONDITIONS)) b(el, en);

// Συχνά κείμενα
const perLeg = (n) => b(`${n} ανά πόδι`, `${n} per leg`);
const perSide = (n) => b(`${n} ανά πλευρά`, `${n} per side`);
const hold = (n, s) => b(`${n} × ${s}″ κράτημα`, `${n} × ${s}″ hold`);
const painFree = b("χωρίς πόνο", "pain-free");
const noLag = b("μόνο αν το γόνατο μένει τελείως τεντωμένο", "only if the knee stays fully straight");
const light = b("ελαφριά αντίσταση", "light resistance");
const inRange = b("μόνο στο επιτρεπτό εύρος", "only within the allowed range");
const lowBox = b("χαμηλό ύψος", "low height");

export const rehabPrograms = [
  // ------------------------------------------------------------ ACL
  {
    key: "rehab-mgb-acl-reconstruction",
    name: b("Αποκατάσταση μετά από χειρουργείο πρόσθιου χιαστού (ACL)", "Rehab after ACL reconstruction"),
    level: "beginner", goal: "Υγεία & αποκατάσταση", condition: "Γόνατο", days_per_week: 3, duration_weeks: 36,
    description: desc(
      [
        "Πρωτόκολλο 6 φάσεων από την πρώτη εβδομάδα μέχρι την επιστροφή στο άθλημα (περίπου 9-12 μήνες για πλήρες παιχνίδι). Με μόσχευμα από πτώμα ή οπίσθιους μηριαίους η φόρτιση και οι ασκήσεις οπίσθιων καθυστερούν. Αν έγινε και συρραφή μηνίσκου, ακολουθείται το πιο συντηρητικό πρωτόκολλο.",
        "6-phase protocol from week one to return to sport (about 9-12 months to full play). With an allograft or hamstring graft, weight bearing and hamstring work are delayed. If a meniscus repair was also done, follow the more conservative protocol.",
      ],
      [
        ["Φάση 1 (εβδ. 0-2): νάρθηκας κλειδωμένος σε έκταση και πατερίτσες, φόρτιση όσο αντέχει (μερική για 6 εβδ. σε μόσχευμα πτώματος/οπίσθιων). Όχι περιστροφές στο πόδι. Επόμενη φάση όταν: πλήρης έκταση 0°, καλή σύσπαση τετρακεφάλου, ανύψωση τεντωμένου ποδιού χωρίς υστέρηση.", "Phase 1 (wk 0-2): brace locked straight and crutches, weight bearing as tolerated (partial for 6 wk with allograft/hamstring graft). No pivoting. Next phase when: full extension 0°, good quad contraction, straight leg raise without lag."],
        ["Φάση 2 (εβδ. 3-5): αποκατάσταση κάμψης και φυσιολογικού βαδίσματος. Επόμενη φάση όταν: πρήξιμο ελάχιστο και σταθερό, κάμψη έως 10° από το υγιές, έκταση ίδια με το υγιές.", "Phase 2 (wk 3-5): restore flexion and normal gait. Next phase when: swelling minimal and stable, flexion within 10° of the other side, extension equal."],
        ["Φάση 3 (εβδ. 6-8): προοδευτική ενδυνάμωση σε ένα πόδι, ο νάρθηκας σταματά στις 6 εβδ. με εντολή γιατρού. Επόμενη φάση όταν: χωρίς πόνο/πρήξιμο μετά την άσκηση, φυσιολογικό βάδισμα, πλήρες εύρος, σφάλμα αίσθησης θέσης κάτω από 5°.", "Phase 3 (wk 6-8): progressive single-leg strength; brace stops at 6 wk per the doctor. Next phase when: no pain/swelling after exercise, normal gait, full range, joint position error under 5°."],
        ["Φάση 4 (εβδ. 9-12): ήπια πλειομετρικά με τα δύο πόδια. Επόμενη φάση όταν: καμία αστάθεια, 10 καθίσματα στο ένα πόδι με σωστή τεχνική ως 60°, δύναμη τετρακεφάλου, οπίσθιων και γλουτών ≥80% του υγιούς.", "Phase 4 (wk 9-12): gentle two-leg plyometrics. Next phase when: no instability, 10 good single-leg squats to 60°, quad, hamstring and glute strength ≥80% of the other side."],
        ["Φάση 5 (3-5 μήνες): πρόγραμμα επιστροφής στο τρέξιμο και ευκινησίας. Επόμενη φάση όταν: έγκριση γιατρού, τρέξιμο χωρίς πόνο/πρήξιμο, δύναμη ≥90%, λόγος οπίσθιων/τετρακεφάλου ≥66%, τεστ αλμάτων ≥90%.", "Phase 5 (3-5 months): return-to-running and agility program. Next phase when: doctor's clearance, running without pain/swelling, strength ≥90%, hamstring/quad ratio ≥66%, hop tests ≥90%."],
        ["Φάση 6 (6+ μήνες): αλλαγές κατεύθυνσης και πλήρης προπόνηση (απότομες αλλαγές ~7-9 μήνες, αγώνας ~9-12 μήνες). Επιστροφή όταν: δύναμη και άλματα ≥95% του υγιούς, καλή τεχνική προσγείωσης και ψυχολογική ετοιμότητα.", "Phase 6 (6+ months): cutting and full training (hard cutting ~7-9 months, matches ~9-12 months). Return when: strength and hop tests ≥95% of the other side, good landing technique and psychological readiness."],
      ],
      source("Rehabilitation Protocol for ACL Reconstruction", "8/2024", "rehabilitation-protocol-for-acl.pdf"),
    ),
    notes: NOTES,
    days: [
      { week: 1, title: b("Φάση 1 · εβδ. 0-2: προστασία μοσχεύματος, πλήρης έκταση", "Phase 1 · wk 0-2: protect the graft, full extension"), items: [
        ["Ankle Pumps", 3, "20", 0],
        ["Patellar Mobilization", 1, "2′", 0],
        ["Heel Prop", 3, "5′", 0, b("για πλήρη έκταση", "for full extension")],
        ["Prone Hang", 2, "3-5′", 0],
        ["Heel Slide", 3, "10", 30, b("με πετσέτα", "with a towel")],
        ["Quad Set", 3, hold(10, 5), 30],
        ["Straight Leg Raise", 3, "10", 30, noLag],
        ["Side-lying Hip Abduction", 3, "10", 30],
        ["Multi-angle Quad Isometrics", 2, hold(10, 5), 30],
        ["Standing Calf Raise", 3, "15", 30],
        ["Calf Stretch", 3, "30″", 0],
        ["Hamstring Stretch", 3, "30″", 0],
      ] },
      { week: 3, title: b("Φάση 2 · εβδ. 3-5: κάμψη και βάδισμα", "Phase 2 · wk 3-5: flexion and gait"), items: [
        ["Stationary Bike", 1, "10-15′", 0, light],
        ["Quad Stretch", 2, "30″", 0],
        ["Hip Flexor Stretch", 2, "30″", 0],
        ["Standing Hamstring Curl", 3, "12", 30, b("με αντίσταση μόνο μετά τις 12 εβδ. σε μόσχευμα οπίσθιων", "add resistance only after 12 wk with a hamstring graft")],
        ["Mini Squat", 3, "12", 45, b("0-60°", "0-60°")],
        ["Ball Wall Squat", 3, "10", 45],
        ["Leg Press", 3, "12", 60, b("0-60°, ελαφρύ βάρος", "0-60°, light weight")],
        ["Step-up", 3, perLeg(10), 45, lowBox],
        ["Glute Bridge", 3, "12", 30],
        ["Clamshell", 3, perSide(15), 30],
        ["Hip Hike", 2, "12", 30],
        ["Single-leg Stand", 3, "30″", 15],
        ["Lateral Step-over", 2, "10", 30],
        ["Joint Position Retraining", 1, "5′", 0],
      ] },
      { week: 6, title: b("Φάση 3 · εβδ. 6-8: ενδυνάμωση σε ένα πόδι", "Phase 3 · wk 6-8: single-leg strength"), items: [
        ["Elliptical", 1, "10-15′", 0, b("από την 8η εβδομάδα", "from week 8")],
        ["Lateral Lunge", 3, perSide(8), 45],
        ["Banded Lateral Walk", 3, b("15 βήματα", "15 steps"), 30],
        ["Dumbbell Romanian Deadlift", 3, "10", 60],
        ["Single-leg Romanian Deadlift", 3, perLeg(8), 45],
        ["Swiss Ball Leg Curl", 3, "10", 45],
        ["Single-leg Leg Press", 3, "10", 60],
        ["Slide Board Lunge", 3, perLeg(8), 45],
        ["Lateral Step-up", 3, "10", 45],
        ["Step-down", 3, "10", 45],
        ["Single-leg Squat (partial)", 3, "8", 45],
        ["Leg Extension", 3, "12", 45, b("μόνο 90-45°", "90-45° only")],
        ["Hip Abduction Machine", 2, "15", 30],
        ["Seated Calf Raise", 3, "15", 30],
        ["Wobble Board Balance", 3, "30″", 15],
      ] },
      { week: 9, title: b("Φάση 4 · εβδ. 9-12: πρώτα πλειομετρικά", "Phase 4 · wk 9-12: first plyometrics"), items: [
        ["Stationary Bike", 1, "10′", 0],
        ["Medicine Ball Slam", 3, "10", 45],
        ["Pogo Hops", 3, "20″", 45, b("με τα δύο πόδια, στην αρχή με στήριξη", "two legs, with support at first")],
        ["Box Jump", 3, "6", 60, lowBox],
        ["Depth Jump", 2, "5", 60, b("πολύ μικρό ύψος, μαλακή προσγείωση", "very low box, soft landing")],
        ["Single-leg Squat (partial)", 3, "10", 45],
        ["Step-down", 3, "12", 45],
        ["Single-leg Romanian Deadlift", 3, perLeg(10), 45],
        ["Wobble Board Balance", 3, "30″", 15],
      ] },
      { week: 13, title: b("Φάση 5 · 3-5 μήνες: τρέξιμο και ευκινησία", "Phase 5 · 3-5 months: running and agility"), items: [
        ["Walk/Jog Intervals", 1, "20-30′", 0, b("μαλακή επιφάνεια, +10% την εβδομάδα το πολύ", "soft surface, at most +10% a week")],
        ["Agility Ladder Drills", 3, "30″", 45],
        ["Cone Shuttle Run", 3, "4", 60, b("μπρος-πίσω, φρενάρισμα σε 3 βήματα", "forward-back, 3-step deceleration")],
        ["Broad Jump", 3, "5", 60],
        ["Tuck Jump", 3, "6", 60],
        ["Lateral Bound", 3, perSide(6), 60],
        ["Single-leg Squat (partial)", 3, "10", 45],
        ["Nordic Hamstring Curl", 2, "5", 90],
      ] },
      { week: 26, title: b("Φάση 6 · 6+ μήνες: επιστροφή στο άθλημα", "Phase 6 · 6+ months: return to sport"), items: [
        ["Treadmill Run", 1, "20-40′", 0],
        ["Cone Shuttle Run", 4, "4", 60, b("αλλαγές κατεύθυνσης 90° και 180°", "90° and 180° changes of direction")],
        ["Skater Jump", 3, perSide(8), 60],
        ["Lateral Bound", 3, perSide(8), 60],
        ["Box Jump", 3, "6", 60],
        ["Agility Ladder Drills", 3, "30″", 45],
        ["Star Excursion Balance", 3, perLeg(5), 30],
      ] },
    ],
  },

  // ------------------------------------------------------------ Μηνίσκος
  {
    key: "rehab-mgb-meniscus-repair",
    name: b("Αποκατάσταση μετά από συρραφή μηνίσκου", "Rehab after meniscus repair"),
    level: "beginner", goal: "Υγεία & αποκατάσταση", condition: "Γόνατο", days_per_week: 3, duration_weeks: 26,
    description: desc(
      [
        "Πρωτόκολλο 6 φάσεων μετά από αρθροσκοπική συρραφή μηνίσκου. Πιο αργά σε σύνθετες ρήξεις και συρραφές all-inside. Δεν καλύπτει συρραφή ρίζας μηνίσκου ή μεταμόσχευση.",
        "6-phase protocol after arthroscopic meniscus repair. Go slower with complex tears and all-inside repairs. Does not cover meniscal root repair or transplant.",
      ],
      [
        ["Φάση 1 (εβδ. 0-3): νάρθηκας κλειδωμένος, πατερίτσες, μερική φόρτιση, κάμψη κάτω από 90°, όχι ενεργητική κάμψη γονάτου. Επόμενη φάση όταν: έκταση 0°, κάμψη 90°, ανύψωση τεντωμένου ποδιού χωρίς υστέρηση.", "Phase 1 (wk 0-3): brace locked, crutches, partial weight bearing, flexion under 90°, no active knee bending. Next phase when: extension 0°, flexion 90°, straight leg raise without lag."],
        ["Φάση 2 (εβδ. 3-6): συνεχίζει η μερική φόρτιση, κάμψη κάτω από 90° εκτός αν πει αλλιώς ο γιατρός. Επόμενη φάση όταν: χωρίς πρήξιμο, κάμψη 120°, έκταση ίδια με το υγιές.", "Phase 2 (wk 3-6): still partial weight bearing, flexion under 90° unless the doctor says otherwise. Next phase when: no swelling, flexion 120°, extension equal to the other side."],
        ["Φάση 3 (εβδ. 6-9): νάρθηκας και πατερίτσες σταματούν με εντολή γιατρού. Επόμενη φάση όταν: χωρίς πόνο/πρήξιμο μετά την άσκηση, φυσιολογικό βάδισμα, πλήρες εύρος.", "Phase 3 (wk 6-9): brace and crutches stop per the doctor. Next phase when: no pain/swelling after exercise, normal gait, full range."],
        ["Φάση 4 (εβδ. 9-12): ενδυνάμωση σε ένα πόδι. Επόμενη φάση όταν: 10 καθίσματα στο ένα πόδι ως 60°, δύναμη ≥80% του υγιούς.", "Phase 4 (wk 9-12): single-leg strength. Next phase when: 10 single-leg squats to 60°, strength ≥80% of the other side."],
        ["Φάση 5 (3-5 μήνες): επιστροφή στο τρέξιμο και ευκινησία. Επόμενη φάση όταν: έγκριση γιατρού, τρέξιμο χωρίς πόνο, δύναμη και άλματα ≥90%.", "Phase 5 (3-5 months): return to running and agility. Next phase when: doctor's clearance, pain-free running, strength and hop tests ≥90%."],
        ["Φάση 6 (6+ μήνες): αλλαγές κατεύθυνσης, προπόνηση χωρίς επαφή, μετά πλήρης. Ολοκλήρωση όταν: δύναμη και άλματα ≥90% του υγιούς.", "Phase 6 (6+ months): cutting, non-contact then full practice. Complete when: strength and hop tests ≥90% of the other side."],
      ],
      source("Rehabilitation Protocol for Meniscus Repair", "4/2021", "rehabilitation-protocol-for-meniscus-repair.pdf"),
    ),
    notes: NOTES,
    days: [
      { week: 1, title: b("Φάση 1 · εβδ. 0-3: προστασία συρραφής", "Phase 1 · wk 0-3: protect the repair"), items: [
        ["Ankle Pumps", 3, "20", 0],
        ["Patellar Mobilization", 1, "2′", 0],
        ["Heel Prop", 3, "5′", 0],
        ["Prone Hang", 2, "3-5′", 0],
        ["Heel Slide", 3, "10", 30, b("υποβοηθούμενη, κάτω από 90°", "assisted, under 90°")],
        ["Quad Set", 3, hold(10, 5), 30],
        ["Straight Leg Raise", 3, "10", 30, noLag],
        ["Side-lying Hip Abduction", 3, "10", 30],
        ["Multi-angle Quad Isometrics", 2, hold(10, 5), 30],
        ["Hamstring Stretch", 3, "30″", 0, b("καθιστός", "seated")],
      ] },
      { week: 4, title: b("Φάση 2 · εβδ. 3-6: έλεγχος πρηξίματος, ήπια ενδυνάμωση", "Phase 2 · wk 3-6: control swelling, gentle strength"), items: [
        ["Stationary Bike", 1, "10′", 0, b("μόνο για εύρος κίνησης, χωρίς αντίσταση", "range of motion only, no resistance")],
        ["Upper Body Ergometer", 1, "10′", 0],
        ["Standing Calf Raise", 3, "15", 30],
        ["Clamshell", 3, perSide(15), 30],
        ["Plank", 3, "20-30″", 30],
        ["Glute Bridge", 3, "12", 30, b("με τα πόδια ψηλά", "feet elevated")],
        ["Wobble Board Balance", 3, "30″", 15, b("με τα δύο πόδια", "two legs")],
        ["Joint Position Retraining", 1, "5′", 0],
      ] },
      { week: 7, title: b("Φάση 3 · εβδ. 6-9: βάδισμα και δύναμη", "Phase 3 · wk 6-9: gait and strength"), items: [
        ["Stationary Bike", 1, "15′", 0],
        ["Quad Stretch", 2, "30″", 0],
        ["Calf Stretch", 2, "30″", 0],
        ["Mini Squat", 3, "12", 45, b("0-60°", "0-60°")],
        ["Ball Wall Squat", 3, "10", 45],
        ["Standing Hamstring Curl", 3, "12", 30],
        ["Swiss Ball Leg Curl", 3, "10", 45],
        ["Hip Hike", 2, "12", 30],
        ["Leg Press", 3, "12", 60],
        ["Hip Abduction Machine", 2, "15", 30],
        ["Seated Calf Raise", 3, "15", 30],
        ["Wobble Board Balance", 3, "30″", 15, b("στο ένα πόδι", "single leg")],
      ] },
      { week: 10, title: b("Φάση 4 · εβδ. 9-12: ενδυνάμωση σε ένα πόδι", "Phase 4 · wk 9-12: single-leg strength"), items: [
        ["Elliptical", 1, "15′", 0],
        ["Box Squat", 3, "10", 60],
        ["Lateral Lunge", 3, perSide(8), 45],
        ["Single-leg Leg Press", 3, "10", 60],
        ["Slide Board Lunge", 3, perLeg(8), 45],
        ["Lateral Step-up", 3, "10", 45],
        ["Step-down", 3, "10", 45],
        ["Single-leg Squat (partial)", 3, "8", 45],
        ["Seated Leg Curl", 3, "12", 45],
        ["Dumbbell Romanian Deadlift", 3, "10", 60],
      ] },
      { week: 13, title: b("Φάση 5 · 3-5 μήνες: τρέξιμο και ευκινησία", "Phase 5 · 3-5 months: running and agility"), items: [
        ["Walk/Jog Intervals", 1, "20-30′", 0, b("μαλακή επιφάνεια, +10% την εβδομάδα το πολύ", "soft surface, at most +10% a week")],
        ["Agility Ladder Drills", 3, "30″", 45],
        ["Box Jump", 3, "6", 60, lowBox],
        ["Broad Jump", 3, "5", 60],
        ["Lateral Bound", 3, perSide(6), 60],
        ["Single-leg Squat (partial)", 3, "10", 45],
      ] },
      { week: 26, title: b("Φάση 6 · 6+ μήνες: επιστροφή στο άθλημα", "Phase 6 · 6+ months: return to sport"), items: [
        ["Treadmill Run", 1, "20-40′", 0],
        ["Cone Shuttle Run", 4, "4", 60, b("αλλαγές κατεύθυνσης 90° και 180°", "90° and 180° changes of direction")],
        ["Skater Jump", 3, perSide(8), 60],
        ["Tuck Jump", 3, "6", 60],
        ["Star Excursion Balance", 3, perLeg(5), 30],
      ] },
    ],
  },

  // ------------------------------------------------------------ Στροφικό πέταλο
  {
    key: "rehab-mgb-rotator-cuff-repair",
    name: b("Αποκατάσταση μετά από συρραφή στροφικού πετάλου (μικρή-μέτρια ρήξη)", "Rehab after rotator cuff repair (small to medium tear)"),
    level: "beginner", goal: "Υγεία & αποκατάσταση", condition: "Ώμος", days_per_week: 3, duration_weeks: 24,
    description: desc(
      [
        "Πρωτόκολλο 7 φάσεων μετά από συρραφή μικρής ή μέτριας ρήξης στροφικού πετάλου. Πιο αργά σε ρήξη πάνω από 3 εκ., σε ρήξη πολλών τενόντων ή με διαβήτη/αυξημένο βάρος. Ενδυνάμωση του στροφικού μόνο μετά τις 13 εβδομάδες με έγκριση γιατρού.",
        "7-phase protocol after repair of a small or medium rotator cuff tear. Go slower for tears over 3 cm, multiple tendons, or diabetes/higher body weight. Rotator cuff strengthening only after 13 weeks with the doctor's clearance.",
      ],
      [
        ["Φάση 1 (εβδ. 0-3): νάρθηκας με μαξιλάρι απαγωγής (και τη νύχτα), καμία ενεργητική κίνηση ώμου, καμία ανύψωση βάρους, όχι στήριξη στα χέρια. Παθητικά: έξω στροφή <20°, ανύψωση <90°. Επόμενη φάση όταν: παθητική ανύψωση 90°, έξω στροφή 20°.", "Phase 1 (wk 0-3): sling with abduction pillow (also at night), no active shoulder motion, no lifting, no weight on the hands. Passive: external rotation <20°, elevation <90°. Next phase when: passive elevation 90°, external rotation 20°."],
        ["Φάση 2 (εβδ. 4-6): ίδιος νάρθηκας, αρχίζουν υποβοηθούμενες κινήσεις στα ίδια όρια. Επόμενη φάση όταν: ίδια εύρη, ελάχιστη υποκατάσταση, πόνος κάτω από 4/10.", "Phase 2 (wk 4-6): same sling, assisted motion starts within the same limits. Next phase when: same ranges, minimal compensation, pain under 4/10."],
        ["Φάση 3 (εβδ. 7-8): ο νάρθηκας σταματά, όχι βάρος πάνω από 4,5 κιλά. Ενεργητική ανύψωση ως 120°. Επόμενη φάση όταν: παθητική ανύψωση 120°, στροφές 30°, πόνος κάτω από 4/10.", "Phase 3 (wk 7-8): sling stops, no lifting over 10 lb (4.5 kg). Active elevation to 120°. Next phase when: passive elevation 120°, rotation 30°, pain under 4/10."],
        ["Φάση 4 (εβδ. 9-10): όχι βάρος πάνω από 4,5 κιλά. Επόμενη φάση όταν: παθητική ανύψωση 155°, στροφές 45°, ενεργητική ανύψωση 120°, συμμετρική κίνηση ωμοπλάτης, πόνος κάτω από 2/10.", "Phase 4 (wk 9-10): no lifting over 10 lb. Next phase when: passive elevation 155°, rotation 45°, active elevation 120°, symmetric shoulder blade motion, pain under 2/10."],
        ["Φάση 5 (εβδ. 11-12): στόχος πλήρες παθητικό και ενεργητικό εύρος. Επόμενη φάση όταν: πλήρες εύρος χωρίς πόνο.", "Phase 5 (wk 11-12): goal full passive and active range. Next phase when: full pain-free range."],
        ["Φάση 6 (εβδ. 13-16): ενδυνάμωση στροφικού με έγκριση γιατρού. Επόμενη φάση όταν: δύναμη έσω/έξω στροφής ≥85% του υγιούς, χωρίς σημεία πρόσκρουσης ή αστάθειας.", "Phase 6 (wk 13-16): rotator cuff strengthening with the doctor's clearance. Next phase when: rotation strength ≥85% of the other side, no impingement or instability signs."],
        ["Φάση 7 (4-6 μήνες): σταδιακή επιστροφή σε βαριά δουλειά ή άθλημα, εξατομικευμένα και μετά από συζήτηση με τον χειρουργό.", "Phase 7 (4-6 months): gradual return to heavy work or sport, individualised and after discussing it with the surgeon."],
      ],
      source("Rehabilitation Protocol for Rotator Cuff Repair - Small to Medium Tear", "6/2020", "rehabilitation-protocol-for-rotator-cuff-tear-small-to-medium-tear.pdf"),
    ),
    notes: NOTES,
    days: [
      { week: 1, title: b("Φάση 1 · εβδ. 0-3: προστασία, παθητικό εύρος", "Phase 1 · wk 0-3: protect, passive range"), items: [
        ["Pendulum Swing", 2, "30″", 0, b("χαλαρός ώμος", "relaxed shoulder")],
        ["Table Slide (shoulder flexion)", 2, "10", 0, b("ανύψωση κάτω από 90°", "elevation under 90°")],
        ["Hand Grip Squeeze", 3, "15", 0],
        ["Wrist Mobility", 1, "1′", 0, b("και κάμψη-έκταση αγκώνα", "plus elbow bending and straightening")],
        ["Scapular Retraction", 3, hold(10, 5), 30, b("από τη 2η εβδομάδα", "from week 2")],
        ["Low Row (band)", 2, "10", 30, b("από τη 2η εβδομάδα, χωρίς λάστιχο αρχικά", "from week 2, no band at first")],
      ] },
      { week: 4, title: b("Φάση 2 · εβδ. 4-6: υποβοηθούμενη κίνηση", "Phase 2 · wk 4-6: assisted motion"), items: [
        ["Pendulum Swing", 1, "30″", 0],
        ["Cane Shoulder Flexion", 3, "10", 30, b("κάτω από 90°", "under 90°")],
        ["Cane External Rotation", 3, "10", 30, b("κάτω από 20°", "under 20°")],
        ["Table Slide (shoulder flexion)", 2, "10", 0],
        ["Scapular Retraction", 3, hold(10, 5), 30],
        ["Band Shoulder Extension", 2, "10", 30, b("χωρίς λάστιχο, ως τους γοφούς", "no band, to the hips")],
      ] },
      { week: 7, title: b("Φάση 3 · εβδ. 7-8: ενεργητική κίνηση", "Phase 3 · wk 7-8: active motion"), items: [
        ["Cane Shoulder Flexion", 2, "10", 30, b("ως 120°", "to 120°")],
        ["Wall Climb", 2, "10", 30, b("ως 120°", "to 120°")],
        ["Supine Serratus Punch", 3, "10", 30],
        ["Band Shoulder Extension", 3, "12", 30, light],
        ["Low Row (band)", 3, "12", 30, light],
        ["One-arm Dumbbell Row", 2, "12", 30, b("πολύ ελαφρύ", "very light")],
        ["Band Curl", 2, "12", 30],
      ] },
      { week: 9, title: b("Φάση 4 · εβδ. 9-10: ενεργητική ανύψωση", "Phase 4 · wk 9-10: active elevation"), items: [
        ["Cane Shoulder Flexion", 2, "10", 30, b("ως 155°", "to 155°")],
        ["Wall Climb", 2, "10", 30],
        ["Push-up Plus", 3, "10", 45, b("στα γόνατα", "on the knees")],
        ["Y-T-W Raise", 2, b("8 ανά θέση", "8 per position"), 45, b("μόνο το «Ι»: μπρούμυτα έκταση ώμου, χωρίς βάρος", "only the 'I': prone shoulder extension, no weight")],
        ["Supine Serratus Punch", 3, "12", 30, light],
        ["Low Row (band)", 3, "12", 30],
      ] },
      { week: 11, title: b("Φάση 5 · εβδ. 11-12: πλήρες εύρος", "Phase 5 · wk 11-12: full range"), items: [
        ["Cane External Rotation", 2, "10", 30, b("και σε απαγωγή 90°", "also at 90° abduction")],
        ["Sleeper Stretch", 3, "30″", 0],
        ["Cross-body Shoulder Stretch", 3, "30″", 0],
        ["Chest Doorway Stretch", 2, "30″", 0],
        ["Push-up Plus", 3, "12", 45, b("στα γόνατα", "on the knees")],
        ["Band Shoulder Extension", 3, "12", 30],
      ] },
      { week: 13, title: b("Φάση 6 · εβδ. 13-16: ενδυνάμωση στροφικού", "Phase 6 · wk 13-16: rotator cuff strength"), items: [
        ["Shoulder Isometrics (IR/ER)", 2, hold(10, 5), 30],
        ["Side-lying External Rotation", 3, "12", 30, b("0,5-1 κιλό", "0.5-1 kg")],
        ["External Rotation (band)", 3, "15", 30],
        ["Internal Rotation (band)", 3, "15", 30],
        ["Y-T-W Raise", 2, b("8 ανά θέση", "8 per position"), 45],
        ["Wall Push-up", 3, "12", 30],
        ["Dynamic Hug (band)", 3, "12", 30],
        ["Rhythmic Stabilization", 3, "30″", 30, b("με τον θεραπευτή", "with the therapist")],
        ["PNF Diagonal (band)", 2, "10", 30, light],
      ] },
      { week: 17, title: b("Φάση 7 · 4-6 μήνες: επιστροφή σε δουλειά και άθλημα", "Phase 7 · 4-6 months: return to work and sport"), items: [
        ["External Rotation (band)", 3, "15", 30, b("σε απαγωγή 90°", "at 90° abduction")],
        ["Internal Rotation (band)", 3, "15", 30, b("σε απαγωγή 90°", "at 90° abduction")],
        ["PNF Diagonal (band)", 3, "12", 30],
        ["Scapular Wall Slide", 3, "10", 30, b("με λάστιχο", "with a band")],
        ["Push-up Plus", 3, "12", 45],
        ["Face Pull", 3, "15", 45],
      ] },
    ],
  },

  // ------------------------------------------------------------ Αχίλλειος
  {
    key: "rehab-mgb-achilles-repair",
    name: b("Αποκατάσταση μετά από συρραφή αχίλλειου τένοντα", "Rehab after Achilles tendon repair"),
    level: "beginner", goal: "Υγεία & αποκατάσταση", condition: "Αστράγαλος", days_per_week: 3, duration_weeks: 30,
    description: desc(
      [
        "Πρωτόκολλο 7 φάσεων μετά από συρραφή ρήξης αχίλλειου. Πιο αργά σε ενίσχυση τένοντα, επανάληψη ρήξης, χρόνια τενοντοπάθεια, μεγαλύτερη ηλικία, αυξημένο βάρος ή χρήση κορτιζόνης. Καμία έντονη διάταση γάμπας μέχρι τους 6 μήνες.",
        "7-phase protocol after Achilles rupture repair. Go slower with augmentation, re-rupture, chronic tendinopathy, older age, higher body weight or steroid use. No strong calf stretching until 6 months.",
      ],
      [
        ["Φάση 1 (εβδ. 0-1): νάρθηκας, καμία φόρτιση, πατερίτσες. Επόμενη φάση όταν: πόνος κάτω από 5/10, χωρίς σημεία φλεγμονής.", "Phase 1 (wk 0-1): splint, no weight bearing, crutches. Next phase when: pain under 5/10, no signs of infection."],
        ["Φάση 2 (εβδ. 2-3): μπότα με 3 σφήνες, καμία φόρτιση, όχι ραχιαία κάμψη πέρα από 5° κάτω από το ουδέτερο. Επόμενη φάση όταν: πόνος κάτω από 3/10, ελάχιστο πρήξιμο, πλήρης πελματιαία κάμψη/στροφές.", "Phase 2 (wk 2-3): boot with 3 wedges, no weight bearing, no dorsiflexion past 5° below neutral. Next phase when: pain under 3/10, minimal swelling, full plantarflexion/inversion/eversion."],
        ["Φάση 3 (εβδ. 4-5): φόρτιση όσο αντέχει στη μπότα με 3 σφήνες. Επόμενη φάση όταν: φυσιολογικό βάδισμα στη μπότα, παθητική ραχιαία κάμψη ως το ουδέτερο.", "Phase 3 (wk 4-5): weight bearing as tolerated in the boot with 3 wedges. Next phase when: normal gait in the boot, passive dorsiflexion to neutral."],
        ["Φάση 4 (εβδ. 6-11): μία σφήνα λιγότερη στις εβδ. 6, 8 και 10. Όχι όρθιες ανυψώσεις γάμπας. Επόμενη φάση όταν: βάδισμα στη μπότα χωρίς σφήνες και βοήθημα, παθητική ραχιαία κάμψη ≥10°.", "Phase 4 (wk 6-11): remove one wedge at weeks 6, 8 and 10. No standing calf raises. Next phase when: walking in the boot with no wedges or aid, passive dorsiflexion ≥10°."],
        ["Φάση 5 (εβδ. 12-14): αθλητικό παπούτσι με τακούνι 1 εκ. σε επίπεδο έδαφος. Επόμενη φάση όταν: φυσιολογικό βάδισμα, πλήρες εύρος σε όρθια ανύψωση με τα δύο πόδια.", "Phase 5 (wk 12-14): sneaker with a 1 cm heel lift on level ground. Next phase when: normal gait, full range in a two-leg standing calf raise."],
        ["Φάση 6 (3,5-6 μήνες): πρώτα πλειομετρικά. Επόμενη φάση όταν: τεστ αντοχής ανύψωσης φτέρνας >90% του υγιούς, 30′ γρήγορο βάδισμα χωρίς πόνο/πρήξιμο.", "Phase 6 (3.5-6 months): first plyometrics. Next phase when: heel-rise endurance test >90% of the other side, 30′ brisk walking without pain/swelling."],
        ["Φάση 7 (6+ μήνες): τρέξιμο, ευκινησία, άθλημα. Επιστροφή όταν: έγκριση γιατρού, πρόγραμμα τρεξίματος χωρίς πόνο, λειτουργικά τεστ ≥95% του υγιούς.", "Phase 7 (6+ months): running, agility, sport. Return when: doctor's clearance, running program without pain, functional tests ≥95% of the other side."],
      ],
      source("PT Guidelines for Achilles Rupture Repair", "3/2026", "pt-guidelines-for-achilles-rupture-repair.pdf"),
    ),
    notes: NOTES,
    days: [
      { week: 1, title: b("Φάση 1 · εβδ. 0-1: νάρθηκας, χωρίς φόρτιση", "Phase 1 · wk 0-1: splint, no weight bearing"), items: [
        ["Hamstring Stretch", 2, "30″", 0, b("ανάσκελα, παθητικά", "lying down, passive")],
        ["Quad Set", 3, hold(10, 5), 30],
        ["Straight Leg Raise", 3, "10", 30],
        ["Abdominal Bracing", 3, hold(10, 5), 30],
        ["Clamshell", 3, perSide(12), 30],
        ["Side-lying Hip Abduction", 3, "12", 30],
        ["Prone Hip Extension", 3, "10", 30],
        ["Prone Knee Flexion", 3, "12", 30],
      ] },
      { week: 2, title: b("Φάση 2 · εβδ. 2-3: μπότα, ήπιο εύρος αστραγάλου", "Phase 2 · wk 2-3: boot, gentle ankle range"), items: [
        ["Ankle Pumps", 3, "15", 0, b("όχι πέρα από 5° κάτω από το ουδέτερο", "not past 5° below neutral")],
        ["Ankle Alphabet", 2, "1", 0, inRange],
        ["Upper Body Ergometer", 1, "10-15′", 0],
        ["Straight Leg Raise", 3, "12", 30],
        ["Clamshell", 3, perSide(15), 30],
        ["Prone Hip Extension", 3, "12", 30],
        ["Joint Position Retraining", 1, "5′", 0],
      ] },
      { week: 4, title: b("Φάση 3 · εβδ. 4-5: φόρτιση στη μπότα", "Phase 3 · wk 4-5: weight bearing in the boot"), items: [
        ["Upper Body Ergometer", 1, "15′", 0],
        ["Seated Calf Raise", 3, "15", 30, b("χωρίς βάρος, όταν πατάει το πέλμα", "no weight, once the foot sits flat")],
        ["Arch Doming (Short Foot)", 3, "10", 0],
        ["Ankle 4-way (band)", 2, "12", 30, light],
        ["Glute Bridge", 3, "12", 30, b("σε μπάλα", "on a ball")],
        ["Swiss Ball Leg Curl", 2, "10", 45],
        ["Hip Abduction Machine", 2, "15", 30],
        ["Hip Adduction Machine", 2, "15", 30],
        ["Leg Extension", 2, "12", 30],
        ["Seated Leg Curl", 2, "12", 30],
      ] },
      { week: 6, title: b("Φάση 4 · εβδ. 6-11: λιγότερες σφήνες, φόρτιση γάμπας καθιστός", "Phase 4 · wk 6-11: fewer wedges, seated calf loading"), items: [
        ["Stationary Bike", 1, "15′", 0, b("με τη μπότα", "in the boot")],
        ["Seated Calf Raise", 3, "15", 45, b("με βάρος στους μηρούς", "with weight on the thighs")],
        ["Leg Press", 3, "12", 60, b("ο αστράγαλος να μην περνά το ουδέτερο", "ankle not past neutral")],
        ["Leg Press Calf Raise", 3, "15", 45, b("πρώτα με τα δύο, μετά με το ένα", "two legs, then one")],
        ["Ankle 4-way (band)", 3, "15", 30],
        ["Arch Doming (Short Foot)", 3, "10", 0],
      ] },
      { week: 12, title: b("Φάση 5 · εβδ. 12-14: παπούτσι, όρθιες ανυψώσεις", "Phase 5 · wk 12-14: shoes, standing calf raises"), items: [
        ["Stationary Bike", 1, "15-20′", 0],
        ["Ankle Dorsiflexion Mobilization", 2, "10", 0, b("σε σκαλί, ήπια", "on a step, gently")],
        ["Standing Calf Raise", 3, "15", 45, b("25% → 50% → 75% του βάρους στο χειρουργημένο", "25% → 50% → 75% of weight on the operated leg")],
        ["Wall Sit", 3, "30″", 45, b("με ανυψώσεις γάμπας", "with calf raises")],
        ["Hip Hike", 2, "12", 30],
        ["Forward Lunge", 3, perLeg(8), 45],
        ["Step-up", 3, perLeg(10), 45],
        ["Step-down", 3, "10", 45],
        ["Single-leg Stand", 3, "30″", 15],
        ["Wobble Board Balance", 3, "30″", 15],
      ] },
      { week: 15, title: b("Φάση 6 · 3,5-6 μήνες: δύναμη γάμπας και πρώτα άλματα", "Phase 6 · 3.5-6 months: calf strength and first hops"), items: [
        ["Elliptical", 1, "15-20′", 0],
        ["Eccentric Calf Raise", 3, "12", 45, b("ανεβαίνεις με τα δύο, κατεβαίνεις με το ένα", "up on two, down on one")],
        ["Single-leg Calf Raise", 3, "12", 45],
        ["Rebounding Calf Raise", 3, "20", 45, b("πρώτα με τα δύο πόδια", "two legs first")],
        ["Pogo Hops", 3, "20″", 60, b("μικρά άλματα στη θέση", "small hops in place")],
        ["Single-leg Squat (partial)", 3, "10", 45],
      ] },
      { week: 26, title: b("Φάση 7 · 6+ μήνες: τρέξιμο και επιστροφή στο άθλημα", "Phase 7 · 6+ months: running and return to sport"), items: [
        ["Walk/Jog Intervals", 1, "20-30′", 0],
        ["Single-leg Calf Raise", 3, "15", 45, b("από την άκρη σκαλιού", "off a step edge")],
        ["Calf Stretch", 2, "30″", 0, b("ήπια, από τον 6ο μήνα", "gently, from month 6")],
        ["Agility Ladder Drills", 3, "30″", 45],
        ["Lateral Bound", 3, perSide(6), 60],
        ["Box Jump", 3, "6", 60, lowBox],
      ] },
    ],
  },

  // ------------------------------------------------------------ Ισχίο
  {
    key: "rehab-mgb-hip-arthroscopy",
    name: b("Αποκατάσταση μετά από αρθροσκόπηση ισχίου (επιχείλιος, FAI)", "Rehab after hip arthroscopy (labrum, FAI)"),
    level: "beginner", goal: "Υγεία & αποκατάσταση", condition: "Ισχίο", days_per_week: 3, duration_weeks: 20,
    description: desc(
      [
        "Πρωτόκολλο 5 φάσεων μετά από αρθροσκόπηση ισχίου για μηροκοτυλιαία πρόσκρουση (FAI) με συρραφή επιχείλιου χόνδρου. Αποφεύγουμε τσίμπημα στη βουβωνική χώρα, φλεγμονή καμπτήρων ισχίου και πόνο μέσης. Όσοι δεν επιστρέφουν σε άθλημα μπορεί να μη χρειάζονται τις τελευταίες φάσεις.",
        "5-phase protocol after hip arthroscopy for femoroacetabular impingement (FAI) with labral repair. Avoid groin pinching, hip flexor irritation and low back pain. People not returning to sport may not need the last phases.",
      ],
      [
        ["Φάση 1 (εβδ. 0-2): μερική φόρτιση (~9 κιλά) με πατερίτσες. Κάμψη ως 90°, καθόλου έκταση πέρα από το ουδέτερο, στροφές και απαγωγή ως 30°. Όχι ενεργητική ανύψωση τεντωμένου ποδιού, όχι σταυροπόδι, καθιστός ως 30′. Επόμενη φάση όταν: ελάχιστος πόνος, βάδισμα με πατερίτσες χωρίς κουτσαμάρα.", "Phase 1 (wk 0-2): partial weight bearing (~20 lb) on crutches. Flexion to 90°, no extension past neutral, rotation and abduction to 30°. No active straight leg raise, no crossing legs, sit at most 30′. Next phase when: minimal pain, crutch gait without limping."],
        ["Φάση 2 (εβδ. 3-5): φόρτιση όσο αντέχει, απογαλακτισμός από πατερίτσες ως τις 6-8 εβδ. Έκταση ως 10°, απαγωγή και στροφές ως 45°. Επόμενη φάση όταν: βάδισμα χωρίς βοήθημα, καλός έλεγχος λεκάνης στο ένα πόδι.", "Phase 2 (wk 3-5): weight bearing as tolerated, off crutches by 6-8 wk. Extension to 10°, abduction and rotation to 45°. Next phase when: walking without an aid, good pelvic control on one leg."],
        ["Φάση 3 (εβδ. 6-11): όχι ενεργητική ανύψωση τεντωμένου ποδιού ως τις 8 εβδ., όχι τρέξιμο, όχι άλματα, όχι κάθισμα κάτω από 90°, όχι περιστροφές στο πόδι. Επόμενη φάση όταν: εύρος ≥90% του υγιούς, δύναμη ισχίου ≥75%, χωρίς πόνο.", "Phase 3 (wk 6-11): no active straight leg raise until 8 wk, no running, no jumping, no squatting below 90°, no pivoting. Next phase when: range ≥90% of the other side, hip strength ≥75%, pain-free."],
        ["Φάση 4 (12+ εβδ.): ακόμα όχι τρέξιμο και όχι βαθύ κάθισμα. Επόμενη φάση όταν: Y-balance ≥80%, δύναμη ισχίου ≥90% του υγιούς.", "Phase 4 (12+ wk): still no running and no deep squats. Next phase when: Y-balance ≥80%, hip strength ≥90% of the other side."],
        ["Φάση 5 (4+ μήνες): τροχάδην στις 16-18 εβδ. με έγκριση χειρουργού. Ολοκλήρωση όταν: τριπλό άλμα χιαστί ≥90% του υγιούς, 30′ τροχάδην και ασκήσεις αθλήματος χωρίς πόνο.", "Phase 5 (4+ months): jogging at 16-18 wk with the surgeon's clearance. Complete when: crossover triple hop ≥90% of the other side, 30′ jogging and sport drills pain-free."],
      ],
      source("Rehabilitation Protocol for Hip Arthroscopy for FAI (Labral Repair)", "7/2024", "rehabilitation-protocol-for-hip-labral-postop.pdf"),
    ),
    notes: NOTES,
    days: [
      { week: 1, title: b("Φάση 1 · εβδ. 0-2: προστασία ισχίου", "Phase 1 · wk 0-2: protect the hip"), items: [
        ["Stationary Bike", 1, "20′", 0, b("όρθιο ποδήλατο, ψηλή σέλα, χωρίς αντίσταση, ως 2 φορές τη μέρα", "upright bike, high seat, no resistance, up to twice a day")],
        ["Ankle Pumps", 3, "20", 0],
        ["Quad Set", 3, hold(10, 5), 30],
        ["Glute Set", 3, hold(10, 5), 30],
        ["Abdominal Bracing", 3, hold(10, 5), 30],
        ["Prone Knee Flexion", 3, "10", 30, b("και 15′ ξάπλωμα μπρούμυτα 2-3 φορές τη μέρα", "plus 15′ lying face down 2-3 times a day")],
        ["Hip Flexor Stretch", 2, "30″", 0, b("παθητικά ανάσκελα, όχι πέρα από το ουδέτερο", "passive lying on back, not past neutral")],
      ] },
      { week: 3, title: b("Φάση 2 · εβδ. 3-5: εύρος και έλεγχος λεκάνης", "Phase 2 · wk 3-5: range and pelvic control"), items: [
        ["Stationary Bike", 1, "20′", 0, b("χωρίς αντίσταση", "no resistance")],
        ["Quadruped Rocking", 2, "10", 0, painFree],
        ["Seated Hip Rotation on Stool", 2, "10", 0, b("ως 45°", "to 45°")],
        ["Hip Isometrics (abduction/adduction)", 2, hold(10, 5), 30],
        ["Cat-Cow", 1, "10", 0],
        ["Glute Bridge", 3, "12", 30],
        ["Clamshell", 3, perSide(12), 30, b("σε ουδέτερη θέση", "in neutral")],
        ["Standing Hip Abduction", 3, "12", 30],
        ["Standing Hip Extension", 3, "12", 30, b("ως το ουδέτερο", "to neutral")],
        ["Quadruped Hip Extension", 2, "10", 30],
        ["Single-leg Stand", 3, "20-30″", 15, b("μόνο αν η λεκάνη μένει ίσια", "only if the pelvis stays level")],
      ] },
      { week: 6, title: b("Φάση 3 · εβδ. 6-11: ενδυνάμωση ισχίου", "Phase 3 · wk 6-11: hip strength"), items: [
        ["Stationary Bike", 1, "20′", 0, b("αυξάνεις χρόνο και αντίσταση", "increase time and resistance")],
        ["Side-lying Hip Abduction", 3, "12", 30],
        ["Glute Bridge", 3, "10", 30, b("με εναλλάξ έκταση ποδιού", "with alternating leg extension")],
        ["Knee Plank", 3, "20-30″", 30],
        ["Side Plank", 3, "20″", 30, b("στα γόνατα", "on the knees")],
        ["Bird Dog", 3, perSide(8), 30],
        ["Box Squat", 3, "10", 45, b("όχι κάτω από 90°", "not below 90°")],
        ["Prone Hip Extension", 3, "12", 30],
        ["Single-leg Romanian Deadlift", 3, perLeg(8), 45],
        ["Banded Lateral Walk", 3, b("15 βήματα", "15 steps"), 30],
        ["Monster Walk", 3, b("15 βήματα", "15 steps"), 30, b("προς τα πίσω", "backwards")],
        ["Star Excursion Balance", 3, perLeg(5), 30],
        ["Pallof Press", 3, perSide(10), 30],
      ] },
      { week: 12, title: b("Φάση 4 · 12+ εβδ.: προχωρημένη δύναμη και ισορροπία", "Phase 4 · 12+ wk: advanced strength and balance"), items: [
        ["Elliptical", 1, "15-20′", 0],
        ["Goblet Squat", 3, "10", 60, b("όχι κάτω από 90°", "not below 90°")],
        ["Single-leg Romanian Deadlift", 3, perLeg(10), 45],
        ["Step-up", 3, perLeg(10), 45],
        ["Lateral Step-up", 3, "10", 45],
        ["Side Plank", 3, "30″", 30],
        ["Copenhagen Plank", 2, "15-20″", 45, b("εύκολη εκδοχή με λυγισμένο γόνατο", "easy version, knee bent")],
        ["BOSU Squat", 3, "10", 45],
      ] },
      { week: 17, title: b("Φάση 5 · 4+ μήνες: επιστροφή στο άθλημα", "Phase 5 · 4+ months: return to sport"), items: [
        ["Walk/Jog Intervals", 1, "20-30′", 0, b("από 16-18 εβδ. με έγκριση χειρουργού", "from 16-18 wk with the surgeon's clearance")],
        ["Agility Ladder Drills", 3, "30″", 45],
        ["Lateral Bound", 3, perSide(6), 60],
        ["Box Jump", 3, "6", 60, lowBox],
        ["Single-leg Squat (partial)", 3, "10", 45],
        ["Star Excursion Balance", 3, perLeg(5), 30],
      ] },
    ],
  },

  // ------------------------------------------------------------ Οπίσθιοι μηριαίοι
  {
    key: "rehab-mgb-proximal-hamstring-repair",
    name: b("Αποκατάσταση μετά από συρραφή κεντρικού τένοντα οπίσθιων μηριαίων", "Rehab after proximal hamstring tendon repair"),
    level: "beginner", goal: "Υγεία & αποκατάσταση", condition: "Οπίσθιοι μηριαίοι", days_per_week: 3, duration_weeks: 24,
    description: desc(
      [
        "Πρωτόκολλο 6 φάσεων μετά από συρραφή του τένοντα των οπίσθιων μηριαίων στο ισχίο. Τις πρώτες εβδομάδες αποφεύγουμε τον συνδυασμό κάμψης ισχίου με τεντωμένο γόνατο, που τεντώνει τη συρραφή.",
        "6-phase protocol after repair of the hamstring tendon at the hip. In the first weeks avoid hip flexion combined with a straight knee, which stretches the repair.",
      ],
      [
        ["Φάση 1 (εβδ. 0-2): ελάχιστη φόρτιση με πατερίτσες, νάρθηκας ισχίου που περιορίζει την κάμψη στις 45°, κάμψη ισχίου ως 60°. Επόμενη φάση: μετά τις 2 εβδομάδες.", "Phase 1 (wk 0-2): touch-down weight bearing on crutches, hip brace limiting flexion to 45°, hip flexion to 60°. Next phase: after 2 weeks."],
        ["Φάση 2 (εβδ. 2-6): 50% φόρτιση με πατερίτσες, ο νάρθηκας ανοίγει σταδιακά ως 90°. Καμία ενεργητική άσκηση οπίσθιων και έκτασης ισχίου. Επόμενη φάση: στις 6 εβδομάδες.", "Phase 2 (wk 2-6): 50% weight bearing on crutches, brace opened gradually to 90°. No active hamstring or hip extension work. Next phase: at 6 weeks."],
        ["Φάση 3 (εβδ. 6-12): πλήρης φόρτιση μέσα σε 2 εβδ., ο νάρθηκας σταματά στις 6-8 εβδ. Όχι τρέξιμο. Επόμενη φάση όταν: φυσιολογικό βάδισμα, δύναμη οπίσθιων 5/5 με γόνατο σε 90°.", "Phase 3 (wk 6-12): full weight bearing over 2 wk, brace stops at 6-8 wk. No running. Next phase when: normal gait, hamstring strength 5/5 with the knee at 90°."],
        ["Φάση 4 (εβδ. 13-16): μηχανήματα με προσοχή και έκκεντρη δουλειά. Για πλειομετρικά: οπίσθιοι >70-80%, γλουτοί και τετρακέφαλοι >80% του υγιούς. Για τρέξιμο: >80-90%.", "Phase 4 (wk 13-16): careful machine work and eccentric loading. For plyometrics: hamstrings >70-80%, glutes and quads >80% of the other side. For running: >80-90%."],
        ["Φάση 5 (εβδ. 16-20): βάδισμα-τροχάδην, όχι σπριντ. Επόμενη φάση όταν: πλήρες εύρος, χωρίς πόνο, ολοκληρωμένο πρόγραμμα βάδισης-τροχάδην.", "Phase 5 (wk 16-20): walk-jog, no sprinting. Next phase when: full range, pain-free, walk-jog program completed."],
        ["Φάση 6 (εβδ. 20-24): ταχύτητα, ευκινησία, άλματα μετά τις 22 εβδ. Επιστροφή όταν: δύναμη οπίσθιων, γλουτών και τετρακεφάλων >95% και άλματα >95% του υγιούς.", "Phase 6 (wk 20-24): speed, agility, jumps after 22 wk. Return when: hamstring, glute and quad strength >95% and hop tests >95% of the other side."],
      ],
      source("Rehabilitation Protocol for Proximal Hamstring Tendon Repair", "10/2021", "rehabilitation-protocol-for-proximal-hamstring-tendon.pdf"),
    ),
    notes: NOTES,
    days: [
      { week: 1, title: b("Φάση 1 · εβδ. 0-2: προστασία συρραφής", "Phase 1 · wk 0-2: protect the repair"), items: [
        ["Ankle Pumps", 3, "20", 0],
        ["Quad Set", 3, hold(10, 5), 30],
        ["Heel Slide", 2, "10", 0, b("υποβοηθούμενη, κάμψη ισχίου ως 60°", "assisted, hip flexion to 60°")],
        ["Upper Body Ergometer", 1, "10-15′", 0],
        ["Calf Stretch", 2, "30″", 0],
        ["Hip Flexor Stretch", 2, "30″", 0, b("θέση Thomas", "Thomas position")],
        ["Sciatic Nerve Glide", 2, "10", 0, b("ήπια, όχι διάταση οπίσθιων", "gentle, no hamstring stretch")],
      ] },
      { week: 3, title: b("Φάση 2 · εβδ. 2-6: ενεργοποίηση γλουτών χωρίς οπίσθιους", "Phase 2 · wk 2-6: glute activation without hamstrings"), items: [
        ["Glute Set", 3, hold(10, 5), 30, b("μπρούμυτα και ανάσκελα, πρώτα αυτό", "prone and supine, master this first")],
        ["Glute Bridge", 3, "10", 30, b("χαμηλή γέφυρα με τα δύο πόδια", "low two-leg bridge")],
        ["Side-lying Hip Abduction", 3, "12", 30],
        ["Standing Calf Raise", 3, "15", 30],
        ["Upper Body Ergometer", 1, "15′", 0],
      ] },
      { week: 7, title: b("Φάση 3 · εβδ. 6-12: πλήρης φόρτιση και ενδυνάμωση", "Phase 3 · wk 6-12: full weight bearing and strength"), items: [
        ["Stationary Bike", 1, "15′", 0],
        ["Glute Bridge", 3, "12", 30, b("με λάστιχο στους μηρούς ή μπάλα στα γόνατα", "band around thighs or ball between knees")],
        ["Plank", 3, "20-30″", 30, b("με εναλλάξ ανύψωση ποδιού", "with alternating leg lifts")],
        ["Side Plank", 3, "20″", 30],
        ["Straight Leg Raise", 3, "12", 30],
        ["Prone Knee Flexion", 3, "12", 30, b("χωρίς βάρος", "no weight")],
        ["Prone Hip Extension", 3, "12", 30],
        ["Single-leg Glute Bridge", 3, "10", 45, b("από τη 10η εβδ., πόδι σε πάγκο", "from week 10, foot on a bench")],
        ["Clamshell", 3, perSide(15), 30, b("από τη 10η εβδ.", "from week 10")],
        ["Mini Squat", 3, "12", 45, b("από τη 10η εβδ.", "from week 10")],
        ["Step-up", 3, perLeg(10), 45, b("από τη 10η εβδ.", "from week 10")],
        ["Step-down", 3, "10", 45, b("από τη 10η εβδ.", "from week 10")],
      ] },
      { week: 13, title: b("Φάση 4 · εβδ. 13-16: έκκεντρη ενδυνάμωση", "Phase 4 · wk 13-16: eccentric strength"), items: [
        ["Brisk Walking", 1, "20′", 0],
        ["Hamstring Stretch", 2, "30″", 0, b("ήπια", "gently")],
        ["Swiss Ball Leg Curl", 3, "10", 45, b("έμφαση στο κατέβασμα, μετά με το ένα πόδι", "slow lowering, then single leg")],
        ["Dumbbell Romanian Deadlift", 3, "10", 60, b("μετά σε ένα πόδι", "then single leg")],
        ["Single-leg Romanian Deadlift", 3, perLeg(8), 45],
        ["Step-up", 3, perLeg(10), 45, b("με αντίσταση από πίσω", "with resistance from behind")],
        ["Seated Leg Curl", 3, "12", 45, b("ελαφρύ βάρος", "light weight")],
      ] },
      { week: 17, title: b("Φάση 5 · εβδ. 16-20: βάδισμα-τροχάδην", "Phase 5 · wk 16-20: walk-jog"), items: [
        ["Walk/Jog Intervals", 1, "20-30′", 0, b("όχι σπριντ", "no sprinting")],
        ["Single-leg Romanian Deadlift", 3, perLeg(10), 45, b("με λάστιχο", "with a band")],
        ["Slide Board Lunge", 3, perLeg(8), 45, b("προς τα πίσω", "backwards")],
        ["Nordic Hamstring Curl", 3, "5", 90, b("μικρό εύρος, σταδιακά πιο κοντά στο πάτωμα", "short range, gradually closer to the floor")],
        ["Kettlebell Swing", 3, "15", 60],
      ] },
      { week: 21, title: b("Φάση 6 · εβδ. 20-24: ταχύτητα και επιστροφή στο άθλημα", "Phase 6 · wk 20-24: speed and return to sport"), items: [
        ["Treadmill Run", 1, "20-30′", 0],
        ["Sprint Intervals", 6, "20 m", 90, b("ως 90% της ταχύτητας", "up to 90% speed")],
        ["Agility Ladder Drills", 3, "30″", 45],
        ["Lateral Bound", 3, perSide(6), 60, b("μετά τις 22 εβδ.", "after week 22")],
        ["Broad Jump", 3, "5", 60, b("μετά τις 22 εβδ.", "after week 22")],
        ["Nordic Hamstring Curl", 3, "6", 90],
      ] },
    ],
  },

  // ------------------------------------------------------------ Κάταγμα αστραγάλου
  {
    key: "rehab-mgb-ankle-fracture-orif",
    name: b("Αποκατάσταση μετά από κάταγμα αστραγάλου με οστεοσύνθεση (ORIF)", "Rehab after ankle fracture with ORIF"),
    level: "beginner", goal: "Υγεία & αποκατάσταση", condition: "Αστράγαλος", days_per_week: 3, duration_weeks: 24,
    description: desc(
      [
        "Πρωτόκολλο 5 φάσεων μετά από χειρουργική αποκατάσταση κατάγματος αστραγάλου με πλάκα/βίδες. Η φόρτιση και η μπότα ορίζονται από τον χειρουργό.",
        "5-phase protocol after surgical fixation of an ankle fracture with plate/screws. Weight bearing and boot use are set by the surgeon.",
      ],
      [
        ["Φάση 1 (εβδ. 0-6): φόρτιση και μπότα/γύψος όπως ορίσει ο χειρουργός. Όχι κινητοποιήσεις κοντά στο κάταγμα. Επόμενη φάση όταν: πόνος κάτω από 3/10, ελάχιστο πρήξιμο, αυξημένο εύρος αστραγάλου, έγκριση για περισσότερη φόρτιση.", "Phase 1 (wk 0-6): weight bearing and boot/cast as set by the surgeon. No joint mobilisation near the fracture. Next phase when: pain under 3/10, minimal swelling, more ankle range, clearance for more weight bearing."],
        ["Φάση 2 (εβδ. 7-12): πλήρης φόρτιση και απογαλακτισμός από τη μπότα με εντολή χειρουργού. Επόμενη φάση όταν: χωρίς πόνο/πρήξιμο μετά την άσκηση, φυσιολογικό βάδισμα με παπούτσι, εύρος ίδιο με το υγιές.", "Phase 2 (wk 7-12): full weight bearing and weaning from the boot per the surgeon. Next phase when: no pain/swelling after exercise, normal gait in shoes, range equal to the other side."],
        ["Φάση 3 (εβδ. 13-16): χωρίς περιορισμούς αν έχει πωρωθεί. Επόμενη φάση όταν: καλή ισορροπία και έλεγχος του ποδιού σε όλα τα επίπεδα.", "Phase 3 (wk 13-16): no restrictions if healed. Next phase when: good balance and control of the leg in all planes."],
        ["Φάση 4 (εβδ. 17-20): πρώτα πλειομετρικά. Επόμενη φάση όταν: ανύψωση φτέρνας >90% του υγιούς, 30′ γρήγορο βάδισμα χωρίς πόνο.", "Phase 4 (wk 17-20): first plyometrics. Next phase when: heel rise >90% of the other side, 30′ brisk walking without pain."],
        ["Φάση 5 (5+ μήνες): τρέξιμο, άλματα, άθλημα. Επιστροφή όταν: έγκριση γιατρού, λειτουργικά τεστ ≥90% του υγιούς.", "Phase 5 (5+ months): running, jumping, sport. Return when: doctor's clearance, functional tests ≥90% of the other side."],
      ],
      source("Rehabilitation Protocol for Ankle Fracture with ORIF", "10/2021", "rehabilitation-protocol-for-ankle-fracture-with-orif.pdf"),
    ),
    notes: NOTES,
    days: [
      { week: 1, title: b("Φάση 1 · εβδ. 0-6: προστασία, πρήξιμο, εύρος", "Phase 1 · wk 0-6: protect, swelling, range"), items: [
        ["Ankle Pumps", 3, "20", 0],
        ["Ankle Alphabet", 2, "1", 0],
        ["Upper Body Ergometer", 1, "10-15′", 0],
        ["Quad Set", 3, hold(10, 5), 30],
        ["Straight Leg Raise", 3, "12", 30],
        ["Abdominal Bracing", 3, hold(10, 5), 30],
        ["Clamshell", 3, perSide(12), 30],
        ["Prone Hip Extension", 3, "12", 30],
        ["Prone Knee Flexion", 3, "12", 30],
        ["Seated Calf Raise", 2, "15", 30, b("χωρίς βάρος", "no weight")],
        ["Tibialis Raise", 2, "15", 30, b("καθιστός", "seated")],
        ["Arch Doming (Short Foot)", 3, "10", 0],
      ] },
      { week: 7, title: b("Φάση 2 · εβδ. 7-12: πλήρης φόρτιση και βάδισμα", "Phase 2 · wk 7-12: full weight bearing and gait"), items: [
        ["Stationary Bike", 1, "15′", 0],
        ["Ankle Dorsiflexion Mobilization", 2, "10", 0, b("σε σκαλί", "on a step")],
        ["Calf Stretch", 2, "30″", 0, b("όταν βγει η μπότα", "once out of the boot")],
        ["Ankle 4-way (band)", 3, "15", 30],
        ["Standing Calf Raise", 3, "15", 45, b("25% → 50% → 75% του βάρους στο χειρουργημένο", "25% → 50% → 75% of weight on the operated leg")],
        ["Leg Press", 3, "12", 60],
        ["Seated Leg Curl", 3, "12", 45],
        ["Hip Abduction Machine", 2, "15", 30],
        ["Glute Bridge", 3, "12", 30, b("σε μπάλα", "on a ball")],
        ["Wobble Board Balance", 3, "30″", 15],
        ["Single-leg Stand", 3, "30″", 15],
      ] },
      { week: 13, title: b("Φάση 3 · εβδ. 13-16: δύναμη και ισορροπία σε ένα πόδι", "Phase 3 · wk 13-16: single-leg strength and balance"), items: [
        ["Treadmill Walk", 1, "15-20′", 0],
        ["Single-leg Calf Raise", 3, "12", 45],
        ["Hip Hike", 2, "12", 30],
        ["Forward Lunge", 3, perLeg(8), 45],
        ["Goblet Squat", 3, "10", 60, b("μετά σε ένα πόδι", "then single leg")],
        ["Slide Board Lunge", 3, perLeg(8), 45],
        ["Lateral Step-up", 3, "10", 45],
        ["Step-down", 3, "10", 45],
        ["BOSU Squat", 3, "10", 45],
        ["Wobble Board Balance", 3, "30″", 15, b("στο ένα πόδι", "single leg")],
      ] },
      { week: 17, title: b("Φάση 4 · εβδ. 17-20: πρώτα πλειομετρικά", "Phase 4 · wk 17-20: first plyometrics"), items: [
        ["Elliptical", 1, "15-20′", 0],
        ["Stair Climber", 1, "10′", 0],
        ["Rebounding Calf Raise", 3, "20", 45, b("όταν βγαίνουν 3×15 όρθιες ανυψώσεις", "once 3×15 standing calf raises are easy")],
        ["Pogo Hops", 3, "20″", 60, b("πρώτα με τα δύο, μετά με το ένα", "two legs, then one")],
        ["Single-leg Calf Raise", 3, "15", 45],
      ] },
      { week: 21, title: b("Φάση 5 · 5+ μήνες: τρέξιμο και επιστροφή στο άθλημα", "Phase 5 · 5+ months: running and return to sport"), items: [
        ["Walk/Jog Intervals", 1, "20-30′", 0],
        ["Agility Ladder Drills", 3, "30″", 45],
        ["Lateral Bound", 3, perSide(6), 60],
        ["Box Jump", 3, "6", 60, lowBox],
        ["Star Excursion Balance", 3, perLeg(5), 30],
      ] },
    ],
  },
  ...loadJsonProtocols(),
];

// ------------------------------------------------------------ JSON πρωτόκολλα (supabase/seed/rehab/*.json)
function loadJsonProtocols() {
  const dir = new URL("./rehab/", import.meta.url);
  const pair = (v, where) => {
    if (typeof v === "string" && !/[α-ωά-ώΑ-Ω]/.test(v)) return v; // αριθμοί/σύμβολα χωρίς μετάφραση
    if (!Array.isArray(v) || v.length !== 2 || typeof v[0] !== "string" || typeof v[1] !== "string")
      throw new Error(`${where}: αναμένεται ["ελληνικά", "english"], βρέθηκε ${JSON.stringify(v)}`);
    return b(v[0], v[1]);
  };
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => {
      const j = JSON.parse(readFileSync(new URL(f, dir), "utf8"));
      const w = `rehab/${f}`;
      if (!/^rehab-[a-z]+-[a-z0-9-]+$/.test(j.key ?? "")) throw new Error(`${w}: λάθος key ${j.key}`);
      if (!CONDITIONS[j.condition]) throw new Error(`${w}: άγνωστο condition ${j.condition}`);
      if (!j.url?.startsWith("https://")) throw new Error(`${w}: λείπει url`);
      if (!Array.isArray(j.phases) || !j.phases.length) throw new Error(`${w}: λείπουν phases`);
      const src = sourceLine(j.org, j.source_title, j.revised, j.url);
      const phases = j.phases.map((ph, i) => pair(ph.criteria, `${w} phase ${i + 1} criteria`));
      return {
        key: j.key,
        name: pair(j.name, `${w} name`),
        level: "beginner",
        goal: "Υγεία & αποκατάσταση",
        condition: j.condition,
        days_per_week: j.days_per_week ?? 3,
        duration_weeks: j.duration_weeks ?? null,
        description: desc(j.summary, phases.map((el) => [el, rehabEn[el]]), src),
        notes: j.surgical === false ? NOTES_CONSERVATIVE : NOTES,
        days: j.phases.map((ph, i) => {
          if (!Number.isInteger(ph.week) || ph.week < 1) throw new Error(`${w} phase ${i + 1}: λάθος week`);
          if (!ph.items?.length) throw new Error(`${w} phase ${i + 1}: χωρίς ασκήσεις`);
          return {
            week: ph.week,
            title: pair(ph.title, `${w} phase ${i + 1} title`),
            items: ph.items.map(([ex, sets, reps, rest, note], k) => [
              ex,
              sets ?? null,
              reps == null ? null : typeof reps === "number" ? String(reps) : pair(reps, `${w} phase ${i + 1} item ${k + 1} reps`),
              rest ?? null,
              note == null ? null : pair(note, `${w} phase ${i + 1} item ${k + 1} note`),
            ]),
          };
        }),
      };
    });
}
