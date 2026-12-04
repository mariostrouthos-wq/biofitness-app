// Κινητικότητα, τρίτη ηλικία, γυναίκες (εγκυμοσύνη, μετά τον τοκετό, εμμηνόπαυση), παθήσεις, παιδιά.
import { b, j, fmt, lvlIdx, LEVEL_TXT, GOAL, day, program, describe, it, timed, warmup, perLeg, perSide, perArm, MEDICAL, YOUTH } from "./lib.mjs";

const S = (pool, role, k = 0, o = {}) => [pool, role, k, o];
const R = (ex, sets, reps, rest = 30, o = {}) => it(ex, sets, reps, rest, o);
const H = (ex, sets, dur, rest = 15, o = {}) => timed(ex, sets, dur, rest, o);
const COND = {
  senior: b("Τρίτη ηλικία", "Seniors"), osteo: b("Οστεοπόρωση", "Osteoporosis"), preg: b("Εγκυμοσύνη", "Pregnancy"), post: b("Μετά τον τοκετό", "Postnatal"),
  meno: b("Εμμηνόπαυση", "Menopause"), pcos: b("Σύνδρομο πολυκυστικών ωοθηκών (PCOS)", "Polycystic ovary syndrome (PCOS)"), pelvic: b("Πυελικό έδαφος", "Pelvic floor"),
  htn: b("Υπέρταση", "Hypertension"), dm: b("Διαβήτης", "Diabetes"), obes: b("Παχυσαρκία", "Obesity"), arth: b("Αρθρίτιδα", "Arthritis"), back: b("Πόνος μέσης", "Lower back pain"),
  cardiac: b("Καρδιακή αποκατάσταση (φάση IV)", "Cardiac rehab (phase IV)"), asthma: b("Άσθμα", "Asthma"), fibro: b("Ινομυαλγία", "Fibromyalgia"), scol: b("Σκολίωση", "Scoliosis"),
  neck: b("Αυχένας / στάση σώματος", "Neck / posture"), kids: b("Παιδιά / έφηβοι", "Kids / teens"), women: b("Γυναίκες", "Women"),
};
// Επόμενο επίπεδο της ίδιας οικογένειας: +1 σετ (έως 4) και μεγαλύτεροι χρόνοι κρατήματος/διάρκειας.
const LONGER = { "10″": "15″", "15″": "20″", "20″": "30″", "30″": "45″", "45″": "60″", "60″": "75″", "3′": "4′", "5′": "6′", "8′": "10′", "12′": "15′", "15′": "20′", "20′": "25′", "25′": "30′", "30′": "35′" };
const longer = (x) => {
  if (typeof x === "string") return LONGER[x] ?? x;
  if (x && typeof x === "object" && "el" in x) { const m = x.en.match(/^(\d+[″′])/); return m && LONGER[m[1]] ? b(x.el.replace(m[1], LONGER[m[1]]), x.en.replace(m[1], LONGER[m[1]])) : x; }
  return x;
};
const stepUp = (days) => days.map((d) => ({ ...d, items: d.items.map((x) => /^ζέσταμα/.test(x.note?.el ?? x.note ?? "") || /ζέσταμα|αποθεραπεία/.test(x.note?.el ?? "") ? x
  : { ...x, sets: x.sets > 1 && x.sets < 4 ? x.sets + 1 : x.sets, duration: longer(x.duration) }) }));
function mk({ key, name, l, intro, weeks, prog, days, goal, condition = null, notes = null, dpw, up = false }) {
  for (let n = 0; n < Number(up); n++) days = stepUp(days);
  return program({ key, name, level: l, goal, condition, notes, days_per_week: dpw ?? days.length, weeks, description: describe(intro, prog), days });
}

