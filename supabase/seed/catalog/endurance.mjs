// Αντοχή: τρέξιμο (5K έως μαραθώνιος, ultra), ποδηλασία, κολύμβηση, τρίαθλο, κωπηλατική,
// υβριδικοί αγώνες fitness και δύναμη για αθλητές αντοχής.
import { b, j, fmt, lvlIdx, LEVEL_TXT, GOAL, program, describe, it, timed, warmup, perLeg, perSide, day } from "./lib.mjs";
import { rxA } from "./strength.mjs";

export const SPORT = {
  run: b("Τρέξιμο", "Running"), bike: b("Ποδηλασία", "Cycling"), swim: b("Κολύμβηση", "Swimming"),
  tri: b("Τρίαθλο", "Triathlon"), row: b("Κωπηλασία", "Rowing"), hybrid: b("Υβριδικοί αγώνες fitness", "Hybrid fitness racing"),
};
const Z = {
  z1: b("ζώνη 1, πολύ χαλαρά (RPE 2)", "zone 1, very easy (RPE 2)"),
  z2: b("ζώνη 2, χαλαρά: μπορείς να μιλάς (RPE 3-4)", "zone 2, easy: you can talk (RPE 3-4)"),
  t: b("ρυθμός κατωφλίου: «άνετα δύσκολα» (RPE 7)", "threshold pace: 'comfortably hard' (RPE 7)"),
  i: b("ρυθμός 3-5 km αγώνα (RPE 8-9)", "3-5 km race pace (RPE 8-9)"),
  mp: b("ρυθμός μαραθωνίου", "marathon pace"),
  hmp: b("ρυθμός ημιμαραθωνίου", "half-marathon pace"),
  rp: b("ρυθμός αγώνα", "race pace"),
};
const mins = (m) => `${m}′`;
const easy = (ex, m, note) => timed(ex, 1, mins(m), 0, { load: Z.z2, note });
const cool = (ex) => timed(ex, 1, "10′", 0, { load: Z.z1, note: b("αποθεραπεία", "cool-down") });
const wu = (ex, m = 15) => timed(ex, 1, mins(m), 0, { load: Z.z2, note: b("ζέσταμα", "warm-up") });
const strides = (n) => it("Outdoor Run", n, null, 60, { duration: "20″", note: b("επιταχύνσεις (strides) χαλαρές-γρήγορες, όχι σπριντ", "relaxed fast strides, not a sprint") });

function mk({ key, name, l, intro, weeks, prog, days, sport, goal = GOAL.end, extra = [] }) {
  return program({ key, name, level: l, goal, sport, days_per_week: days.length, weeks, description: describe(intro, prog, extra), days });
}

// ---------------------------------------------------------------- τρέξιμο
const DIST = {
  "5k": { name: b("5 km", "5 km"), weeks: [8, 8, 8, 8], long: [40, 50, 60, 75], q1: "vo2", q2: "tempo" },
  "10k": { name: b("10 km", "10 km"), weeks: [10, 10, 10, 10], long: [50, 65, 80, 90], q1: "vo2", q2: "tempo" },
  hm: { name: b("Ημιμαραθώνιος (21,1 km)", "Half marathon (21.1 km)"), weeks: [12, 12, 12, 12], long: [75, 90, 105, 120], q1: "tempo", q2: "race" },
  m: { name: b("Μαραθώνιος (42,2 km)", "Marathon (42.2 km)"), weeks: [18, 16, 16, 16], long: [110, 135, 150, 165], q1: "tempo", q2: "race" },
};
const RUN_PROG = {
  "5k": [b("Εβδ. 1-3: βάση, ποιοτικές σε χαμηλό όγκο.", "Wk 1-3: base, quality sessions at low volume."), b("Εβδ. 4-6: +1 διάστημα ανά εβδομάδα στα διαλειμματικά, μεγάλο +5′.", "Wk 4-6: +1 repeat per week in intervals, long run +5′."), b("Εβδ. 7: κορύφωση. Εβδ. 8: όγκος -40%, αγώνας ή χρονομέτρηση.", "Wk 7: peak. Wk 8: volume -40%, race or time trial.")],
  "10k": [b("Εβδ. 1-4: αερόβια βάση και τεχνική (strides).", "Wk 1-4: aerobic base and technique (strides)."), b("Εβδ. 5-8: κατώφλι και VO2max, μεγάλο +5′/εβδ.", "Wk 5-8: threshold and VO2max, long run +5′/wk."), b("Εβδ. 9: κορύφωση. Εβδ. 10: χαλάρωση και αγώνας.", "Wk 9: peak. Wk 10: taper and race.")],
  hm: [b("Εβδ. 1-4: βάση, μεγάλο τρέξιμο ανεβαίνει σταδιακά.", "Wk 1-4: base, long run builds gradually."), b("Εβδ. 5-9: κατώφλι + τμήματα σε ρυθμό αγώνα στο μεγάλο.", "Wk 5-9: threshold + race-pace segments in the long run."), b("Κάθε 4η εβδομάδα: όγκος -25%.", "Every 4th week: volume -25%."), b("Εβδ. 10-12: κορύφωση και χαλάρωση 10 ημερών.", "Wk 10-12: peak and a 10-day taper.")],
  m: [b("Φάση βάσης (1/3 του κύκλου): όγκος +5-10%/εβδ. με κάθε 4η εβδομάδα ελαφριά.", "Base phase (first third): volume +5-10%/wk with every 4th week light."), b("Ειδική φάση: μεγάλα τρεξίματα με 30-60% σε ρυθμό μαραθωνίου, πρακτική διατροφής/ενυδάτωσης.", "Specific phase: long runs with 30-60% at marathon pace, practise fuelling and hydration."), b("Μέγιστο μεγάλο τρέξιμο 3-4 εβδομάδες πριν. Χαλάρωση 2-3 εβδομάδων (-20%, -40%, -60%).", "Longest run 3-4 weeks out. 2-3 week taper (-20%, -40%, -60%).")],
};
// VOL: συντελεστής όγκου για περισσότερα τρεξίματα/εβδ. (ο ίδιος δρομέας με μεγαλύτερο εβδομαδιαίο φόρτο).
let VOL = 1;
const v = (m) => Math.round((m * VOL) / 5) * 5;
const vr = (n) => n + (VOL > 1 ? 1 : 0);
function runSession(type, d, l, k = 0) {
  const li = lvlIdx(l);
  const R = "Outdoor Run";
  switch (type) {
    case "vo2": {
      const [reps, dist] = [[5, "400 m"], [5, "800 m"], [6, "1000 m"], [6, "1200 m"]][li];
      return { title: b("Διαλειμματικό VO2max", "VO2max intervals"), items: [...warmup("run", "bw").slice(1), wu(R), strides(4), it(R, vr(reps) + (d === "10k" ? 1 : 0), null, [90, 120, 150, 150][li], { distance: dist, load: Z.i, note: b("χαλαρό τροχάδην στο διάλειμμα", "easy jog recovery") }), cool(R)] };
    }
    case "tempo": {
      const [reps, dur] = [[2, "8′"], [3, "8′"], [3, "10′"], [4, "10′"]][li];
      return { title: b("Κατώφλι (tempo)", "Threshold (tempo)"), items: [...warmup("run", "bw").slice(1), wu(R), it(R, vr(reps), null, [120, 90, 90, 60][li], { duration: dur, load: Z.t }), cool(R)] };
    }
    case "race": {
      const pace = d === "m" ? Z.mp : Z.hmp;
      const [reps, dur] = [[2, "10′"], [3, "12′"], [3, "15′"], [3, "20′"]][li];
      return { title: fmt(b("Ρυθμός αγώνα: {0}", "Race pace: {0}"), pace), items: [...warmup("run", "bw").slice(1), wu(R), it(R, reps, null, 120, { duration: dur, load: pace }), cool(R)] };
    }
    case "hills":
      return { title: b("Ανηφόρες", "Hill repeats"), items: [wu(R), it(R, vr([6, 8, 10, 12][li]), null, 90, { duration: "60″", load: b("ανηφόρα 4-6%, δυνατά (RPE 8)", "4-6% hill, hard (RPE 8)"), note: b("κατέβα περπατώντας/τροχάδην", "walk/jog back down") }), cool(R)] };
    case "easy":
      return { title: b("Χαλαρό τρέξιμο", "Easy run"), items: [easy(R, v([25, 35, 45, 60][li] - (k % 2) * 5))] };
    case "easyStrides":
      return { title: b("Χαλαρό + επιταχύνσεις", "Easy + strides"), items: [easy(R, v([20, 30, 40, 50][li])), strides(VOL > 1 ? 8 : 6)] };
    case "recovery":
      return { title: b("Χαλαρό τρέξιμο αποκατάστασης", "Recovery run"), items: [timed(R, 1, mins(v([20, 25, 30, 40][li])), 0, { load: Z.z1 })] };
    case "long": {
      const m = v(DIST[d].long[li]);
      const items = d === "m" || d === "hm"
        ? [easy(R, Math.round(m * 0.7)), timed(R, 1, mins(Math.round(m * 0.3)), 0, { load: d === "m" ? Z.mp : Z.hmp, note: b("τελευταίο κομμάτι σε ρυθμό αγώνα (από την εβδ. 5)", "final segment at race pace (from wk 5)") })]
        : [easy(R, m)];
      if (d === "m") items[0].note = b("εξάσκηση ενυδάτωσης/τζελ κάθε 30-40′", "practise drinks/gels every 30-40′");
      return { title: b("Μεγάλο τρέξιμο", "Long run"), items };
    }
    case "strength":
      return { title: b("Χαλαρό + δύναμη για δρομείς", "Easy + strength for runners"), items: [easy(R, [20, 25, 30, 40][li]), it("Bulgarian Split Squat", 3, perLeg(8), 90, { load: "RIR 2" }), it("Single-leg Romanian Deadlift", 3, perLeg(8), 75), it("Single-leg Calf Raise", 3, perLeg(15), 60), it("Side Plank", 3, null, 30, { duration: "30″" })] };
    default:
      throw new Error(type);
  }
}
const RUN_DAYS = { 3: ["q1", "easyStrides", "long"], 4: ["q1", "easy", "q2", "long"], 5: ["q1", "easy", "q2", "strength", "long"], 6: ["q1", "easy", "q2", "strength", "easyStrides", "long"], 7: ["q1", "easy", "q2", "recovery", "strength", "easyStrides", "long"] };
function running() {
  const out = [];
  const opts = { b: [3, 4], i: [4, 5], a: [5, 6], e: [6, 7] };
  for (const [dk, d] of Object.entries(DIST)) for (const l of ["b", "i", "a", "e"]) for (const dpw of opts[l]) {
    const li = lvlIdx(l);
    VOL = dpw === opts[l][0] ? 1 : 1.15;
    const days = RUN_DAYS[dpw].map((t, k) => runSession(t === "q1" ? (l === "b" && dk === "5k" ? "hills" : d.q1) : t === "q2" ? d.q2 : t, dk, l, k));
    out.push(mk({ key: `cat-run-${dk}-${dpw}d-${l}`, l, weeks: d.weeks[li], sport: SPORT.run, prog: RUN_PROG[dk],
      name: j(" · ", SPORT.run, d.name, LEVEL_TXT[l], fmt(b("{0} τρεξίματα/εβδ.", "{0} runs/wk"), dpw)),
      intro: j(" ", fmt(b("Πρόγραμμα προετοιμασίας για αγώνα: {0}.", "Race training plan: {0}."), d.name), [
        b("Για αρχάριους που τρέχουν ήδη 20-30′ συνεχόμενα.", "For beginners who can already run 20-30′ continuously."),
        b("Για δρομείς με 1+ χρόνο τακτικού τρεξίματος.", "For runners with 1+ year of regular running."),
        b("Για έμπειρους δρομείς που θέλουν ρεκόρ.", "For experienced runners chasing a personal best."),
        b("Για αγωνιστικούς δρομείς υψηλού επιπέδου (70-130 km/εβδ.).", "For competitive high-level runners (70-130 km/week)."),
      ][li], VOL > 1 ? b("Η εκδοχή με τα περισσότερα τρεξίματα έχει ~15% μεγαλύτερο εβδομαδιαίο όγκο και ένα επιπλέον διάστημα στις ποιοτικές.", "The higher-frequency version has ~15% more weekly volume and one extra rep in the quality sessions.") : null, b("Το 80% του χρόνου είναι χαλαρό (ζώνη 2): η ταχύτητα χτίζεται στις 1-2 ποιοτικές προπονήσεις.", "80% of the time is easy (zone 2): speed is built in the 1-2 quality sessions.")), days }));
  }
  VOL = 1;
  out.push(mk({ key: "cat-run-zero-to-5k-b", l: "b", weeks: 9, sport: SPORT.run,
    prog: [b("Εβδ. 1-2: 8 × (1′ τροχάδην + 1′30″ περπάτημα).", "Wk 1-2: 8 × (1′ jog + 1′30″ walk)."), b("Εβδ. 3-4: 6 × (2-3′ τροχάδην + 1′30″ περπάτημα).", "Wk 3-4: 6 × (2-3′ jog + 1′30″ walk)."), b("Εβδ. 5-6: 3 × 6-8′ τροχάδην με 2′ περπάτημα.", "Wk 5-6: 3 × 6-8′ jog with 2′ walk."), b("Εβδ. 7-9: 20 → 30′ συνεχόμενο τρέξιμο = 5 km.", "Wk 7-9: 20 → 30′ continuous running = 5 km.")],
    name: j(" · ", SPORT.run, LEVEL_TXT.b, b("Από το μηδέν στα 5 km σε 9 εβδομάδες", "From zero to 5 km in 9 weeks")),
    intro: b("Για όσους δεν τρέχουν καθόλου: εναλλαγές περπατήματος και τροχάδην, τρεις φορές την εβδομάδα, μέχρι 30 λεπτά συνεχόμενο τρέξιμο.", "For complete non-runners: walk/jog intervals three times a week, building to 30 minutes of continuous running."),
    days: [1, 2, 3].map((n) => ({ title: fmt(b("Τρέξιμο {0}", "Run {0}"), n), items: [timed("Brisk Walking", 1, "5′", 0, { note: b("ζέσταμα", "warm-up") }), it("Walk/Jog Intervals", 8, null, 0, { duration: "2′30″", note: b("1′ τροχάδην + 1′30″ περπάτημα (εβδ. 1)", "1′ jog + 1′30″ walk (wk 1)") }), timed("Brisk Walking", 1, "5′", 0, { note: b("αποθεραπεία", "cool-down") })] })) }));
  for (const l of ["a", "e"]) {
    out.push(mk({ key: `cat-run-ultra-${l}`, l, weeks: 20, sport: SPORT.run,
      prog: [b("Εβδ. 1-8: βάση + ανηφόρες, διπλό μεγάλο το Σαββατοκύριακο από την εβδ. 6.", "Wk 1-8: base + hills, back-to-back long runs at weekends from wk 6."), b("Εβδ. 9-16: ειδικό έδαφος, υψομετρικά, εξοπλισμός και διατροφή αγώνα.", "Wk 9-16: race-specific terrain, elevation, gear and fuelling."), b("Εβδ. 17-20: κορύφωση και χαλάρωση 3 εβδομάδων.", "Wk 17-20: peak and a 3-week taper.")],
      name: j(" · ", SPORT.run, b("Ultra/ορεινό τρέξιμο (50 km+)", "Ultra/trail running (50 km+)"), LEVEL_TXT[l]),
      intro: b("Προετοιμασία για ορεινούς αγώνες και ultra: όγκος σε χρόνο, ανηφόρες, διαδοχικά μεγάλα τρεξίματα και δύναμη για κατηφόρες.", "Prep for trail and ultra races: volume by time, hills, back-to-back long runs and strength for downhills."),
      days: [runSession("hills", "m", l), runSession("easy", "m", l), runSession("tempo", "m", l), runSession("strength", "m", l),
        { title: b("Μεγάλο ορεινό Α", "Long trail A"), items: [timed("Trail Running/Walking", 1, l === "a" ? "2h30′" : "3h30′", 0, { load: Z.z2, note: b("περπάτα τις απότομες ανηφόρες, διατροφή κάθε 30′", "power-hike steep climbs, fuel every 30′") })] },
        { title: b("Μεγάλο ορεινό Β (κουρασμένα πόδια)", "Long trail B (tired legs)"), items: [timed("Trail Running/Walking", 1, l === "a" ? "1h30′" : "2h", 0, { load: Z.z2 }), it("Step-up", 3, perLeg(12), 60, { note: b("αργή κατάβαση για κατηφόρες", "slow lowering for downhills") })] }].slice(0, l === "a" ? 5 : 6) }));
  }
  return out;
}