// ---------------------------------------------------------------- κινητικότητα
function mobility() {
  const out = [];
  const hold = (l) => ["30″", "45″", "60″"][lvlIdx(l)];
  const F = {
    full: { name: b("Ολόσωμη κινητικότητα", "Full-body mobility"), lv: ["b", "i", "a"], days: (l) => [
      [b("Ροή κάτω σώματος", "Lower-body flow"), [R("Cat-Cow", 2, "10"), R("World's Greatest Stretch", 2, perSide(5)), H("Hip 90/90", 2, hold(l)), H("Pigeon Stretch", 2, perSide(hold(l))), H("Deep Squat Hold", 2, hold(l)), R("Ankle Dorsiflexion Mobilization", 2, perLeg(10)), H("Hamstring Stretch", 2, perSide(hold(l)))]],
      [b("Ροή άνω σώματος", "Upper-body flow"), [R("Open Book", 2, perSide(8)), R("Thread the Needle", 2, perSide(8)), R("Thoracic Extension on Foam Roller", 2, "10"), R("Scapular Wall Slide", 2, "10"), H("Chest Doorway Stretch", 2, hold(l)), R("Shoulder Dislocates", 2, "10"), H(lvlIdx(l) ? "Dead Hang" : "Child's Pose", 2, "30″")]],
      [b("Ολόσωμη ροή", "Full-body flow"), [R("Inchworm", 2, "6"), H("Downward Dog", 2, "45″"), H("Cobra Stretch", 2, "30″"), R("Lateral Lunge", 2, perSide(8)), H("Spinal Twist Seated", 2, perSide("30″")), H("Butterfly Stretch", 2, hold(l)), R("Wrist Mobility", 1, "10")]],
      [b("Ενεργητική ευλυγισία (δύναμη στο τέλος της κίνησης)", "Active flexibility (end-range strength)"), [H("Deep Squat Hold", 3, "60″", 30, { note: b("με ελαφρύ βάρος μπροστά", "holding a light weight in front") }), R("Lateral Lunge", 3, perSide(8), 45, { tempo: "3-1-1-0" }), R("Single-leg Romanian Deadlift", 3, perLeg(8), 45), R("Shoulder Dislocates", 3, "12"), H("Hollow Hold", 3, "30″")]],
    ] },
    hips: { name: b("Ισχία & μέση", "Hips & lower back"), lv: ["b", "i", "a"], days: (l) => [
      [b("Ισχία Α", "Hips A"), [R("Cat-Cow", 2, "10"), H("Hip Flexor Stretch", 2, perSide(hold(l))), H("Hip 90/90", 2, hold(l)), H("Pigeon Stretch", 2, perSide(hold(l))), R("Glute Bridge", 2, "12"), R("Bird Dog", 2, perSide(8))]],
      [b("Ισχία Β", "Hips B"), [R("Knee-to-Chest Stretch", 2, perSide("30″")), R("Lumbar Rotation Stretch", 2, perSide(10)), H("Butterfly Stretch", 2, hold(l)), R("Lateral Lunge", 2, perSide(8)), H("Deep Squat Hold", 2, hold(l)), R("Clamshell", 2, perSide(15))]],
      [b("Ισχία Γ (ενεργητικά)", "Hips C (active)"), [R("World's Greatest Stretch", 2, perSide(5)), R("Hip 90/90", 3, perSide(6), 20, { note: b("ενεργητικές εναλλαγές χωρίς χέρια", "active switches, hands off") }), R("Single-leg Glute Bridge", 3, perLeg(10)), H("Side Plank", 2, "30″"), H("Child's Pose", 2, "45″")]],
    ] },
    shoulders: { name: b("Ώμοι & θωρακική", "Shoulders & thoracic spine"), lv: ["b", "i", "a"], days: (l) => [
      [b("Ώμοι Α", "Shoulders A"), [R("Arm Circles", 1, "10+10"), R("Scapular Wall Slide", 2, "10"), R("Band Pull-apart", 2, "15"), H("Cross-body Shoulder Stretch", 2, perSide("30″")), H("Sleeper Stretch", 2, perSide("30″")), R("External Rotation (band)", 2, perSide(15))]],
      [b("Θωρακική", "Thoracic spine"), [R("Thoracic Extension on Foam Roller", 2, "10"), R("Open Book", 2, perSide(8)), R("Thread the Needle", 2, perSide(8)), R("Cat-Cow", 2, "10"), H("Chest Doorway Stretch", 2, hold(l)), R("Y-T-W Raise", 2, "8")]],
      [b("Ώμοι Β (πάνω από το κεφάλι)", "Shoulders B (overhead)"), [R("Shoulder Dislocates", 2, "10"), H("Dead Hang", 2, "30″"), H("Downward Dog", 2, "45″"), R("Face Pull", 2, "15"), H(lvlIdx(l) === 2 ? "Wall Handstand Hold" : "Child's Pose", 2, "30″")]],
    ] },
    ankles: { name: b("Αστράγαλοι, γόνατα & πέλματα", "Ankles, knees & feet"), lv: ["b", "i", "a"], days: (l) => [
      [b("Αστράγαλοι Α", "Ankles A"), [R("Ankle Dorsiflexion Mobilization", 2, perLeg(10)), H("Calf Stretch", 2, perLeg("30″")), R("Arch Doming (Short Foot)", 2, "10"), R("Tibialis Raise", 2, "15"), H("Single-leg Stand", 2, perLeg("30″"))]],
      [b("Γόνατα & ισορροπία", "Knees & balance"), [R("Spanish Squat", 2, "10"), R("Step-down", 2, perLeg(8)), R("Star Excursion Balance", 2, perLeg(5)), H("Quad Stretch", 2, perSide("30″")), R("Single-leg Calf Raise", 2, perLeg(12))]],
      [b("Πέλματα & ελαστικότητα", "Feet & elasticity"), [R("Heel-to-Toe Raise", 2, "12"), R("Pogo Hops", 2, lvlIdx(l) ? "20" : "10"), H("Deep Squat Hold", 2, hold(l)), R("Ankle Alphabet", 1, perLeg(1)), H("Calf Stretch", 2, perLeg("30″"))]],
    ] },
    desk: { name: b("Για εργαζόμενους γραφείου (στάση σώματος)", "For desk workers (posture)"), lv: ["b", "i"], days: () => [
      [b("Αυχένας & ώμοι", "Neck & shoulders"), [R("Chin Tuck", 2, "10"), H("Neck Side Stretch", 2, perSide("20″")), R("Scapular Retraction", 2, "12"), R("Band Pull-apart", 2, "15"), H("Chest Doorway Stretch", 2, "30″"), R("Thoracic Extension on Foam Roller", 2, "8")]],
      [b("Ισχία & μέση", "Hips & lower back"), [H("Hip Flexor Stretch", 2, perSide("30″")), R("Glute Bridge", 2, "12"), R("Cat-Cow", 2, "10"), R("Bird Dog", 2, perSide(8)), H("Child's Pose", 1, "45″")]],
      [b("Δύναμη για καλή στάση", "Strength for good posture"), [R("Face Pull", 3, "15"), R("Seated Cable Row", 3, "12"), R("Dead Bug", 3, perSide(8)), R("Glute Bridge", 3, "15"), H("Side Plank", 2, "30″")]],
    ] },
    splits: { name: b("Ευλυγισία: σπαγκάτο & πλήρες εύρος", "Flexibility: splits & full range"), lv: ["i", "a"], days: () => [
      [b("Μπροστινό σπαγκάτο", "Front splits"), [R("World's Greatest Stretch", 2, perSide(5)), H("Hip Flexor Stretch", 3, perSide("60″")), H("Hamstring Stretch", 3, perSide("60″")), H("Pigeon Stretch", 2, perSide("60″")), R("Leg Swings", 2, perLeg(15))]],
      [b("Πλάγιο σπαγκάτο", "Side splits"), [H("Butterfly Stretch", 3, "60″"), R("Lateral Lunge", 3, perSide(8)), H("Deep Squat Hold", 2, "60″"), H("Copenhagen Plank", 2, "20″", 30, { note: b("ενδυνάμωση στο τέντωμα", "strength in the stretch") })]],
      [b("Γέφυρα & ώμοι", "Back bend & shoulders"), [H("Cobra Stretch", 3, "30″"), R("Shoulder Dislocates", 3, "10"), H("Downward Dog", 3, "45″"), H("Child's Pose", 2, "45″"), H("Hollow Hold", 2, "30″")]],
    ] },
    recovery: { name: b("Αποκατάσταση αθλητών (ημέρες ξεκούρασης)", "Athlete recovery (rest days)"), lv: ["i", "a"], days: () => [
      [b("Αποκατάσταση Α", "Recovery A"), [H("Stationary Bike", 1, "15′", 0, { load: b("ζώνη 1", "zone 1") }), H("Foam Roll Quads", 1, "60″"), H("Foam Roll IT Band", 1, "60″"), H("Foam Roll Calves", 1, "60″"), H("Pigeon Stretch", 2, perSide("45″")), H("Diaphragmatic Breathing", 1, "5′")]],
      [b("Αποκατάσταση Β", "Recovery B"), [H("Swimming", 1, "20′", 0, { load: b("χαλαρά", "easy") }), H("Foam Roll Upper Back", 1, "60″"), R("Open Book", 2, perSide(8)), H("Hamstring Stretch", 2, perSide("45″")), H("Child's Pose", 1, "60″")]],
    ] },
    morning: { name: b("Πρωινή ρουτίνα 10 λεπτών", "10-minute morning routine"), lv: ["b"], days: () => [
      [b("Κάθε πρωί", "Every morning"), [R("Cat-Cow", 1, "10"), R("World's Greatest Stretch", 1, perSide(3)), R("Inchworm", 1, "5"), R("Bodyweight Squat", 1, "10"), R("Arm Circles", 1, "10+10"), H("Child's Pose", 1, "45″"), H("Diaphragmatic Breathing", 1, "2′")]],
    ] },
  };
  for (const [fk, f] of Object.entries(F)) for (const l of f.lv) {
    const list = f.days(l);
    const days = list.slice(0, fk === "full" ? [3, 3, 4][lvlIdx(l)] : list.length).map(([title, items]) => ({ title, items }));
    out.push(mk({ key: `cat-mob-${fk}-${l}`, l, up: ["desk", "splits", "recovery", "shoulders", "ankles"].includes(fk) ? f.lv.indexOf(l) : 0, weeks: fk === "morning" ? 4 : 6, goal: GOAL.mob, dpw: fk === "morning" ? 7 : fk === "recovery" ? 2 : days.length,
      prog: [b("Εβδ. 1-2: ήπια τεντώματα, χωρίς πόνο (ένταση 4-5/10).", "Wk 1-2: gentle stretching, pain-free (intensity 4-5/10)."), b("Εβδ. 3-4: +15″ στους χρόνους ή +1 σετ.", "Wk 3-4: +15″ on holds or +1 set."), b("Εβδ. 5-6: ενεργητικό κράτημα στο τέλος του εύρους (σφίξε τον μυ 10″ στο τέντωμα).", "Wk 5-6: active holds at end range (contract the muscle 10″ in the stretch)."), b("Μέτρησε κάθε 2 εβδομάδες: βαθύ κάθισμα, άγγιγμα δαχτύλων ποδιών, χέρια πάνω από το κεφάλι στον τοίχο.", "Measure every 2 weeks: deep squat, toe touch, arms overhead against a wall.")],
      name: j(" · ", GOAL.mob, f.name, LEVEL_TXT[l]), intro: j(" ", b("Πρόγραμμα κινητικότητας και ευλυγισίας 20-30 λεπτών: μπορεί να γίνει μόνο του ή μετά την προπόνηση.", "A 20-30 minute mobility and flexibility plan: do it on its own or after training."), l === "a" ? b("Περιλαμβάνει ενεργητική ευλυγισία με φορτίο.", "Includes loaded active flexibility.") : null), days }));
  }
  return out;
}