// ---------------------------------------------------------------- ποδηλασία, κολύμβηση, κωπηλατική
function cycling() {
  const out = [];
  const B = "Outdoor Cycling", I = "Stationary Bike";
  const ftp = (p) => b(`${p} FTP`, `${p} FTP`);
  for (const l of ["b", "i", "a", "e"]) for (const type of ["road", "indoor"]) {
    const li = lvlIdx(l);
    const ex = type === "road" ? B : I;
    const days = [
      { title: b("Sweet spot", "Sweet spot"), items: [wu(ex, 15), it(ex, [2, 3, 3, 4][li], null, 300, { duration: ["10′", "12′", "15′", "20′"][li], load: ftp("@88-93%") }), cool(ex)] },
      { title: b("VO2max διαστήματα", "VO2max intervals"), items: [wu(ex, 15), it(ex, [4, 5, 6, 6][li], null, [240, 180, 180, 180][li], { duration: ["2′", "3′", "4′", "5′"][li], load: ftp("@106-120%") }), cool(ex)] },
      { title: b("Χαλαρή αερόβια", "Easy endurance"), items: [timed(ex, 1, ["45′", "60′", "75′", "90′"][li], 0, { load: ftp("@55-75%"), note: b("ζώνη 2, σταθερή περιστροφή 85-95 rpm", "zone 2, steady 85-95 rpm cadence") })] },
      { title: b("Μεγάλη βόλτα", "Long ride"), items: [timed(ex, 1, ["1h30′", "2h30′", "3h30′", "4h30′"][li], 0, { load: ftp("@60-75%"), note: b("φαγητό κάθε 30-45′ (60-90 g υδατάνθρακες/ώρα)", "eat every 30-45′ (60-90 g carbs/hour)") })] },
      { title: b("Ταχύτητα & νευρομυϊκή ισχύς", "Sprints & neuromuscular power"), items: [wu(ex, 20), it(ex, [4, 6, 8, 10][li], null, 240, { duration: "15″", load: b("μέγιστο σπριντ", "max sprint") }), it(ex, 3, null, 300, { duration: "5′", load: ftp("@95-100%") }), cool(ex)] },
      { title: b("Κατώφλι (over-unders)", "Threshold (over-unders)"), items: [wu(ex, 15), it(ex, [2, 3, 4, 4][li], null, 300, { duration: "9′", load: b("3′ @95% / 1′ @105% FTP εναλλάξ", "3′ @95% / 1′ @105% FTP alternating") }), cool(ex)] },
    ].slice(0, type === "road" ? [3, 4, 5, 6][li] : [3, 3, 4, 5][li]);
    if (type === "indoor") days.sort((a, b2) => (a.title.el === "Μεγάλη βόλτα") - (b2.title.el === "Μεγάλη βόλτα"));
    out.push(mk({ key: `cat-bike-${type}-${l}`, l, weeks: 10, sport: SPORT.bike,
      prog: [b("Εβδ. 1: τεστ FTP 20′ (FTP = 95% της μέσης ισχύος).", "Wk 1: 20′ FTP test (FTP = 95% of average power)."), b("Εβδ. 2-4 και 6-8: +1 διάστημα ή +10% χρόνος ανά εβδομάδα.", "Wk 2-4 and 6-8: +1 interval or +10% time per week."), b("Εβδ. 5 και 9: ελαφριά. Εβδ. 10: νέο τεστ FTP.", "Wk 5 and 9: light. Wk 10: new FTP test."), b("Χωρίς μετρητή ισχύος: 88-93% FTP ≈ RPE 7, 106-120% ≈ RPE 9.", "Without a power meter: 88-93% FTP ≈ RPE 7, 106-120% ≈ RPE 9.")],
      name: j(" · ", SPORT.bike, LEVEL_TXT[l], type === "road" ? b("Ποδηλασία δρόμου", "Road cycling") : b("Εσωτερική προπόνηση ισχύος (FTP)", "Indoor power training (FTP)")),
      intro: type === "road" ? b("Πρόγραμμα για ποδηλάτες δρόμου: αερόβια βάση με μεγάλες βόλτες και 2 ποιοτικές προπονήσεις (sweet spot, VO2max).", "Plan for road cyclists: aerobic base with long rides and 2 quality sessions (sweet spot, VO2max).")
        : b("Αποδοτική προπόνηση σε ποδήλατο γυμναστηρίου/trainer με ζώνες ισχύος: ιδανικό για χειμώνα ή περιορισμένο χρόνο.", "Efficient indoor bike/trainer training with power zones: ideal for winter or limited time."), days }));
  }
  return out;
}
function swimming() {
  const out = [];
  const W = "Swimming";
  for (const l of ["b", "i", "a", "e"]) for (const type of ["aerobic", "speed"]) {
    const li = lvlIdx(l);
    const sc = [1, 2, 3, 4][li];
    const d = (m) => `${m * sc} m`;
    const days = [
      { title: b("Τεχνική + αερόβια", "Technique + aerobic"), items: [it(W, 1, null, 0, { distance: d(200), note: b("ζέσταμα, εναλλαγή στυλ", "warm-up, mixed strokes") }), it(W, [4, 6, 8, 8][li], null, 20, { distance: "50 m", note: b("ασκήσεις τεχνικής (catch-up, πλευρικό κράτημα)", "technique drills (catch-up, side kick)") }), it(W, [3, 4, 5, 6][li], null, 30, { distance: d(100), load: Z.z2 }), it(W, 1, null, 0, { distance: "100 m", note: b("χαλαρά", "easy") })] },
      { title: type === "speed" ? b("Ταχύτητα", "Speed") : b("Κατώφλι", "Threshold"), items: [it(W, 1, null, 0, { distance: d(200), note: b("ζέσταμα", "warm-up") }),
        type === "speed" ? it(W, [6, 8, 10, 12][li], null, 45, { distance: "25 m", load: b("μέγιστη ταχύτητα", "max speed") }) : it(W, [4, 6, 8, 10][li], null, 15, { distance: "100 m", load: Z.t }),
        it(W, [2, 3, 4, 4][li], null, 30, { distance: d(50), load: type === "speed" ? Z.i : Z.t }), it(W, 1, null, 0, { distance: "200 m", note: b("χαλαρά", "easy") })] },
      { title: b("Συνεχόμενη αντοχή", "Continuous endurance"), items: [it(W, 1, null, 0, { distance: d(300), load: Z.z2 }), it(W, [2, 3, 3, 4][li], null, 30, { distance: d(200), load: Z.z2, note: b("με pull buoy ή πέδιλα το 2ο", "pull buoy or fins on the 2nd") }), it(W, 1, null, 0, { distance: "100 m", note: b("χαλαρά", "easy") })] },
      { title: b("Δύναμη στεριάς για κολυμβητές", "Dry-land strength for swimmers"), items: [...warmup("upper", "gym"), it("Lat Pulldown", 3, "8-10", 90), it("Push-up", 3, "10-15", 60), it("External Rotation (band)", 3, perSide(15), 45), it("Hollow Hold", 3, null, 30, { duration: "30″" }), it("Box Jump", 3, "4", 60, { note: b("για βουτιές/στροφές", "for starts/turns") })] },
      { title: b("Μικτή: όλα τα στυλ", "Mixed: all strokes"), items: [it(W, 1, null, 0, { distance: d(200), note: b("ζέσταμα", "warm-up") }), it(W, 4, null, 20, { distance: d(50), note: b("1 πεταλούδα, 1 ύπτιο, 1 πρόσθιο, 1 ελεύθερο", "1 fly, 1 back, 1 breast, 1 free") }), it(W, [2, 3, 4, 6][li], null, 30, { distance: d(100), load: Z.t, note: b("ατομική μικτή", "individual medley") })] },
    ].slice(0, [3, 3, 4, 5][li]);
    out.push(mk({ key: `cat-swim-${type}-${l}`, l, weeks: 8, sport: SPORT.swim,
      prog: [b("Εβδ. 1-2: όπως γράφεται.", "Wk 1-2: as written."), b("Εβδ. 3-6: +10% απόσταση ή μείωση διαλείμματος 5″ ανά εβδομάδα.", "Wk 3-6: +10% distance or 5″ less rest each week."), b("Εβδ. 7: ελαφριά. Εβδ. 8: χρονομέτρηση 400 m (αερόβια) ή 50 m (ταχύτητα).", "Wk 7: light. Wk 8: time trial 400 m (aerobic) or 50 m (speed).")],
      name: j(" · ", SPORT.swim, LEVEL_TXT[l], type === "speed" ? b("Ταχύτητα & αγώνες σπριντ", "Speed & sprint racing") : b("Τεχνική & αερόβια αντοχή", "Technique & aerobic endurance")),
      intro: type === "speed" ? b("Για κολυμβητές που αγωνίζονται σε 50-100 m: ταχύτητα, βουτιές/στροφές και δύναμη στεριάς.", "For swimmers racing 50-100 m: speed, starts/turns and dry-land strength.")
        : b("Βελτίωση τεχνικής και αερόβιας αντοχής σε πισίνα 25/50 m, για fitness ή αγώνες μεγάλων αποστάσεων.", "Improve technique and aerobic endurance in a 25/50 m pool, for fitness or distance racing."), days }));
  }
  return out;
}
function triathlon() {
  const out = [];
  const races = { sprint: b("Sprint (750 m / 20 km / 5 km)", "Sprint (750 m / 20 km / 5 km)"), olympic: b("Ολυμπιακή απόσταση (1,5 / 40 / 10 km)", "Olympic distance (1.5 / 40 / 10 km)"), half: b("Μισό Ironman (1,9 / 90 / 21,1 km)", "Half distance (1.9 / 90 / 21.1 km)"), full: b("Πλήρης απόσταση (3,8 / 180 / 42,2 km)", "Full distance (3.8 / 180 / 42.2 km)") };
  const cfg = [["sprint", "b"], ["sprint", "i"], ["olympic", "i"], ["olympic", "a"], ["half", "a"], ["half", "e"], ["full", "a"], ["full", "e"]];
  for (const [rk, l] of cfg) {
    const li = lvlIdx(l);
    const f = { sprint: 1, olympic: 1.5, half: 2.2, full: 3 }[rk];
    const lf = [0.85, 0.95, 1, 1.15][li];
    const m = (x) => mins(Math.round(x * f * lf / 5) * 5);
    const days = [
      { title: b("Κολύμβηση: τεχνική + διαστήματα", "Swim: technique + intervals"), items: [it("Swimming", 1, null, 0, { distance: "300 m", note: b("ζέσταμα", "warm-up") }), it("Swimming", [6, 8, 10, 12][li], null, [20, 20, 15, 10][li], { distance: "100 m", load: Z.t }), it("Swimming", 1, null, 0, { distance: "200 m", note: b("χαλαρά", "easy") })] },
      { title: b("Ποδήλατο: διαστήματα", "Bike: intervals"), items: [wu("Outdoor Cycling", 15), it("Outdoor Cycling", [2, 3, 3, 4][li], null, 300, { duration: m(8), load: li === 3 ? b("@93-98% FTP", "@93-98% FTP") : b("@90-95% FTP", "@90-95% FTP") }), cool("Outdoor Cycling")] },
      { title: b("Τρέξιμο: κατώφλι", "Run: threshold"), items: [wu("Outdoor Run", 10), it("Outdoor Run", [2, 3, 3, 4][li], null, 90, { duration: m(6), load: Z.t }), cool("Outdoor Run")] },
      { title: b("Brick: ποδήλατο → τρέξιμο", "Brick: bike → run"), items: [timed("Outdoor Cycling", 1, m(40), 0, { load: Z.rp }), timed("Outdoor Run", 1, m(15), 0, { load: Z.rp, note: b("αμέσως μετά το ποδήλατο (εξάσκηση αλλαγής)", "straight off the bike (transition practice)") })] },
      { title: b("Μεγάλη βόλτα", "Long ride"), items: [timed("Outdoor Cycling", 1, m(75), 0, { load: Z.z2 })] },
      { title: b("Μεγάλο τρέξιμο", "Long run"), items: [timed("Outdoor Run", 1, m(40), 0, { load: Z.z2 })] },
      { title: b("Κολύμβηση αντοχής (ανοιχτή θάλασσα αν γίνεται)", "Endurance swim (open water if possible)"), items: [it("Swimming", 1, null, 0, { distance: `${Math.round(750 * f / 100) * 100} m`, load: Z.z2, note: b("εξάσκηση πλοήγησης (sighting) κάθε 6-8 απλωτές", "practise sighting every 6-8 strokes") })] },
    ].slice(0, [5, 6, 7, 7][li]);
    out.push(mk({ key: `cat-tri-${rk}-${l}`, l, weeks: { sprint: 10, olympic: 12, half: 16, full: 20 }[rk], sport: SPORT.tri,
      prog: [b("Κύκλοι 3+1: τρεις εβδομάδες αύξησης (+8-10%) και μία ελαφριά.", "3+1 cycles: three building weeks (+8-10%) and one light week."), b("Δεύτερο μισό: brick κάθε εβδομάδα και προσομοίωση αγώνα ανά 3 εβδομάδες.", "Second half: a brick every week and a race simulation every 3 weeks."), b("Χαλάρωση: 1 (sprint) έως 3 (πλήρης) εβδομάδες.", "Taper: 1 (sprint) to 3 (full) weeks.")],
      name: j(" · ", SPORT.tri, races[rk], LEVEL_TXT[l]),
      intro: b("Ισορροπημένη προετοιμασία στα τρία αθλήματα με εβδομαδιαίο brick (ποδήλατο-τρέξιμο) και μεγάλες συνεδρίες το Σαββατοκύριακο.", "Balanced prep across the three sports with a weekly brick (bike-run) and long sessions at the weekend."), days }));
  }
  return out;
}
function rowingHybrid() {
  const out = [];
  for (const l of ["b", "i", "a", "e"]) {
    const li = lvlIdx(l);
    const R = "Rowing Machine";
    out.push(mk({ key: `cat-row-2k-${l}`, l, weeks: 8, sport: SPORT.row,
      prog: [b("Εβδ. 1: τεστ 2.000 m για αφετηρία (split/500 m).", "Wk 1: 2,000 m test for a baseline (split/500 m)."), b("Εβδ. 2-7: διαστήματα στον ρυθμό στόχου, -1″/500 m κάθε 2 εβδομάδες.", "Wk 2-7: intervals at goal pace, -1″/500 m every 2 weeks."), b("Εβδ. 8: νέο τεστ 2.000 m.", "Wk 8: new 2,000 m test.")],
      name: j(" · ", SPORT.row, LEVEL_TXT[l], b("Κωπηλατική: βελτίωση 2.000 m", "Rowing machine: improve your 2,000 m")),
      intro: b("Το «σκληρό» τεστ των 2.000 m στην κωπηλατική: αερόβια βάση με χαμηλό ρυθμό κουπιάς (18-22) και διαστήματα σε ρυθμό αγώνα.", "The tough 2,000 m erg test: aerobic base at low stroke rate (18-22) and intervals at race pace."),
      days: [{ title: b("Αερόβια σταθερή", "Steady aerobic"), items: [timed(R, 1, ["20′", "30′", "40′", "60′"][li], 0, { load: b("ζώνη 2, 18-20 κουπιές/λεπτό", "zone 2, 18-20 strokes/min") })] },
        { title: b("Διαστήματα 500 m", "500 m intervals"), items: [wu(R, 10), it(R, [4, 5, 6, 8][li], null, 120, { distance: "500 m", load: b("ρυθμός στόχου 2.000 m", "2,000 m goal pace") }), cool(R)] },
        { title: b("Κατώφλι + δύναμη", "Threshold + strength"), items: [wu(R, 10), it(R, [2, 3, 3, 4][li], null, 180, { duration: "8′", load: Z.t }), it("Deadlift", 3, "5", 150, { load: "RIR 2" }), it("Barbell Row", 3, "8", 90, { load: "RIR 2" }), timed("Plank", 3, "45″", 30)] },
        { title: b("Μεγάλη αερόβια", "Long aerobic"), items: [timed(R, 1, ["30′", "45′", "60′", "75′"][li], 0, { load: Z.z2 })] }].slice(0, [3, 3, 4, 4][li]) }));
  }
  const stations = [["Ski Erg", { distance: "1000 m" }], ["Sled Push", { distance: "50 m" }], ["Sled Pull", { distance: "50 m" }], ["Burpee", { reps: "20", note: b("burpee broad jumps αν γίνεται", "burpee broad jumps if possible") }], ["Rowing Machine", { distance: "1000 m" }], ["Farmer's Walk", { distance: "200 m" }], ["Walking Lunge", { reps: perLeg(25) }], ["Wall Ball", { reps: "50" }]];
  for (const l of ["b", "i", "a", "e"]) for (const dpw of [3, 5]) {
    const li = lvlIdx(l);
    const k = [0.4, 0.6, 0.8, 1][li];
    const st = (i) => { const [ex, o] = stations[i]; const dist = o.distance ? `${Math.round(parseInt(o.distance) * k / 10) * 10} m` : null; return it(ex, 1, o.reps ? (typeof o.reps === "string" ? String(Math.round(+o.reps * k)) : o.reps) : null, 0, { distance: dist, note: o.note, ss: "A" }); };
    const days = [
      { title: b("Τρέξιμο σε κόπωση + σταθμοί", "Compromised running + stations"), items: [...warmup("run", "gym"), ...[0, 1, 2, 3].flatMap((i) => [it("Treadmill Run", 1, null, 0, { distance: `${Math.round(1000 * k / 100) * 100} m`, load: Z.rp, ss: "A" }), st(i)])] },
      { title: b("Δύναμη για υβριδικούς αγώνες", "Strength for hybrid racing"), items: [...warmup("full", "gym"), it("Back Squat", 4, "5", 150, { load: "RIR 2" }), it("Trap Bar Deadlift", 3, "5", 150, { load: "RIR 2" }), it("Walking Lunge", 3, perLeg(12), 90), it("Sled Push", 4, null, 90, { distance: "20 m", load: b("βαρύ", "heavy") }), it("Pull-up", 3, "6-10", 90)] },
      { title: b("Διαλειμματικό τρέξιμο 1 km", "1 km run repeats"), items: [...warmup("run", "gym"), it("Treadmill Run", [3, 4, 6, 8][li], null, 90, { distance: "1000 m", load: Z.t })] },
      { title: b("Σταθμοί 2ο μισό + τρέξιμο", "Second-half stations + running"), items: [...warmup("full", "gym"), ...[4, 5, 6, 7].flatMap((i) => [it("Treadmill Run", 1, null, 0, { distance: `${Math.round(1000 * k / 100) * 100} m`, load: Z.rp, ss: "A" }), st(i)])] },
      { title: b("Αερόβια βάση", "Aerobic base"), items: [easy("Outdoor Run", [30, 40, 50, 60][li]), timed("Ski Erg", 1, "10′", 0, { load: Z.z2 })] },
    ].slice(0, dpw);
    out.push(mk({ key: `cat-hybrid-${dpw}d-${l}`, l, weeks: 10, sport: SPORT.hybrid,
      prog: [b("Εβδ. 1-3: τεχνική σταθμών με 60% των αποστάσεων.", "Wk 1-3: station technique at 60% of race distances."), b("Εβδ. 4-8: +10% απόσταση/βάρος, σταθερός ρυθμός τρεξίματος.", "Wk 4-8: +10% distance/load, steady running pace."), b("Εβδ. 9: προσομοίωση αγώνα. Εβδ. 10: χαλάρωση.", "Wk 9: race simulation. Wk 10: taper.")],
      name: j(" · ", SPORT.hybrid, LEVEL_TXT[l], fmt(b("{0} ημέρες", "{0} days"), dpw)),
      intro: b("Για αγώνες που συνδυάζουν 8 × 1 km τρέξιμο με σταθμούς (ski, έλκηθρο, burpees, κωπηλατική, μεταφορές, lunges, wall balls): τρέξιμο σε κόπωση και δύναμη-αντοχή.", "For races combining 8 × 1 km runs with stations (ski, sled, burpees, row, carries, lunges, wall balls): running under fatigue and strength endurance."), days }));
  }
  return out;
}