// ---------------------------------------------------------------- τρίτη ηλικία
function seniors() {
  const out = [];
  const add = (key, name, l, cond, intro, prog, days, weeks = 12, goal = GOAL.health) => out.push(mk({ key: `cat-senior-${key}-${l}`, l, up: (key === "power" && l === "a") || (key === "osteo" && l === "i"), weeks, goal, condition: cond, notes: MEDICAL, intro, prog, days, name: j(" · ", cond, name, LEVEL_TXT[l]) }));
  const progS = [b("Εβδ. 1-2: 1-2 σετ, πολύ ελαφριά, μάθηση κινήσεων.", "Wk 1-2: 1-2 sets, very light, learning the movements."), b("Εβδ. 3-8: 2-3 σετ, αύξηση βάρους όταν βγαίνουν άνετα 12 επαναλήψεις (RPE 6-7).", "Wk 3-8: 2-3 sets, add load when 12 reps feel comfortable (RPE 6-7)."), b("Εβδ. 9-12: σετ των 8-10 με μεγαλύτερο βάρος (RPE 7-8) και επανέλεγχος (σήκωμα από καρέκλα 30″, βάδιση 6′).", "Wk 9-12: sets of 8-10 with more load (RPE 7-8) and retest (30″ chair stand, 6-minute walk).")];
  for (const [l, dpw] of [["b", 2], ["b", 3], ["i", 3], ["a", 3]]) {
    const o = { ctx: "machines", l: l === "a" ? "i" : "b", rx: () => ({ sets: [2, 2, 3][lvlIdx(l)], reps: ["10-12", "10-12", "8-10"][lvlIdx(l)], rest: 90, load: ["RPE 5-6", "RPE 6-7", "RPE 7-8"][lvlIdx(l)], tempo: "2-1-2-0" }), used: new Set() };
    const days = [day(b("Ολόσωμη Α", "Full body A"), [S("squatB", "main", 1), S("hpushB", "main", 1), S("vpull", "main", 1), S("hamCurl", "main"), S("coreAntiRot", "main", 3)], { ...o, warm: "senior" }),
      day(b("Ολόσωμη Β", "Full body B"), [S("quadIso", "main"), S("vpush", "main", 2), S("hpull", "main", 4), S("glute", "main", 1), S("coreAntiExt", "main", 1)], { ...o, warm: "senior" }),
      day(b("Ολόσωμη Γ + λειτουργικά", "Full body C + functional"), [S("squatB", "main"), S("hpull", "main", 1), S("calf", "main")], { ...o, warm: "senior" })].slice(0, dpw);
    days.forEach((d) => d.items.push(R("Sit-to-Stand", 2, "10", 60), R("Heel-to-Toe Raise", 2, "10", 30), timed("Stationary Bike", 1, "10′", 0, { load: b("χαλαρά", "easy") })));
    add(`strength${dpw}`, fmt(b("Δύναμη 60+ με μηχανήματα, {0} ημέρες", "Strength 60+ on machines, {0} days"), dpw), l, COND.senior,
      b("Η δύναμη είναι το «φάρμακο» κατά της σαρκοπενίας: ασφαλής προπόνηση σε μηχανήματα για όλο το σώμα, με λειτουργικές ασκήσεις καθημερινότητας.", "Strength is the 'medicine' against sarcopenia: safe full-body machine training plus everyday functional exercises."), progS, days);
  }
  const balance = (l) => [
    { title: b("Ισορροπία & βάδιση", "Balance & walking"), items: [...warmup("senior"), H("Single-leg Stand", 3, l === "b" ? "15″" : "30″", 30, { note: b("δίπλα σε τοίχο/καρέκλα", "next to a wall/chair") }), R("Tandem Walk", 3, b("10 βήματα", "10 steps"), 30), R("Heel-to-Toe Raise", 2, "12"), R("Sit-to-Stand", 3, "10", 60), R("Lateral Step-over", 2, perSide(8)), H("Brisk Walking", 1, "10′", 0)] },
    { title: b("Δύναμη ποδιών & αντίδραση", "Leg strength & reactions"), items: [...warmup("senior"), R("Step-up", 3, perLeg(8), 60, { note: b("χαμηλό σκαλί, με στήριξη", "low step, with support") }), R("Standing Hip Abduction", 2, perSide(12)), R("Standing Hip Extension", 2, perSide(12)), R("Single-leg Calf Raise", 2, perLeg(10)), R(l === "b" ? "Marching in Place" : "Lateral Shuffle", 3, null, 30, { duration: "30″" })] },
    { title: b("Tai-chi στυλ & κορμός", "Tai-chi style & core"), items: [...warmup("senior"), R("Star Excursion Balance", 2, perLeg(4)), R("Bird Dog", 2, perSide(6)), R("Wall Push-up", 2, "10"), R("Low Row (band)", 2, "12"), H("Diaphragmatic Breathing", 1, "3′")] },
  ];
  for (const l of ["b", "i"]) add("falls", b("Πρόληψη πτώσεων & ισορροπία", "Fall prevention & balance"), l, COND.senior, b("Βασισμένο στις αρχές προγραμμάτων πρόληψης πτώσεων (π.χ. Otago): ισορροπία, δύναμη ποδιών και βάδιση, 3 φορές την εβδομάδα.", "Built on fall-prevention principles (e.g. Otago): balance, leg strength and walking, 3 times a week."), progS, balance(l));
  add("chair", b("75+: ασκήσεις στην καρέκλα", "75+: chair-based exercise"), "b", COND.senior, b("Για άτομα 75+ ή με περιορισμένη κινητικότητα: όλες οι ασκήσεις καθιστά ή με στήριξη στην καρέκλα.", "For people 75+ or with limited mobility: every exercise seated or holding a chair."), progS,
    [{ title: b("Καρέκλα Α", "Chair A"), items: [R("Marching in Place", 1, null, 0, { duration: "2′", note: b("καθιστά", "seated") }), R("Sit-to-Stand", 2, "6-8", 60), R("Seated Hip Rotation on Stool", 2, perSide(8)), R("Ankle Pumps", 2, "15"), R("Low Row (band)", 2, "10"), R("Wall Push-up", 2, "8"), H("Diaphragmatic Breathing", 1, "2′")] },
      { title: b("Καρέκλα Β", "Chair B"), items: [R("Arm Circles", 1, "10+10"), R("Straight Leg Raise", 2, perLeg(8)), R("Heel-to-Toe Raise", 2, "10", 30, { note: b("κρατώντας την καρέκλα", "holding the chair") }), R("Band Curl", 2, "10"), R("Chin Tuck", 2, "8"), H("Single-leg Stand", 2, "10″", 30, { note: b("κρατώντας την καρέκλα", "holding the chair") })] }], 8);
  for (const l of ["b", "i"]) add("osteo", b("Δύναμη για γερά οστά", "Strength for strong bones"), l, COND.osteo,
    b("Προοδευτική δύναμη και ήπια κρούση (impact) που ενισχύουν την οστική πυκνότητα, με αποφυγή έντονης κάμψης/στροφής της σπονδυλικής στήλης.", "Progressive strength and gentle impact that build bone density, avoiding loaded spinal flexion/twisting."), progS,
    [{ title: b("Δύναμη Α", "Strength A"), items: [...warmup("senior", "gym"), R(l === "b" ? "Sit-to-Stand" : "Goblet Squat", 3, "8-10", 90), R("Dumbbell Romanian Deadlift", 3, "8-10", 90, { note: b("ουδέτερη πλάτη", "neutral spine") }), R("Seated Cable Row", 3, "10", 60), R("Wall Push-up", 2, "10"), R("Heel-to-Toe Raise", 2, "15", 30, { note: b("κρούση: προσγείωση στις φτέρνες", "impact: drop onto the heels") })] },
      { title: b("Δύναμη Β + ισορροπία", "Strength B + balance"), items: [...warmup("senior", "gym"), R("Step-up", 3, perLeg(8), 60), R("Leg Press", 3, "10", 90), R("Back Extension", 2, "10", 60, { note: b("μόνο μέχρι ευθεία γραμμή", "only up to a straight line") }), R("Farmer's Walk", 3, null, 60, { distance: "20 m" }), H("Single-leg Stand", 2, "30″")] }]);
  for (const l of ["b", "i"]) add("heart", b("Καρδιά & αερόβια 60+", "Heart & aerobic fitness 60+"), l, COND.senior, b("Αερόβια άσκηση μέτριας έντασης για καρδιά, πίεση και αντοχή, με 2 ημέρες ήπιας δύναμης.", "Moderate aerobic exercise for the heart, blood pressure and stamina, with 2 days of gentle strength."),
    [b("Στόχος 150′ την εβδομάδα σε μέτρια ένταση (μπορείς να μιλάς, όχι να τραγουδάς).", "Aim for 150′ a week at moderate intensity (you can talk, not sing)."), b("+5′ κάθε 2 εβδομάδες έως 30-40′ ανά συνεδρία.", "+5′ every 2 weeks up to 30-40′ per session.")],
    [{ title: b("Περπάτημα + δύναμη", "Walk + strength"), items: [H("Treadmill Walk", 1, l === "b" ? "15′" : "25′", 0, { load: "RPE 4-5" }), R("Sit-to-Stand", 2, "10", 60), R("Wall Push-up", 2, "10"), R("Low Row (band)", 2, "12")] },
      { title: b("Ποδήλατο ή ελλειπτικό", "Bike or elliptical"), items: [H("Stationary Bike", 1, l === "b" ? "15′" : "25′", 0, { load: "RPE 4-5" }), H("Elliptical", 1, "10′", 0, { load: "RPE 4" })] },
      { title: b("Περπάτημα + ισορροπία", "Walk + balance"), items: [H("Brisk Walking", 1, l === "b" ? "20′" : "30′", 0, { load: "RPE 5" }), H("Single-leg Stand", 2, "20″"), R("Tandem Walk", 2, b("10 βήματα", "10 steps"))] }]);
  for (const l of ["i", "a"]) add("power", b("Ισχύς & γρήγορες κινήσεις 65+", "Power & fast movements 65+"), l, COND.senior,
    b("Η ταχύτητα κίνησης χάνεται γρηγορότερα από τη δύναμη: γρήγορη ανάβαση (1″) και αργή κάθοδος (3″) με ελαφριά-μέτρια βάρη βελτιώνουν το περπάτημα και τις σκάλες.", "Movement speed fades faster than strength: fast up (1″), slow down (3″) with light-moderate loads improves walking and stairs."), progS,
    [{ title: b("Ισχύς Α", "Power A"), items: [...warmup("senior", "gym"), R("Leg Press", 3, "8", 90, { tempo: "3-0-X-0", load: b("40-60% μεγίστου", "40-60% of max") }), R("Chest Press Machine", 3, "8", 90, { tempo: "3-0-X-0" }), R("Step-up", 3, perLeg(6), 60, { note: b("γρήγορα πάνω", "fast up") }), R("Medicine Ball Chest Pass", 2, "8", 45)] },
      { title: b("Ισχύς Β", "Power B"), items: [...warmup("senior", "gym"), R("Sit-to-Stand", 3, "8", 60, { tempo: "3-0-X-0", note: b("όσο πιο γρήγορα πάνω", "as fast as possible up") }), R("Seated Cable Row", 3, "8", 60, { tempo: "3-0-X-0" }), R("Lateral Step-over", 2, perSide(8)), H("Brisk Walking", 1, "10′", 0)] }], 10, GOAL.pow);
  for (const l of ["b", "i"]) add("home", b("Άσκηση στο σπίτι 60+", "Home exercise 60+"), l, COND.senior, b("Χωρίς γυμναστήριο: καρέκλα, λάστιχο και τοίχος αρκούν για δύναμη, ισορροπία και κινητικότητα.", "No gym needed: a chair, a band and a wall are enough for strength, balance and mobility."), progS,
    [{ title: b("Σπίτι Α", "Home A"), items: [...warmup("senior", "bands"), R("Sit-to-Stand", 3, "10", 60), R("Wall Push-up", 3, "10"), R("Low Row (band)", 3, "12"), R("Standing Hip Abduction", 2, perSide(12)), H("Single-leg Stand", 2, "20″")] },
      { title: b("Σπίτι Β", "Home B"), items: [...warmup("senior", "bands"), R("Mini Squat", 3, "12"), R("Band Curl", 2, "12"), R("Glute Bridge", 2, "10"), R("Heel-to-Toe Raise", 2, "12"), R("Tandem Walk", 2, b("10 βήματα", "10 steps"))] },
      { title: b("Σπίτι Γ", "Home C"), items: [...warmup("senior", "bands"), R("Step-up", 2, perLeg(8)), R("Dynamic Hug (band)", 2, "12"), R("Bird Dog", 2, perSide(6)), R("Cat-Cow", 2, "8"), H("Brisk Walking", 1, "15′", 0)] }].slice(0, l === "b" ? 2 : 3));
  out.push(mk({ key: "cat-senior-aqua-b", l: "b", weeks: 8, goal: GOAL.health, condition: COND.senior, notes: MEDICAL, name: j(" · ", COND.senior, b("Άσκηση στο νερό", "Water exercise"), LEVEL_TXT.b),
    intro: b("Η πισίνα «σηκώνει» το βάρος του σώματος: ιδανική για αρθρώσεις που πονούν. Κολύμβηση και περπάτημα μέσα στο νερό.", "The pool takes the body's weight: ideal for painful joints. Swimming and water walking."),
    prog: [b("Εβδ. 1-4: 20-25′. Εβδ. 5-8: 30-40′.", "Wk 1-4: 20-25′. Wk 5-8: 30-40′.")],
    days: [1, 2].map((n) => ({ title: fmt(b("Πισίνα {0}", "Pool {0}"), n), items: [H("Swimming", 4, "3′", 60, { note: b("ελεύθερο ή ύπτιο, χαλαρά", "freestyle or backstroke, easy") }), H("Marching in Place", 3, "2′", 30, { note: b("περπάτημα μέσα στο νερό", "water walking") }), R("Arm Circles", 2, "10+10")] })) }));
  return out;
}

// ---------------------------------------------------------------- γυναίκες
function women() {
  const out = [];
  const rxW = (l) => (role) => {
    const li = lvlIdx(l);
    if (role === "main") return { sets: [3, 4, 4][li], reps: ["10-12", "8-10", "6-10"][li], rest: 120, load: ["RIR 3", "RIR 2", "RIR 1-2"][li] };
    if (role === "acc") return { sets: 3, reps: "10-12", rest: 90, load: "RIR 2" };
    if (role === "iso") return { sets: 3, reps: "12-20", rest: 60, load: "RIR 1-2" };
    if (role === "core") return { sets: 3, reps: "10-12", rest: 45 };
    throw new Error(role);
  };
  for (const l of ["b", "i", "a"]) for (const dpw of [3, 4]) {
    const o = { ctx: l === "b" ? "machines" : "gym", l, rx: rxW(l), used: new Set() };
    const G1 = [S("glute", "main"), S(l === "b" ? "squatB" : "squat", "main", l === "b" ? 1 : 0), S("lunge", "acc"), S("abd", "iso"), S("hamCurl", "iso")];
    const U = [S("hpushB", "acc"), S("vpull", "acc"), S("vpush", "acc"), S("lat", "iso"), S("coreAntiExt", "core")];
    const G2 = [S(l === "b" ? "hingeB" : "hinge", "main"), S("glute", "acc", 1), S("lunge", "acc", 3), S("abd", "iso", 1), S("calf", "iso")];
    const U2 = [S("hpull", "acc"), S("inclinePush", "acc"), S("rear", "iso"), S("triceps", "iso"), S("coreAntiRot", "core")];
    const days = [day(b("Γλουτοί & πόδια Α", "Glutes & legs A"), G1, { ...o, warm: "lower", sort: true }), day(b("Πάνω σώμα & κορμός", "Upper body & core"), U, { ...o, warm: "upper" }), day(b("Γλουτοί & οπίσθιοι Β", "Glutes & hamstrings B"), G2, { ...o, warm: "lower", sort: true }), day(b("Πάνω σώμα Β", "Upper body B"), U2, { ...o, warm: "upper" })];
    out.push(mk({ key: `cat-women-glutes-${dpw}d-${l}`, l, weeks: 10, goal: GOAL.hyp, dpw,
      prog: [b("Εβδ. 1-3: τεχνική και σύνδεση με τους γλουτούς.", "Wk 1-3: technique and mind-muscle connection with the glutes."), b("Εβδ. 4-8: διπλή πρόοδος, +1 σετ στο hip thrust/RDL κάθε 2 εβδ.", "Wk 4-8: double progression, +1 set on hip thrust/RDL every 2 wk."), b("Εβδ. 9: ελαφριά. Εβδ. 10: μέτρηση (περιφέρεια, 10RM hip thrust).", "Wk 9: light. Wk 10: measure (girths, 10RM hip thrust).")],
      name: j(" · ", COND.women, b("Γλουτοί & πόδια", "Glutes & legs"), LEVEL_TXT[l], fmt(b("{0} ημέρες", "{0} days"), dpw)),
      intro: b("Έμφαση στους γλουτούς (2 ημέρες κάτω σώματος) με ισορροπημένο πάνω σώμα για αναλογίες και στάση.", "Glute focus (2 lower-body days) with a balanced upper body for proportions and posture."),
      days: dpw === 3 ? [days[0], days[1], days[2]] : days }));
  }
  for (const l of ["b", "i"]) for (const dpw of [3, 4]) {
    const o = { ctx: "gym", l, rx: (role) => ({ sets: 3, reps: role === "core" ? "12" : "12-15", rest: 45, load: role === "core" ? null : "RIR 2", ss: null }), used: new Set() };
    const mkD = (t, slots, cond) => { const d = day(t, slots.map((s, i) => [s[0], s[1], s[2] ?? 0, { ss: s[1] === "core" ? null : String.fromCharCode(65 + Math.floor(i / 2)) }]), { ...o, warm: "full" }); d.items.push(cond); return d; };
    const days = [mkD(b("Σύσφιξη Α", "Toning A"), [S("squatB", "main"), S("hpull", "main"), S("glute", "sec"), S("hpushB", "sec"), S("coreAntiExt", "core")], timed("Stair Climber", 1, "12′", 0, { load: b("ζώνη 2", "zone 2") })),
      mkD(b("Σύσφιξη Β", "Toning B"), [S("lunge", "main"), S("vpull", "main"), S("hingeB", "sec"), S("vpush", "sec"), S("coreAntiRot", "core")], timed("Rowing Machine", 8, "30″", 30, { note: b("30″ δυνατά / 30″ χαλαρά", "30″ hard / 30″ easy") })),
      mkD(b("Σύσφιξη Γ", "Toning C"), [S("abd", "main"), S("triceps", "main"), S("squat2", "sec"), S("rear", "sec"), S("coreFlex", "core")], timed("Incline Treadmill Walk", 1, "15′", 0, { load: b("ζώνη 2", "zone 2") })),
      mkD(b("Σύσφιξη Δ (μεταβολικό)", "Toning D (metabolic)"), [S("glute", "main", 3), S("hpull", "main", 1), S("lunge", "sec", 3), S("lat", "sec"), S("coreAntiExt", "core", 1)], timed("Air Bike", 6, "20″", 40, { note: b("20″ δυνατά / 40″ χαλαρά", "20″ hard / 40″ easy") }))].slice(0, dpw);
    out.push(mk({ key: `cat-women-tone-${dpw}d-${l}`, l, weeks: 8, goal: GOAL.fit,
      prog: [b("Εβδ. 1-2: 2 γύροι υπερσειρών.", "Wk 1-2: 2 rounds of supersets."), b("Εβδ. 3-6: 3 γύροι, λίγο περισσότερο βάρος κάθε εβδομάδα.", "Wk 3-6: 3 rounds, slightly more load each week."), b("Εβδ. 7-8: 4 γύροι στις πρώτες υπερσειρές.", "Wk 7-8: 4 rounds on the first supersets.")],
      name: j(" · ", COND.women, b("Σύσφιξη ολόσωμη", "Full-body toning"), LEVEL_TXT[l], fmt(b("{0} ημέρες", "{0} days"), dpw)),
      intro: b("Υπερσειρές σε όλο το σώμα με μέτρια βάρη και σύντομο καρδιο: «σφιχτό», δυνατό σώμα χωρίς πολύ χρόνο στο γυμναστήριο.", "Full-body supersets with moderate weights and short cardio: a firm, strong body without long gym sessions."), days }));
  }
  const PREG = b("Μόνο με έγκριση γυναικολόγου. Αποφύγετε ύπτια θέση μετά την 16η εβδομάδα, άσκηση σε ζέστη, επαφή και κράτημα αναπνοής. Σταματήστε σε αιμορραγία, πόνο, ζάλη ή συσπάσεις.", "Only with your obstetrician's approval. Avoid lying on your back after week 16, exercising in heat, contact and breath-holding. Stop with bleeding, pain, dizziness or contractions.");
  const tri = [
    [b("1ο τρίμηνο", "1st trimester"), [R("Goblet Squat", 3, "10", 60), R("Dumbbell Romanian Deadlift", 3, "10", 60), R("Seated Cable Row", 3, "12", 60), R("Incline Push-up", 2, "10", 60), R("Bird Dog", 2, perSide(8)), R("Pelvic Tilt", 2, "10"), H("Elliptical", 1, "20′", 0, { load: "RPE 5-6" })]],
    [b("2ο τρίμηνο", "2nd trimester"), [R("Box Squat", 3, "10", 60, { note: b("καθισμα σε πάγκο", "sit back to a bench") }), R("Glute Bridge", 3, "12", 60, { note: b("με ανυψωμένη πλάτη σε πάγκο", "upper back raised on a bench") }), R("Seated Cable Row", 3, "12", 60), R("Seated Dumbbell Shoulder Press", 2, "10", 60), R("Side-lying Hip Abduction", 2, perSide(12)), H("Diaphragmatic Breathing", 1, "3′"), H("Stationary Bike", 1, "20′", 0, { load: "RPE 5" })]],
    [b("3ο τρίμηνο", "3rd trimester"), [R("Sit-to-Stand", 2, "10", 60), R("Wall Push-up", 2, "10"), R("Low Row (band)", 2, "12"), R("Clamshell", 2, perSide(12)), R("Cat-Cow", 2, "8"), H("Butterfly Stretch", 2, "30″"), H("Brisk Walking", 1, "20′", 0, { load: "RPE 4-5" })]],
  ];
  tri.forEach(([t, items], i) => out.push(mk({ key: `cat-women-preg-t${i + 1}-b`, l: "b", weeks: [13, 13, 14][i], goal: GOAL.health, condition: COND.preg, notes: PREG,
    prog: [b("Στόχος: 150′/εβδ. μέτριας άσκησης (μπορείς να μιλάς).", "Goal: 150′/wk of moderate exercise (you can talk)."), b("Δεν ανεβαίνουμε σε βάρη: κρατάμε το επίπεδο και προσαρμόζουμε τις θέσεις καθώς μεγαλώνει η κοιλιά.", "No chasing heavier loads: keep the level and adapt positions as the bump grows.")],
    name: j(" · ", COND.preg, t), intro: b("Ασφαλής άσκηση στην εγκυμοσύνη για δύναμη, στάση σώματος, πυελικό έδαφος και ευεξία, σύμφωνα με τις διεθνείς οδηγίες (ACOG/WHO).", "Safe pregnancy exercise for strength, posture, pelvic floor and wellbeing, following international guidelines (ACOG/WHO)."),
    days: [1, 2, 3].map((n) => ({ title: fmt(b("{0} · Προπόνηση {1}", "{0} · Session {1}"), t, n), items: n === 3 ? items.slice(-3) : items })) })));
  const POST = b("Ξεκινήστε μετά τον έλεγχο 6 εβδομάδων (8+ μετά από καισαρική). Αν υπάρχει διάσταση κοιλιακών, ακράτεια ή βάρος στην πύελο, δείτε φυσικοθεραπευτή πυελικού εδάφους.", "Start after your 6-week check (8+ after a C-section). With abdominal separation, leaking or pelvic heaviness, see a pelvic-floor physiotherapist.");
  const post = [
    [b("6-12 εβδομάδες μετά", "6-12 weeks after"), [H("Diaphragmatic Breathing", 2, "2′", 30, { note: b("με σύσπαση πυελικού στην εκπνοή", "with pelvic-floor lift on the exhale") }), R("Pelvic Tilt", 2, "10"), R("Glute Bridge", 3, "10"), R("Dead Bug", 2, perSide(6)), R("Sit-to-Stand", 3, "10"), R("Low Row (band)", 3, "12"), H("Brisk Walking", 1, "20′", 0)]],
    [b("3-6 μήνες μετά", "3-6 months after"), [R("Goblet Squat", 3, "10", 60), R("Dumbbell Romanian Deadlift", 3, "10", 60), R("One-arm Dumbbell Row", 3, perArm(10), 60), R("Incline Push-up", 3, "10", 60), R("Side Plank", 2, null, 30, { duration: "20″", note: b("από τα γόνατα στην αρχή", "from the knees at first") }), R("Suitcase Carry", 2, null, 45, { distance: perSide("20 m") })]],
    [b("6+ μήνες: επιστροφή σε τρέξιμο/άλματα", "6+ months: back to running/jumping"), [R("Reverse Lunge", 3, perLeg(10), 60), R("Single-leg Glute Bridge", 3, perLeg(10)), R("Single-leg Calf Raise", 3, perLeg(15)), R("Pogo Hops", 3, "10", 60, { note: b("μόνο χωρίς διαρροή/βάρος", "only if no leaking/heaviness") }), H("Walk/Jog Intervals", 1, "20′", 0, { note: b("1′ τροχάδην / 2′ περπάτημα", "1′ jog / 2′ walk") }), H("Plank", 3, "30″")]],
  ];
  post.forEach(([t, items], i) => out.push(mk({ key: `cat-women-postnatal-${i + 1}-b`, l: i === 2 ? "i" : "b", weeks: [6, 12, 8][i], goal: GOAL.health, condition: COND.post, notes: POST,
    prog: [b("Προχώρα στην επόμενη φάση μόνο χωρίς συμπτώματα (διαρροή, πόνος, βάρος στην πύελο, «κουμπί» στην κοιλιά).", "Move to the next phase only without symptoms (leaking, pain, pelvic heaviness, doming of the belly).")],
    name: j(" · ", COND.post, t), intro: b("Σταδιακή επιστροφή μετά τον τοκετό: αναπνοή και πυελικό έδαφος, μετά δύναμη, μετά κρούση και τρέξιμο.", "A gradual return after birth: breathing and pelvic floor first, then strength, then impact and running."),
    days: [1, 2, 3].map((n) => ({ title: fmt(b("{0} · Προπόνηση {1}", "{0} · Session {1}"), t, n), items })) })));
  for (const l of ["b", "i", "a"]) {
    const li = lvlIdx(l);
    out.push(mk({ key: `cat-women-menopause-${l}`, l, weeks: 12, goal: GOAL.str, condition: COND.meno, notes: l === "b" ? MEDICAL : null,
      prog: [b("Εβδ. 1-4: τεχνική, 2-3 × 10.", "Wk 1-4: technique, 2-3 × 10."), b("Εβδ. 5-12: βαριά (5-8 επαναλήψεις, RPE 7-8) — η υψηλή ένταση ωφελεί τα οστά περισσότερο.", "Wk 5-12: heavy (5-8 reps, RPE 7-8) — higher intensity benefits bone most."), b("Κρούση: ξεκίνα με 10 και φτάσε 50 άλματα την ημέρα.", "Impact: start with 10 and build to 50 jumps a day.")],
      name: j(" · ", COND.meno, b("Δύναμη, οστά & μεταβολισμός", "Strength, bones & metabolism"), LEVEL_TXT[l]),
      intro: b("Στην περιεμμηνόπαυση/εμμηνόπαυση η μυϊκή μάζα και η οστική πυκνότητα πέφτουν: βαριά δύναμη, ήπια άλματα και διαλειμματικό καρδιο βοηθούν οστά, μεταβολισμό, ύπνο και διάθεση.", "In peri/menopause muscle and bone density drop: heavy strength, light jumping and interval cardio help bones, metabolism, sleep and mood."),
      days: [{ title: b("Δύναμη Α", "Strength A"), items: [...warmup("lower", "gym"), R(["Goblet Squat", "Back Squat", "Back Squat"][li], [3, 4, 4][li], ["10", "6-8", "5"][li], 120, { load: ["RIR 3", "RPE 7-8", "RPE 8"][li] }), R("Dumbbell Bench Press", 3, "8", 90, { load: "RIR 2" }), R("Lat Pulldown", 3, "10", 90), R("Pogo Hops", 3, ["10", "15", "20"][li], 60), H("Plank", 3, ["20″", "30″", "45″"][li])] },
        { title: b("Δύναμη Β", "Strength B"), items: [...warmup("lower", "gym"), R(["Trap Bar Deadlift", "Trap Bar Deadlift", "Deadlift"][li], [3, 4, 4][li], ["8", "5-6", "5"][li], 150, { load: ["RIR 3", "RPE 7-8", "RPE 8"][li] }), R("Overhead Press", 3, "8", 90), R("Bulgarian Split Squat", 3, perLeg(8), 90), R("Farmer's Walk", 3, null, 60, { distance: "30 m" }), R("Box Jump", 3, "5", 60, { note: b("χαμηλό κουτί", "low box") })] },
        { title: b("Διαλειμματικό + κορμός", "Intervals + core"), items: [...warmup("full", "gym"), timed("Air Bike", [6, 8, 10][li], "30″", 60, { note: b("30″ δυνατά / 60″ χαλαρά", "30″ hard / 60″ easy") }), R("Pallof Press", 3, perSide(10)), R("Bird Dog", 2, perSide(8)), H("Hip Flexor Stretch", 2, perSide("30″"))] }] }));
  }
  for (const l of ["b", "i"]) out.push(mk({ key: `cat-women-pcos-${l}`, l, up: l === "i", weeks: 12, goal: GOAL.health, condition: COND.pcos, notes: MEDICAL,
    prog: [b("Δύναμη 3×/εβδ. βελτιώνει την ευαισθησία στην ινσουλίνη· +1 επανάληψη/εβδ.", "Strength 3×/wk improves insulin sensitivity; +1 rep/wk."), b("Καρδιο: 2 διαλειμματικά/εβδ. και 7.000-10.000 βήματα/ημέρα.", "Cardio: 2 interval sessions/wk and 7,000-10,000 steps/day.")],
    name: j(" · ", COND.pcos, b("Δύναμη & ινσουλίνη", "Strength & insulin"), LEVEL_TXT[l]),
    intro: b("Συνδυασμός δύναμης και διαλειμματικής άσκησης που στοχεύει στην ευαισθησία στην ινσουλίνη, στη σύσταση σώματος και στην ορμονική ισορροπία.", "Strength plus interval training aimed at insulin sensitivity, body composition and hormonal balance."),
    days: [{ title: b("Ολόσωμη Α + διαλείμματα", "Full body A + intervals"), items: [...warmup("full", "gym"), R("Goblet Squat", 3, "10", 90, { load: "RIR 2" }), R("Dumbbell Bench Press", 3, "10", 90, { load: "RIR 2" }), R("Seated Cable Row", 3, "12", 60), R("Hip Thrust", 3, "12", 60), timed("Rowing Machine", l === "b" ? 6 : 8, "30″", 30, { note: b("30″ δυνατά / 30″ χαλαρά", "30″ hard / 30″ easy") })] },
      { title: b("Ολόσωμη Β + ζώνη 2", "Full body B + zone 2"), items: [...warmup("full", "gym"), R("Dumbbell Romanian Deadlift", 3, "10", 90), R("Lat Pulldown", 3, "10", 60), R("Reverse Lunge", 3, perLeg(10), 60), R("Seated Dumbbell Shoulder Press", 3, "10", 60), timed("Incline Treadmill Walk", 1, "20′", 0, { load: b("ζώνη 2", "zone 2") })] },
      { title: b("Ολόσωμη Γ + κορμός", "Full body C + core"), items: [...warmup("full", "gym"), R("Leg Press", 3, "12", 90), R("Chest-supported Row", 3, "10", 60), R("Push-up", 3, "8-12", 60), R("Dead Bug", 3, perSide(8)), timed("Air Bike", 6, "20″", 40, { note: b("20″ δυνατά / 40″ χαλαρά", "20″ hard / 40″ easy") })] }] }));
  out.push(mk({ key: "cat-women-pelvic-b", l: "b", weeks: 8, goal: GOAL.health, condition: COND.pelvic, notes: MEDICAL,
    prog: [b("Εβδ. 1-2: σύσπαση 5″ / χαλάρωση 5″, ξαπλωτά.", "Wk 1-2: 5″ lift / 5″ release, lying down."), b("Εβδ. 3-5: 10″ κράτημα, καθιστά και όρθια.", "Wk 3-5: 10″ holds, sitting and standing."), b("Εβδ. 6-8: σύσπαση πριν από κάθε προσπάθεια (βήχας, σήκωμα, άλμα).", "Wk 6-8: lift before every effort (cough, lift, jump).")],
    name: j(" · ", COND.pelvic, b("Πυελικό έδαφος & βαθύς κορμός", "Pelvic floor & deep core"), LEVEL_TXT.b),
    intro: b("Ενδυνάμωση πυελικού εδάφους και βαθιών κοιλιακών για ακράτεια προσπάθειας, μετά τον τοκετό ή στην εμμηνόπαυση.", "Pelvic-floor and deep-core strengthening for stress incontinence, after birth or in menopause."),
    days: [1, 2, 3].map((n) => ({ title: fmt(b("Πυελικό {0}", "Pelvic floor {0}"), n), items: [H("Diaphragmatic Breathing", 2, "2′", 30), R("Abdominal Bracing", 3, "10", 30), R("Pelvic Tilt", 2, "12"), R("Glute Bridge", 3, "10"), R("Ball Squeeze", 3, "10", 30), R("Dead Bug", 2, perSide(6)), R("Clamshell", 2, perSide(12))] })) }));
  return out;
}