// ---------------------------------------------------------------- δύναμη για αθλητές αντοχής
function enduranceStrength() {
  const out = [];
  const S = (pool, role, k = 0) => [pool, role, k];
  const focus = {
    run: { name: SPORT.run, slots: [S("lunge", "acc"), S("hinge", "acc"), S("calf", "calf"), S("coreAntiRot", "core")], plyo: ["Pogo Hops", "Single-Leg Lateral Hop"] },
    bike: { name: SPORT.bike, slots: [S("squat", "acc"), S("lunge", "acc"), S("hinge", "acc", 1), S("coreAntiExt", "core")], plyo: ["Box Jump", "Jump Squat"] },
    swim: { name: SPORT.swim, slots: [S("vpull", "acc"), S("hpull", "acc"), S("rear", "iso"), S("coreAntiExt", "core")], plyo: ["Medicine Ball Slam", "Box Jump"] },
    tri: { name: SPORT.tri, slots: [S("lunge", "acc"), S("vpull", "acc"), S("hinge", "acc"), S("coreAntiRot", "core")], plyo: ["Pogo Hops", "Medicine Ball Slam"] },
  };
  for (const [fk, f] of Object.entries(focus)) for (const l of ["i", "a"]) for (const phase of ["off", "in"]) {
    const used = new Set();
    const heavy = (ex) => it(ex, l === "i" ? 3 : 4, "4-6", 150, { load: "RIR 2-3", note: b("βαριά αλλά χωρίς αποτυχία", "heavy but never to failure") });
    const main = { run: ["Trap Bar Deadlift", "Bulgarian Split Squat"], bike: ["Back Squat", "Romanian Deadlift"], swim: ["Pull-up", "Dumbbell Bench Press"], tri: ["Trap Bar Deadlift", "Pull-up"] }[fk];
    const dA = { title: b("Δύναμη Α", "Strength A"), items: [...warmup("full", "gym"), it(f.plyo[0], 3, "5", 60), heavy(main[0]), ...day("", f.slots.slice(0, 3), { ctx: "gym", l, rx: rxA(l), used }).items] };
    const dB = { title: b("Δύναμη Β", "Strength B"), items: [...warmup("full", "gym"), it(f.plyo[1], 3, "5", 60), heavy(main[1]), ...day("", [f.slots[1], f.slots[3], S("hpush", "acc")], { ctx: "gym", l, rx: rxA(l), used }).items] };
    const dC = { title: b("Κορμός & πρόληψη τραυματισμών", "Core & injury prevention"), items: [...warmup("full", "gym"), ...day("", [S("coreAntiExt", "core", 1), S("coreAntiRot", "core", 2), S("abd", "iso"), S("adductor", "iso")], { ctx: "gym", l, rx: rxA(l), used }).items, it("Single-leg Stand", 3, null, 30, { duration: "30″", note: b("μάτια κλειστά αν είναι εύκολο", "eyes closed if easy") })] };
    const days = phase === "off" ? (l === "i" ? [dA, dB] : [dA, dB, dC]) : (l === "i" ? [dA] : [dA, dC]);
    if (phase === "in") days.forEach((d) => d.items.forEach((x) => { if (x.sets > 2 && !/ζέσταμα/.test(x.note?.el ?? "")) x.sets = 2; }));
    out.push(mk({ key: `cat-endstr-${fk}-${phase}-${l}`, l, weeks: phase === "off" ? 12 : 16, sport: f.name, goal: GOAL.ath,
      prog: phase === "off" ? [b("Εβδ. 1-4: τεχνική, 3 × 8.", "Wk 1-4: technique, 3 × 8."), b("Εβδ. 5-12: βαριά 4-6, πλειομετρικά +1 σετ/2 εβδ.", "Wk 5-12: heavy 4-6s, plyometrics +1 set every 2 wk.")] : [b("Διατήρηση: ίδια βάρη, 2 σετ, μακριά (48 ώρες) από ποιοτικές προπονήσεις και αγώνες.", "Maintenance: same loads, 2 sets, well away (48 hours) from key sessions and races.")],
      name: j(" · ", b("Δύναμη για αθλητές αντοχής", "Strength for endurance athletes"), f.name, LEVEL_TXT[l], phase === "off" ? b("εκτός αγωνιστικής περιόδου", "off-season") : b("αγωνιστική περίοδος", "in-season")),
      intro: b("Βαριά δύναμη και πλειομετρικά βελτιώνουν την οικονομία κίνησης και μειώνουν τους τραυματισμούς χωρίς να «φουσκώνουν». Κάνε τα την ίδια μέρα με χαλαρή αερόβια ή χωριστά από τις ποιοτικές.", "Heavy strength and plyometrics improve movement economy and cut injuries without adding bulk. Pair them with easy aerobic days, away from key sessions."), days }));
  }
  return out;
}

export function endurance() {
  return [...running(), ...cycling(), ...swimming(), ...triathlon(), ...rowingHybrid(), ...enduranceStrength()];
}