// ---------------------------------------------------------------- παθήσεις (όχι μετεγχειρητικά)
function health() {
  const out = [];
  const add = (key, cond, l, name, intro, prog, days, weeks = 12) => out.push(mk({ key: `cat-health-${key}-${l}`, l, up: (l === "i" && ["arthritis", "scoliosis", "neck"].includes(key)) || (l === "a" && key === "back"), weeks, goal: GOAL.health, condition: cond, notes: MEDICAL, intro, prog, days, name: j(" · ", cond, name, LEVEL_TXT[l]) }));
  const circuit = (l, list) => list.map(([ex, reps, o]) => R(ex, l === "b" ? 2 : 3, reps, 60, o));
  for (const l of ["b", "i"]) add("htn", COND.htn, l, b("Αερόβια + δυναμική άσκηση", "Aerobic + dynamic resistance"),
    b("Μέτρια αερόβια και κυκλική δύναμη μειώνουν την αρτηριακή πίεση κατά 5-8 mmHg. Χωρίς κράτημα αναπνοής, χωρίς πολύ βαριά σετ.", "Moderate aerobic work and circuit resistance lower blood pressure by 5-8 mmHg. No breath-holding, no very heavy sets."),
    [b("Εβδ. 1-4: 20-30′ αερόβια RPE 4-5, δύναμη 1-2 γύροι.", "Wk 1-4: 20-30′ aerobic at RPE 4-5, strength 1-2 rounds."), b("Εβδ. 5-12: 30-45′ αερόβια, δύναμη 2-3 γύροι των 12-15. Ισομετρικό: κράτημα λαβής/wall sit 4 × 2′.", "Wk 5-12: 30-45′ aerobic, strength 2-3 rounds of 12-15. Isometric: grip/wall sit 4 × 2′.")],
    [{ title: b("Αερόβια + δύναμη", "Aerobic + strength"), items: [H("Treadmill Walk", 1, l === "b" ? "20′" : "30′", 0, { load: "RPE 4-5" }), ...circuit(l, [["Leg Press", "12-15"], ["Chest Press Machine", "12-15"], ["Seated Cable Row", "12-15"], ["Hip Abduction Machine", "15"]])] },
      { title: b("Ισομετρικά + ποδήλατο", "Isometrics + bike"), items: [H("Stationary Bike", 1, l === "b" ? "20′" : "30′", 0, { load: "RPE 4-5" }), H("Wall Sit", 4, "2′", 60, { note: b("~30% προσπάθειας, κανονική αναπνοή", "~30% effort, normal breathing") }), H("Hand Grip Squeeze", 4, "2′", 60)] },
      { title: b("Περπάτημα", "Walk"), items: [H("Brisk Walking", 1, l === "b" ? "30′" : "45′", 0, { load: "RPE 4-5" })] }]);
  for (const l of ["b", "i"]) add("dm", COND.dm, l, b("Έλεγχος γλυκόζης με άσκηση", "Glucose control through exercise"),
    b("Δύναμη + αερόβια, ιδανικά 30-60′ μετά το φαγητό. Ελέγξτε τη γλυκόζη πριν/μετά, έχετε μαζί υδατάνθρακα, προσέξτε τα πόδια.", "Strength + aerobic, ideally 30-60′ after a meal. Check glucose before/after, carry carbohydrate, look after your feet."),
    [b("Όχι πάνω από 2 συνεχόμενες ημέρες χωρίς άσκηση.", "No more than 2 consecutive days without exercise."), b("Εβδ. 1-4: 2 γύροι, 20′ αερόβια. Εβδ. 5-12: 3 γύροι, 30-40′ ή διαλειμματικά.", "Wk 1-4: 2 rounds, 20′ aerobic. Wk 5-12: 3 rounds, 30-40′ or intervals.")],
    [{ title: b("Δύναμη Α + περπάτημα", "Strength A + walk"), items: [...circuit(l, [["Goblet Squat", "10-12"], ["Chest Press Machine", "10-12"], ["Lat Pulldown", "10-12"], ["Hip Thrust", "12"], ["Dead Bug", perSide(8)]]), H("Treadmill Walk", 1, "20′", 0)] },
      { title: b("Αερόβια", "Aerobic"), items: [H(l === "b" ? "Stationary Bike" : "Elliptical", 1, l === "b" ? "25′" : "35′", 0, { load: "RPE 5" })] },
      { title: b("Δύναμη Β + διαλείμματα", "Strength B + intervals"), items: [...circuit(l, [["Leg Press", "12"], ["Seated Cable Row", "12"], ["Seated Dumbbell Shoulder Press", "10"], ["Dumbbell Romanian Deadlift", "10"]]), timed("Stationary Bike", l === "b" ? 5 : 8, "30″", 60, { note: b("30″ γρήγορα / 60″ χαλαρά", "30″ fast / 60″ easy") })] }]);
  for (const l of ["b", "i"]) add("obesity", COND.obes, l, b("Χαμηλής επιβάρυνσης για αρθρώσεις", "Joint-friendly, low impact"),
    b("Χωρίς άλματα και τρέξιμο στην αρχή: ποδήλατο, ελλειπτικό, νερό και μηχανήματα, με σταδιακή αύξηση διάρκειας. Κάθε κιλό λιγότερο = 4 κιλά λιγότερο φορτίο στα γόνατα.", "No jumping or running at first: bike, elliptical, water and machines, building duration gradually. Every kilo lost = 4 kilos less load on the knees."),
    [b("Εβδ. 1-4: 3 × 20′. Εβδ. 5-8: 4 × 30′. Εβδ. 9-12: 5 × 40′ ή 250′/εβδ.", "Wk 1-4: 3 × 20′. Wk 5-8: 4 × 30′. Wk 9-12: 5 × 40′ or 250′/wk."), b("Δύναμη 2×/εβδ. για διατήρηση μυών στην απώλεια βάρους.", "Strength 2×/wk to keep muscle while losing weight.")],
    [{ title: b("Μηχανήματα + ποδήλατο", "Machines + bike"), items: [H("Recumbent Bike", 1, "15′", 0, { load: "RPE 4-5" }), ...circuit(l, [["Leg Press", "12"], ["Chest Press Machine", "12"], ["Lat Pulldown", "12"], ["Seated Leg Curl", "12"]])] },
      { title: b("Ελλειπτικό + κορμός", "Elliptical + core"), items: [H("Elliptical", 1, l === "b" ? "20′" : "30′", 0, { load: "RPE 5" }), R("Dead Bug", 2, perSide(6)), R("Glute Bridge", 2, "12")] },
      { title: b("Νερό ή περπάτημα", "Water or walking"), items: [H(l === "b" ? "Swimming" : "Treadmill Walk", 1, l === "b" ? "25′" : "35′", 0, { load: "RPE 4-5" })] },
      { title: b("Μηχανήματα Β", "Machines B"), items: [H("Stationary Bike", 1, "15′", 0), ...circuit(l, [["Hip Thrust", "12"], ["Machine Row", "12"], ["Machine Shoulder Press", "12"], ["Leg Extension", "12"]])] }].slice(0, l === "b" ? 3 : 4));
  for (const l of ["b", "i"]) add("arthritis", COND.arth, l, b("Οστεοαρθρίτιδα γόνατος & ισχίου", "Knee & hip osteoarthritis"),
    b("Η άσκηση είναι η πρώτη θεραπεία για την οστεοαρθρίτιδα (οδηγίες OARSI/ESCEO): ενδυνάμωση τετρακεφάλων και γλουτών, αερόβια χωρίς κρούση. Ήπιος πόνος έως 3-4/10 που υποχωρεί σε 24 ώρες είναι αποδεκτός.", "Exercise is first-line treatment for osteoarthritis (OARSI/ESCEO guidelines): quad and glute strengthening, low-impact aerobic work. Mild pain up to 3-4/10 that settles within 24 hours is acceptable."),
    [b("Εβδ. 1-4: 2 × 10-12 χωρίς βάρος/ελαφριά. Εβδ. 5-12: 3 × 8-12, +5-10% όταν είναι εύκολο.", "Wk 1-4: 2 × 10-12 bodyweight/light. Wk 5-12: 3 × 8-12, +5-10% when easy.")],
    [{ title: b("Γόνατα & ισχία Α", "Knees & hips A"), items: [H("Stationary Bike", 1, "10′", 0), R("Leg Extension", 3, "10-12", 60, { note: b("σε εύρος χωρίς πόνο", "pain-free range") }), R("Box Squat", 3, "10", 60, { note: b("κάθισμα σε ψηλό πάγκο", "sit to a high bench") }), R("Side-lying Hip Abduction", 3, perSide(12)), R("Glute Bridge", 3, "12"), R("Heel-to-Toe Raise", 2, "12")] },
      { title: b("Γόνατα & ισχία Β", "Knees & hips B"), items: [H("Elliptical", 1, "10′", 0), R("Leg Press", 3, "10-12", 60), R("Step-up", 3, perLeg(8), 60, { note: b("χαμηλό σκαλί", "low step") }), R("Seated Leg Curl", 3, "12", 60), R("Monster Walk", 2, perSide(10)), H("Single-leg Stand", 2, "20″")] },
      { title: b("Αερόβια χωρίς κρούση", "Low-impact aerobic"), items: [H(l === "b" ? "Swimming" : "Stationary Bike", 1, "30′", 0, { load: "RPE 4-5" }), R("Quad Stretch", 1, perSide("30″")), R("Hip Flexor Stretch", 1, perSide("30″"))] }]);
  for (const l of ["b", "i", "a"]) {
    const li = lvlIdx(l);
    add("back", COND.back, l, b("Χρόνια οσφυαλγία: σταθεροποίηση & δύναμη", "Chronic low back pain: stability & strength"),
      b("Για μη ειδικό χρόνιο πόνο μέσης: οι «Big 3» του McGill, κινητικότητα ισχίων και προοδευτική δύναμη. Η κίνηση με μέτρο θεραπεύει· ο φόβος της κίνησης όχι.", "For non-specific chronic back pain: McGill's 'Big 3', hip mobility and progressive strength. Measured movement heals; fear of movement doesn't."),
      [b("Ο πόνος μπορεί να είναι έως 3/10 και να μην αυξάνεται την επόμενη μέρα.", "Pain may be up to 3/10 and must not be worse the next day."), b("Εβδ. 1-4: σταθεροποίηση. Εβδ. 5-8: + δύναμη ισχίων. Εβδ. 9-12: + άρση θανάτου με trap bar/kettlebell.", "Wk 1-4: stability. Wk 5-8: + hip strength. Wk 9-12: + trap-bar/kettlebell deadlift.")],
      [{ title: b("Σταθεροποίηση (McGill)", "Stability (McGill)"), items: [R("Cat-Cow", 1, "8"), R("McGill Curl-up", 3, b("5 × 10″", "5 × 10″")), H("Side Plank", 3, ["10″", "20″", "30″"][li], 20, { note: l === "b" ? b("από τα γόνατα", "from the knees") : null }), R("Bird Dog", 3, perSide(6), 20, { note: b("κράτημα 10″", "10″ hold") }), H("Brisk Walking", 1, "15′", 0)] },
        { title: b("Ισχία & γλουτοί", "Hips & glutes"), items: [R("Glute Bridge", 3, "12"), R("Clamshell", 2, perSide(15)), R("Hip 90/90", 2, perSide(5)), R(["Box Squat", "Goblet Squat", "Goblet Squat"][li], 3, "10", 60), R("Pallof Press", 3, perSide(10))] },
        { title: b("Δύναμη σε ουδέτερη σπονδυλική", "Strength with a neutral spine"), items: [R(li === 0 ? "Dumbbell Romanian Deadlift" : "Trap Bar Deadlift", 3, "8", 90, { load: "RIR 3" }), R("Seated Cable Row", 3, "10", 60), R("Suitcase Carry", 3, null, 60, { distance: perSide("20 m") }), R("Back Extension", 2, "10", 60, { note: b("μόνο μέχρι ευθεία γραμμή", "only up to a straight line") })] }].slice(0, [2, 3, 3][li]));
  }
  add("cardiac", COND.cardiac, "b", b("Μακροχρόνια άσκηση μετά από καρδιακό επεισόδιο", "Long-term exercise after a cardiac event"),
    b("Για όσους ολοκλήρωσαν το νοσοκομειακό πρόγραμμα αποκατάστασης (φάσεις I-III): αερόβια σε παλμούς που όρισε ο καρδιολόγος και ελαφριά δύναμη.", "For those who completed hospital cardiac rehab (phases I-III): aerobic work at the heart rate set by the cardiologist plus light strength."),
    [b("Ένταση μόνο εντός των παλμών/RPE (11-13 στην κλίμακα Borg) που όρισε ο γιατρός.", "Intensity only within the heart rate/RPE (11-13 on the Borg scale) set by your doctor."), b("+5′ κάθε 2 εβδομάδες έως 40-50′.", "+5′ every 2 weeks up to 40-50′.")],
    [{ title: b("Αερόβια + ελαφριά δύναμη", "Aerobic + light strength"), items: [H("Treadmill Walk", 1, "5′", 0, { note: b("ζέσταμα", "warm-up") }), H("Stationary Bike", 1, "20′", 0, { load: b("Borg 11-13", "Borg 11-13") }), R("Leg Press", 2, "12-15", 90), R("Chest Press Machine", 2, "12-15", 90), R("Seated Cable Row", 2, "12-15", 90), H("Treadmill Walk", 1, "5′", 0, { note: b("αποθεραπεία", "cool-down") })] },
      { title: b("Περπάτημα", "Walk"), items: [H("Brisk Walking", 1, "30′", 0, { load: b("Borg 11-13", "Borg 11-13") })] },
      { title: b("Ελλειπτικό + ευλυγισία", "Elliptical + flexibility"), items: [H("Elliptical", 1, "25′", 0, { load: b("Borg 11-13", "Borg 11-13") }), R("Hamstring Stretch", 1, perSide("30″")), R("Chest Doorway Stretch", 1, "30″")] }]);
  for (const l of ["b", "i"]) add("asthma", COND.asthma, l, b("Αναπνοή & σταδιακή αντοχή", "Breathing & gradual endurance"),
    b("Μεγάλο, προοδευτικό ζέσταμα (μειώνει τη βρογχόσπαση άσκησης), εισπνοή από τη μύτη, αποφυγή κρύου/ξηρού αέρα. Έχετε μαζί το εισπνεόμενο φάρμακο.", "A long, progressive warm-up (reduces exercise-induced bronchospasm), nose breathing, avoid cold/dry air. Keep your inhaler with you."),
    [b("Εβδ. 1-4: διαλείμματα 30″/90″. Εβδ. 5-12: 1′/1′ και σταθερό 20-30′.", "Wk 1-4: intervals 30″/90″. Wk 5-12: 1′/1′ and steady 20-30′.")],
    [{ title: b("Διαλειμματικό ήπιο", "Gentle intervals"), items: [H("Stationary Bike", 1, "12′", 0, { note: b("προοδευτικό ζέσταμα", "progressive warm-up") }), timed("Stationary Bike", l === "b" ? 6 : 10, "30″", 90, { note: b("30″ γρήγορα / 90″ χαλαρά", "30″ fast / 90″ easy") }), H("Diaphragmatic Breathing", 1, "3′")] },
      { title: b("Δύναμη", "Strength"), items: [H("Rowing Machine", 1, "8′", 0, { note: b("ζέσταμα", "warm-up") }), ...circuit(l, [["Goblet Squat", "10"], ["Dumbbell Bench Press", "10"], ["Lat Pulldown", "10"], ["Glute Bridge", "12"]])] },
      { title: b("Κολύμβηση ή περπάτημα", "Swim or walk"), items: [H(l === "b" ? "Brisk Walking" : "Swimming", 1, "25′", 0, { load: "RPE 4-5", note: b("ζεστό/υγρό περιβάλλον ιδανικό", "warm, humid air is ideal") })] }]);
  add("fibro", COND.fibro, "b", b("Ήπια σταδιακή άσκηση", "Gentle graded exercise"),
    b("Χαμηλή ένταση, μικρές δόσεις και σταδιακή αύξηση: η άσκηση μειώνει πόνο και κόπωση στην ινομυαλγία, αρκεί να αποφεύγονται οι «εξάρσεις» από υπερβολή.", "Low intensity, small doses and gradual increases: exercise reduces pain and fatigue in fibromyalgia, as long as overdoing it (flare-ups) is avoided."),
    [b("Ξεκίνα με 10′ και πρόσθεσε 2-5′ την εβδομάδα. Σε έξαρση: μισή δόση, όχι μηδέν.", "Start with 10′ and add 2-5′ a week. In a flare: half the dose, not zero.")],
    [{ title: b("Νερό ή ποδήλατο", "Water or bike"), items: [H("Swimming", 1, "15′", 0, { load: "RPE 3-4", note: b("ή ποδήλατο", "or bike") }), H("Diaphragmatic Breathing", 1, "3′")] },
      { title: b("Ήπια δύναμη", "Gentle strength"), items: [R("Sit-to-Stand", 2, "8"), R("Wall Push-up", 2, "8"), R("Low Row (band)", 2, "10"), R("Glute Bridge", 2, "8"), R("Cat-Cow", 1, "8")] },
      { title: b("Περπάτημα + διατάσεις", "Walk + stretches"), items: [H("Brisk Walking", 1, "15′", 0, { load: "RPE 3" }), H("Child's Pose", 1, "45″"), H("Knee-to-Chest Stretch", 1, perSide("30″"))] }]);
  for (const l of ["b", "i"]) add("scoliosis", COND.scol, l, b("Συμμετρική ενδυνάμωση κορμού", "Symmetrical trunk strengthening"),
    b("Ενδυνάμωση κορμού, ωμοπλατών και ισχίων με έμφαση στη στάση και την αναπνοή. Δεν αντικαθιστά εξειδικευμένες μεθόδους (π.χ. Schroth) για εξελισσόμενες καμπύλες.", "Trunk, shoulder-blade and hip strengthening with focus on posture and breathing. It does not replace specialised methods (e.g. Schroth) for progressive curves."),
    [b("Εβδ. 1-4: 2 σετ, καθρέφτης για συμμετρία. Εβδ. 5-12: 3 σετ, μονόπλευρες ασκήσεις με περισσότερες επαναλήψεις στην αδύναμη πλευρά.", "Wk 1-4: 2 sets, use a mirror for symmetry. Wk 5-12: 3 sets, single-sided work with more reps on the weaker side.")],
    [{ title: b("Κορμός & ωμοπλάτες", "Core & shoulder blades"), items: [H("Diaphragmatic Breathing", 1, "3′"), R("Bird Dog", 3, perSide(8)), H("Side Plank", 3, "20″"), R("Scapular Retraction", 3, "12"), R("Face Pull", 3, "15"), R("One-arm Dumbbell Row", 3, perArm(10))] },
      { title: b("Ισχία & στάση", "Hips & posture"), items: [R("Glute Bridge", 3, "12"), R("Split Squat", 3, perLeg(8)), R("Suitcase Carry", 3, null, 45, { distance: perSide("20 m") }), R("Cat-Cow", 2, "8"), H("Dead Hang", 2, "20″")] }]);
  for (const l of ["b", "i"]) add("neck", COND.neck, l, b("Αυχένας & ωμοπλάτες (γραφείο/κινητό)", "Neck & shoulder blades (desk/phone)"),
    b("Για αυχενικό πόνο και «κυρτή» στάση: βαθείς καμπτήρες αυχένα, κάτω τραπεζοειδής και διατάσεις στήθους.", "For neck pain and a rounded posture: deep neck flexors, lower traps and chest stretching."),
    [b("Καθημερινά 10′ ή 3 × 20′ την εβδομάδα. +1 σετ ανά 2 εβδομάδες.", "10′ daily or 3 × 20′ a week. +1 set every 2 weeks.")],
    [{ title: b("Αυχένας Α", "Neck A"), items: [R("Chin Tuck", 3, "10", 20, { note: b("κράτημα 5″", "5″ hold") }), R("Scapular Wall Slide", 3, "10"), R("Band Pull-apart", 3, "15"), H("Chest Doorway Stretch", 2, "30″"), H("Neck Side Stretch", 2, perSide("20″"))] },
      { title: b("Αυχένας Β", "Neck B"), items: [H("Neck Isometrics", 2, b("10″ × 4 κατευθύνσεις", "10″ × 4 directions")), R("Y-T-W Raise", 3, "8"), R("Face Pull", 3, "15"), R("Thoracic Extension on Foam Roller", 2, "10"), R("Open Book", 2, perSide(8))] }]);
  return out;
}

// ---------------------------------------------------------------- παιδιά (γενική άσκηση)
function kids() {
  const out = [];
  for (const [age, lab] of [["6-9", b("6-9 ετών", "ages 6-9")], ["10-12", b("10-12 ετών", "ages 10-12")], ["13-15", b("13-15 ετών", "ages 13-15")]]) for (const dpw of [2, 3]) {
    const young = age === "6-9";
    const ai = ["6-9", "10-12", "13-15"].indexOf(age);
    const days = [
      { title: b("Παιχνίδι ταχύτητας & συντονισμού", "Speed & coordination games"), items: [R("Jumping Jacks", 2, ["15", "20", "30"][ai]), R("Agility Ladder Drills", [3, 4, 5][ai], null, 30, { duration: "20″" }), R("Sprint Intervals", [5, 6, 8][ai], null, 60, { distance: ["10 m", "15 m", "20 m"][ai], note: b("κυνηγητό/σκυταλοδρομία", "tag/relay games") }), R(["Skater Jump", "Skater Jump", "Lateral Bound"][ai], 3, perSide([4, 6, 5][ai])), R(ai === 2 ? "Cone Shuttle Run" : "Bear Crawl", 3, null, 30, { duration: ai === 2 ? "15″" : "15″" })] },
      { title: b("Δύναμη με βάρος σώματος", "Bodyweight strength"), items: [R(ai === 2 ? "Goblet Squat" : "Bodyweight Squat", 3, ["8", "10", "10"][ai], 45, { note: ai === 2 ? b("ελαφρύς αλτήρας, τέλεια τεχνική", "light dumbbell, perfect technique") : null }), R(young ? "Knee Push-up" : "Push-up", 3, ["6", "8", "10-12"][ai]), R(young ? "Superman" : "Inverted Row", 3, ["8", "8", "10"][ai]), R(ai === 2 ? "Reverse Lunge" : "Glute Bridge", 3, ai === 2 ? perLeg(8) : "10"), H("Plank", 3, ["15″", "30″", "40″"][ai]), R("Broad Jump", 3, ["3", "4", "5"][ai])] },
      { title: b("Ισορροπία, ευλυγισία & μπάλα", "Balance, flexibility & ball"), items: [H("Single-leg Stand", 3, perLeg(["15″", "20″", "30″"][ai])), R("Tandem Walk", 2, b("10 βήματα", "10 steps")), R("Medicine Ball Chest Pass", 3, ["6", "8", "10"][ai], 30, { note: b("ελαφριά μπάλα", "light ball") }), R("Jump Rope", 3, null, 30, { duration: ["30″", "45″", "60″"][ai] }), R("Inchworm", 2, ["4", "5", "6"][ai]), H(ai === 2 ? "Side Plank" : "Butterfly Stretch", 2, ai === 2 ? "20″" : "30″")] },
    ].slice(0, dpw);
    out.push(mk({ key: `cat-kids-${age}-${dpw}d`, l: "b", weeks: 10, goal: GOAL.fit, condition: COND.kids, notes: YOUTH,
      prog: [b("Η πρόοδος είναι κινητική δεξιότητα, όχι κιλά: πιο γρήγορα, πιο σταθερά, πιο συντονισμένα.", "Progress is movement skill, not kilos: faster, steadier, better coordinated."), b("Κάθε 3-4 εβδομάδες νέο παιχνίδι/παραλλαγή για να μένει διασκεδαστικό.", "Every 3-4 weeks a new game/variation to keep it fun.")],
      name: j(" · ", b("Παιδιά", "Kids"), lab, b("Κίνηση & παιχνίδι", "Movement & play"), fmt(b("{0} ημέρες", "{0} days"), dpw)),
      intro: b("Σύμφωνα με τις οδηγίες ΠΟΥ (60′ κίνησης την ημέρα): παιχνίδι, ταχύτητα, συντονισμός και δύναμη με βάρος σώματος 2-3 φορές την εβδομάδα.", "In line with WHO guidelines (60′ of activity a day): play, speed, coordination and bodyweight strength 2-3 times a week."), days }));
  }
  return out;
}

export function special() {
  return [...mobility(), ...seniors(), ...women(), ...health(), ...kids()];
}
