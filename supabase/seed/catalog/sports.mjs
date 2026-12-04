// Αθλητική απόδοση: 34 αθλήματα × 4 φάσεις σεζόν × 4 επίπεδα, γενική ισχύς/ταχύτητα, νεαροί αθλητές.
import { b, j, fmt, lvlIdx, LEVEL_TXT, GOAL, day, program, describe, it, timed, warmup, perLeg, perSide, RPE_NOTE, YOUTH, adapt } from "./lib.mjs";

const S = (pool, role, k = 0, o = {}) => [pool, role, k, o];

// ---------------------------------------------------------------- αθλήματα
// Για κάθε άθλημα: βασικές ασκήσεις [γόνατο, ισχίο, ώθηση, έλξη], 3 ειδικές ασκήσεις ισχύος, 3 ασκήσεις πρόληψης,
// και η ειδική φυσική κατάσταση (cond) με παραμέτρους του αθλήματος.
// cond: ["rsa", απόσταση, επαναλήψεις, διάλειμμα″] | ["shuttle", άσκηση, δουλειά″, ανάπαυση″] | ["rounds", λεπτά γύρου, ανάπαυση″, ασκήσεις]
//       ["intervals", άσκηση, διάρκεια, ανάπαυση″] | ["max", απόσταση] | ["swim", απόσταση, ανάπαυση″] | ["mixed", άσκηση]
const SP = (key, el, en, focusEl, focusEn, mains, spec, prev, cond, base = "Outdoor Run") => ({ key, el, en, focusEl, focusEn, mains, spec, prev, cond, base });
const SPORTS = [
  SP("football", "Ποδόσφαιρο", "Football", "Πρόληψη θλάσεων οπίσθιων και βουβωνικού, επιταχύνσεις και αλλαγές κατεύθυνσης.", "Hamstring and groin strain prevention, accelerations and changes of direction.",
    ["Back Squat", "Trap Bar Deadlift", "Dumbbell Bench Press", "Chin-up"], ["Lateral Bound", "Sled Push", "Broad Jump"], ["Nordic Hamstring Curl", "Copenhagen Plank", "Single-leg Calf Raise"], ["rsa", "30 m", 6, 20]),
  SP("goalkeeper", "Ποδόσφαιρο (τερματοφύλακας)", "Football (goalkeeper)", "Εκρηκτικότητα σε πλάγιες βουτιές, κάθετο άλμα, προστασία ώμων και καρπών.", "Explosive lateral dives, vertical jump, shoulder and wrist protection.",
    ["Front Squat", "Hip Thrust", "Push Press", "Pull-up"], ["Lateral Box Jump", "Medicine Ball Scoop Throw", "Skater Jump"], ["External Rotation (band)", "Wrist Mobility", "Copenhagen Plank"], ["shuttle", "Lateral Shuffle", 6, 40]),
  SP("futsal", "Futsal", "Futsal", "Πολύ συχνές επιταχύνσεις/επιβραδύνσεις σε μικρό χώρο, βουβωνικός και αστράγαλοι.", "Very frequent accelerations/decelerations in tight space, groin and ankles.",
    ["Front Squat", "Romanian Deadlift", "Push-up", "Inverted Row"], ["Skater Jump", "Lateral Shuffle", "Agility Ladder Drills"], ["Copenhagen Plank", "Ankle 4-way (band)", "Nordic Hamstring Curl"], ["shuttle", "Cone Shuttle Run", 10, 20]),
  SP("basketball", "Μπάσκετ", "Basketball", "Κάθετο άλμα, προσγειώσεις, προστασία αστραγάλων και γονάτων, επαναλαμβανόμενα σπριντ.", "Vertical jump, landings, ankle and knee protection, repeated sprints.",
    ["Back Squat", "Trap Bar Deadlift", "Incline Dumbbell Press", "Pull-up"], ["Box Jump", "Hurdle Hops", "Single-leg Box Jump"], ["Tibialis Raise", "Star Excursion Balance", "Single-leg Calf Raise"], ["rsa", "28 m", 4, 30]),
  SP("volleyball", "Βόλεϊ", "Volleyball", "Κάθετο άλμα, προσγειώσεις, υγεία ώμου για καρφί και σερβίς.", "Vertical jump, landings, shoulder health for spiking and serving.",
    ["Front Squat", "Trap Bar Deadlift", "Landmine Press", "Chest-supported Row"], ["Depth Jump", "Standing Two-Arm Overhead Throw", "Tuck Jump"], ["External Rotation (band)", "Spanish Squat", "Y-T-W Raise"], ["shuttle", "Box Jump", 20, 40]),
  SP("beachvolley", "Beach volley", "Beach volleyball", "Άλματα σε άμμο, αντοχή σε ζέστη, ώμοι και κορμός.", "Jumping in sand, heat endurance, shoulders and trunk.",
    ["Back Squat", "Romanian Deadlift", "Landmine Press", "Face Pull"], ["Jump Squat", "Medicine Ball Slam", "Lateral Bound"], ["External Rotation (band)", "Arch Doming (Short Foot)", "Tibialis Raise"], ["intervals", "Outdoor Run", "30″", 60]),
  SP("handball", "Χάντμπολ", "Handball", "Ρίψη (ώμος + περιστροφή κορμού), επαφή, άλματα και σπριντ.", "Throwing (shoulder + trunk rotation), contact, jumps and sprints.",
    ["Back Squat", "Deadlift", "Barbell Bench Press", "Pull-up"], ["Medicine Ball Rotational Throw", "Split Jump", "Standing Two-Arm Overhead Throw"], ["External Rotation (band)", "Nordic Hamstring Curl", "Copenhagen Plank"], ["rsa", "20 m", 6, 25]),
  SP("waterpolo", "Υδατοσφαίριση", "Water polo", "Ισχυρό πάνω σώμα, ρίψη, κορμός και προσαγωγοί για το «ποδήλατο».", "Strong upper body, throwing, trunk and adductors for the eggbeater kick.",
    ["Front Squat", "Hip Thrust", "Barbell Bench Press", "Pull-up"], ["Medicine Ball Rotational Throw", "Standing Two-Arm Overhead Throw", "Hip Adduction Machine"], ["External Rotation (band)", "Copenhagen Plank", "Face Pull"], ["swim", "25 m", 20], "Swimming"),
  SP("rugby", "Ράγκμπι", "Rugby", "Μάζα και δύναμη για επαφές, αυχένας, επαναλαμβανόμενα σπριντ.", "Mass and strength for contact, neck, repeated sprints.",
    ["Back Squat", "Deadlift", "Barbell Bench Press", "Barbell Row"], ["Sled Push", "Farmer's Walk", "Medicine Ball Scoop Throw"], ["Neck Isometrics", "Nordic Hamstring Curl", "Copenhagen Plank"], ["rsa", "40 m", 5, 25]),
  SP("tennis", "Τένις", "Tennis", "Περιστροφική ισχύς, πλάγιες μετακινήσεις, υγεία ώμου και αγκώνα.", "Rotational power, lateral movement, shoulder and elbow health.",
    ["Front Squat", "Romanian Deadlift", "Landmine Press", "One-arm Dumbbell Row"], ["Medicine Ball Rotational Throw", "Lateral Bound", "Woodchopper"], ["External Rotation (band)", "Reverse Wrist Curl", "Copenhagen Plank"], ["shuttle", "Lateral Shuffle", 20, 25]),
  SP("padel", "Πάντελ", "Padel", "Γρήγορα πόδια, περιστροφή, υγεία ώμου/αγκώνα και γάμπας.", "Quick feet, rotation, shoulder/elbow and calf health.",
    ["Back Squat", "Hip Thrust", "Push-up", "Seated Cable Row"], ["Medicine Ball Rotational Throw", "Skater Jump", "Landmine 180's"], ["Reverse Wrist Curl", "Single-leg Calf Raise", "External Rotation (band)"], ["shuttle", "Lateral Shuffle", 15, 25]),
  SP("tabletennis", "Επιτραπέζια αντισφαίριση", "Table tennis", "Αντίδραση, πλάγια μετακίνηση σε χαμηλή στάση, περιστροφή κορμού.", "Reaction, low-stance lateral footwork, trunk rotation.",
    ["Split Squat", "Romanian Deadlift", "Dumbbell Bench Press", "Face Pull"], ["Lateral Shuffle", "Medicine Ball Rotational Throw", "Agility Ladder Drills"], ["Wrist Curl", "Open Book", "Pallof Press"], ["shuttle", "Agility Ladder Drills", 10, 20]),
  SP("badminton", "Μπάντμιντον", "Badminton", "Εκρηκτικά πλάγια/διαγώνια βήματα, άλματα και ώμος.", "Explosive lateral/diagonal lunges, jumps and shoulder.",
    ["Front Squat", "Romanian Deadlift", "Landmine Press", "Pull-up"], ["Split Jump", "Lateral Bound", "Standing Two-Arm Overhead Throw"], ["Single-leg Calf Raise", "External Rotation (band)", "Ankle 4-way (band)"], ["shuttle", "Cone Shuttle Run", 20, 20]),
  SP("squash", "Σκουός", "Squash", "Επαναλαμβανόμενες εκρήξεις, βαθιές προβολές, αερόβια αντοχή.", "Repeated bursts, deep lunges, aerobic endurance.",
    ["Bulgarian Split Squat", "Trap Bar Deadlift", "Push-up", "Seated Cable Row"], ["Walking Lunge", "Skater Jump", "Medicine Ball Rotational Throw"], ["Copenhagen Plank", "Pallof Press", "Hip 90/90"], ["shuttle", "Cone Shuttle Run", 45, 15]),
  SP("boxing", "Πυγμαχία", "Boxing", "Ισχύς χτυπήματος από τα πόδια στο χέρι, αντοχή γύρων, αυχένας.", "Punching power from legs to fist, round endurance, neck.",
    ["Front Squat", "Trap Bar Deadlift", "Landmine Press", "Pull-up"], ["Medicine Ball Rotational Throw", "Plyo Push-up", "Medicine Ball Chest Pass"], ["Neck Isometrics", "External Rotation (band)", "Chin Tuck"], ["rounds", 3, 60, ["Shadow Boxing", "Battle Rope Waves"]]),
  SP("kickboxing", "Kickboxing / Muay Thai", "Kickboxing / Muay Thai", "Ισχύς λακτισμάτων, κινητικότητα ισχίων, κλιντς, αντοχή γύρων.", "Kicking power, hip mobility, clinch, round endurance.",
    ["Back Squat", "Romanian Deadlift", "Landmine Press", "Barbell Row"], ["Lateral Bound", "Medicine Ball Rotational Throw", "Single-leg Box Jump"], ["Neck Isometrics", "Copenhagen Plank", "Pigeon Stretch"], ["rounds", 3, 60, ["Shadow Boxing", "Skater Jump"]]),
  SP("mma", "MMA", "MMA", "Συνδυασμός όρθιας μάχης και εδάφους: δύναμη, λαβή, αυχένας, αντοχή 3-5 γύρων.", "Striking and grappling: strength, grip, neck, 3-5 round endurance.",
    ["Front Squat", "Deadlift", "Barbell Bench Press", "Pull-up"], ["Sled Push", "Medicine Ball Slam", "Turkish Get-up"], ["Neck Isometrics", "Farmer's Walk", "Dead Hang"], ["rounds", 5, 60, ["Burpee", "Shadow Boxing", "Sled Push"]]),
  SP("wrestling", "Πάλη", "Wrestling", "Δύναμη έλξης, «γέφυρα» αυχένα, εκρηκτικά πιασίματα ποδιών.", "Pulling strength, neck bridging, explosive leg attacks.",
    ["Zercher Squats", "Deadlift", "Overhead Press", "Barbell Row"], ["Sled Pull", "Rope Climb", "Medicine Ball Scoop Throw"], ["Neck Isometrics", "Dead Hang", "Copenhagen Plank"], ["rounds", 2, 30, ["Burpee", "Sled Pull"]]),
  SP("judo", "Τζούντο", "Judo", "Λαβή στο κιμονό, έλξεις, περιστροφή για ρίψεις.", "Gi grip, pulling, rotation for throws.",
    ["Back Squat", "Romanian Deadlift", "Dumbbell Bench Press", "Pull-up"], ["Rope Climb", "Landmine 180's", "Medicine Ball Rotational Throw"], ["Neck Isometrics", "Dead Hang", "External Rotation (band)"], ["rounds", 4, 60, ["Battle Rope Waves", "Burpee"]]),
  SP("bjj", "Βραζιλιάνικο ζίου-ζίτσου", "Brazilian jiu-jitsu", "Ισομετρική δύναμη, λαβή, κινητικότητα ισχίων, αντοχή.", "Isometric strength, grip, hip mobility, endurance.",
    ["Front Squat", "Hip Thrust", "Dumbbell Floor Press", "Pull-up"], ["Turkish Get-up", "Kettlebell Swing", "Bear Crawl"], ["Neck Isometrics", "Farmer's Walk", "Hip 90/90"], ["rounds", 5, 60, ["Bear Crawl", "Kettlebell Swing"]]),
  SP("karate", "Καράτε / Ταεκβοντό", "Karate / Taekwondo", "Ταχύτητα λακτισμάτων, ευλυγισία, ισορροπία σε ένα πόδι.", "Kick speed, flexibility, single-leg balance.",
    ["Bulgarian Split Squat", "Single-leg Romanian Deadlift", "Push-up", "Inverted Row"], ["Tuck Jump", "Lateral Bound", "Medicine Ball Rotational Throw"], ["Pigeon Stretch", "Single-leg Stand", "Ankle 4-way (band)"], ["rounds", 2, 60, ["Shadow Boxing", "Split Jump"]]),
  SP("fencing", "Ξιφασκία", "Fencing", "Εκρηκτικές προβολές, ασυμμετρία (ενίσχυση της μη κυρίαρχης πλευράς), αντίδραση.", "Explosive lunges, asymmetry (strengthen the non-dominant side), reaction.",
    ["Split Squat", "Romanian Deadlift", "Dumbbell Bench Press", "One-arm Dumbbell Row"], ["Forward Lunge", "Broad Jump", "Lateral Shuffle"], ["Copenhagen Plank", "External Rotation (band)", "Single-leg Romanian Deadlift"], ["shuttle", "Lateral Shuffle", 10, 20]),
  SP("sprint", "Στίβος: σπριντ (100-400 m)", "Athletics: sprints (100-400 m)", "Μέγιστη ταχύτητα, επιτάχυνση, οπίσθιοι μηριαίοι, ισχύς.", "Maximal speed, acceleration, hamstrings, power.",
    ["Back Squat", "Hip Thrust", "Push Press", "Pull-up"], ["Sled Push", "Broad Jump", "A-skip"], ["Nordic Hamstring Curl", "Single-leg Calf Raise", "Copenhagen Plank"], ["max", "30-60 m"]),
  SP("middle", "Στίβος: μεσαίες αποστάσεις (800-1500 m)", "Athletics: middle distance (800-1500 m)", "Αερόβια και αναερόβια ικανότητα, οικονομία τρεξίματος, γάμπες.", "Aerobic and anaerobic capacity, running economy, calves.",
    ["Bulgarian Split Squat", "Romanian Deadlift", "Push-up", "Inverted Row"], ["Pogo Hops", "Step-up", "A-skip"], ["Single-leg Calf Raise", "Tibialis Raise", "Side Plank"], ["intervals", "Outdoor Run", "400 m", 90]),
  SP("jumps", "Στίβος: άλματα", "Athletics: jumps", "Αντιδραστική δύναμη, ταχύτητα φόρας, προσγειώσεις.", "Reactive strength, approach speed, landings.",
    ["Front Squat", "Trap Bar Deadlift", "Push Press", "Pull-up"], ["Depth Jump", "Single-leg Box Jump", "Hurdle Hops"], ["Spanish Squat", "Single-leg Calf Raise", "Nordic Hamstring Curl"], ["max", "20-40 m"]),
  SP("throws", "Στίβος: ρίψεις", "Athletics: throws", "Μέγιστη δύναμη και ισχύς, περιστροφή, ολυμπιακές άρσεις.", "Maximal strength and power, rotation, Olympic lifts.",
    ["Back Squat", "Deadlift", "Incline Barbell Bench Press", "Barbell Row"], ["Medicine Ball Rotational Throw", "Backward Medicine Ball Throw", "Push Press"], ["External Rotation (band)", "Pallof Press", "Face Pull"], ["max", "10-30 m"]),
  SP("swimcomp", "Κολύμβηση (αγωνιστική)", "Competitive swimming", "Δύναμη έλξης, υγεία ώμου, βουτιές και στροφές, κορμός.", "Pulling strength, shoulder health, starts and turns, trunk.",
    ["Front Squat", "Trap Bar Deadlift", "Dumbbell Bench Press", "Pull-up"], ["Box Jump", "Medicine Ball Slam", "Straight-arm Pulldown"], ["External Rotation (band)", "Y-T-W Raise", "Hollow Hold"], ["swim", "50 m", 30], "Swimming"),
  SP("rowing", "Κωπηλασία / κανόε-καγιάκ", "Rowing / canoe-kayak", "Δύναμη πλάτης και ποδιών, αερόβια ισχύς, μέση.", "Back and leg strength, aerobic power, lower back.",
    ["Front Squat", "Deadlift", "Dumbbell Bench Press", "Pendlay Row"], ["Kettlebell Swing", "Seated Cable Row", "Medicine Ball Slam"], ["Back Extension", "Side Plank", "Dead Bug"], ["intervals", "Rowing Machine", "500 m", 120], "Rowing Machine"),
  SP("golf", "Γκολφ", "Golf", "Ταχύτητα περιστροφής, κινητικότητα θωρακικής/ισχίων, προστασία μέσης.", "Rotational speed, thoracic/hip mobility, lower-back protection.",
    ["Goblet Squat", "Romanian Deadlift", "Push-up", "One-arm Dumbbell Row"], ["Medicine Ball Rotational Throw", "Landmine 180's", "Woodchopper"], ["Open Book", "Hip 90/90", "Pallof Press"], ["mixed", "Incline Treadmill Walk"], "Brisk Walking"),
  SP("climbing", "Αναρρίχηση", "Climbing", "Δύναμη δαχτύλων και έλξης, ανταγωνιστές ώμων, σχέση δύναμης-βάρους.", "Finger and pulling strength, shoulder antagonists, strength-to-weight.",
    ["Bulgarian Split Squat", "Romanian Deadlift", "Push-up", "Pull-up"], ["Hangboard Hang", "Tuck Front Lever", "Hanging Leg Raise"], ["External Rotation (band)", "Reverse Wrist Curl", "Face Pull"], ["mixed", "Dead Hang"], "Air Bike"),
  SP("ski", "Σκι / snowboard", "Skiing / snowboarding", "Έκκεντρη δύναμη τετρακεφάλων, ισορροπία, προστασία γονάτων.", "Eccentric quad strength, balance, knee protection.",
    ["Back Squat", "Romanian Deadlift", "Push-up", "Seated Cable Row"], ["Skater Jump", "Wall Sit", "Lateral Bound"], ["Nordic Hamstring Curl", "Star Excursion Balance", "BOSU Squat"], ["intervals", "Skater Jump", "45″", 45], "Stationary Bike"),
  SP("dance", "Χορός", "Dance", "Άλματα, ισορροπία, ευλυγισία, δύναμη ποδοκνημικής.", "Jumps, balance, flexibility, foot and ankle strength.",
    ["Split Squat", "Single-leg Romanian Deadlift", "Push-up", "Inverted Row"], ["Tuck Jump", "Pogo Hops", "Single-leg Calf Raise"], ["Arch Doming (Short Foot)", "Star Excursion Balance", "Hip 90/90"], ["intervals", "Jump Rope", "3′", 60], "Elliptical"),
  SP("gymnastics", "Ενόργανη / ρυθμική γυμναστική", "Artistic / rhythmic gymnastics", "Σχετική δύναμη, κορμός, καρποί, προσγειώσεις.", "Relative strength, trunk, wrists, landings.",
    ["Pistol Squat", "Romanian Deadlift", "Handstand Push-up", "Pull-up"], ["L-sit", "Wall Handstand Hold", "Depth Jump"], ["Wrist Mobility", "Reverse Wrist Curl", "Copenhagen Plank"], ["max", "20 m"], "Jump Rope"),
  SP("sailing", "Ιστιοπλοΐα / σέρφινγκ", "Sailing / surfing", "Ισομετρική αντοχή κορμού και ποδιών, λαβή, ισορροπία.", "Isometric trunk and leg endurance, grip, balance.",
    ["Back Squat", "Deadlift", "Overhead Press", "Barbell Row"], ["Wall Sit", "Farmer's Walk", "Turkish Get-up"], ["Back Extension", "Dead Hang", "External Rotation (band)"], ["intervals", "Rowing Machine", "4′", 120], "Rowing Machine"),
];
// Απλούστερες παραλλαγές για αρχάριους (και για νέους στα βάρη)
const BSUB = { "Back Squat": "Goblet Squat", "Front Squat": "Goblet Squat", "Zercher Squats": "Goblet Squat", Deadlift: "Trap Bar Deadlift", "Barbell Bench Press": "Dumbbell Bench Press",
  "Incline Barbell Bench Press": "Incline Dumbbell Press", "Pull-up": "Lat Pulldown", "Chin-up": "Lat Pulldown", "Push Press": "Seated Dumbbell Shoulder Press", "Overhead Press": "Seated Dumbbell Shoulder Press",
  "Pendlay Row": "Chest-supported Row", "Barbell Row": "Chest-supported Row", "Pistol Squat": "Split Squat", "Handstand Push-up": "Pike Push-up", "Romanian Deadlift": "Dumbbell Romanian Deadlift",
  "Depth Jump": "Box Jump", "Hurdle Hops": "Pogo Hops", "Single-leg Box Jump": "Box Jump", "Tuck Front Lever": "Hanging Knee Raise", "L-sit": "Hollow Hold", "Plyo Push-up": "Medicine Ball Chest Pass",
  "Rope Climb": "Dead Hang", "Hangboard Hang": "Dead Hang", "Zercher": "Goblet Squat" };
const IMID = { "Depth Jump": "Box Jump", "Pistol Squat": "Bulgarian Split Squat", "Handstand Push-up": "Pike Push-up", "Tuck Front Lever": "Hanging Leg Raise", "Rope Climb": "Pull-up", "Zercher Squats": "Front Squat" };
const sub = (ex, l) => (l === "b" ? BSUB[ex] ?? ex : l === "i" ? IMID[ex] ?? ex : ex);

const PHASES = {
  gpp: { name: b("Εκτός περιόδου: γενική προετοιμασία", "Off-season: general preparation"), weeks: 6,
    intro: b("Αρχή της εκτός αγώνων περιόδου: χτίζουμε μυϊκή μάζα, δύναμη-αντοχή και αερόβια βάση, και διορθώνουμε αδυναμίες από τη σεζόν.", "Start of the off-season: build muscle, strength endurance and an aerobic base, and fix weaknesses from the season."),
    prog: [b("Εβδ. 1-2: 3 × 10-12, RIR 3, τεχνική.", "Wk 1-2: 3 × 10-12, RIR 3, technique."), b("Εβδ. 3-5: +1 σετ ή +2,5-5% βάρος, RIR 2.", "Wk 3-5: +1 set or +2.5-5% load, RIR 2."), b("Εβδ. 6: ελαφριά εβδομάδα και αξιολόγηση (άλμα, σπριντ 10/30 m, 5RM).", "Wk 6: light week and testing (jump, 10/30 m sprint, 5RM).")] },
  spp: { name: b("Εκτός περιόδου: δύναμη & ισχύς", "Off-season: strength & power"), weeks: 6,
    intro: b("Δεύτερο μισό της εκτός αγώνων περιόδου: μέγιστη δύναμη και μετατροπή της σε ισχύ (άλματα, ρίψεις, ολυμπιακές άρσεις).", "Second half of the off-season: maximal strength converted into power (jumps, throws, Olympic lifts)."),
    prog: [b("Εβδ. 1-2: 4 × 5 @75-80%.", "Wk 1-2: 4 × 5 @75-80%."), b("Εβδ. 3-4: 5 × 3 @82-87%, πλειομετρικά +1 σετ.", "Wk 3-4: 5 × 3 @82-87%, plyometrics +1 set."), b("Εβδ. 5: 3 × 2 @88-90% και μέγιστη ταχύτητα στα άλματα.", "Wk 5: 3 × 2 @88-90% and maximal intent on jumps."), b("Εβδ. 6: αποφόρτιση και επανέλεγχος.", "Wk 6: deload and retest.")] },
  pre: { name: b("Προετοιμασία (pre-season)", "Pre-season"), weeks: 5,
    intro: b("Οι εβδομάδες πριν από τους αγώνες: ταχύτητα, ισχύς και ειδική φυσική κατάσταση του αθλήματος, με διατήρηση της δύναμης.", "The weeks before competition: speed, power and sport-specific conditioning, while keeping strength."),
    prog: [b("Εβδ. 1-2: όγκος ειδικής φυσικής κατάστασης ↑, δύναμη 3 × 3-5.", "Wk 1-2: sport conditioning volume ↑, strength 3 × 3-5."), b("Εβδ. 3-4: ένταση ↑, όγκος ↓, πλήρης ανάκαμψη στα σπριντ.", "Wk 3-4: intensity ↑, volume ↓, full recovery on sprints."), b("Εβδ. 5: χαλάρωση πριν από τον πρώτο αγώνα (-40% όγκος).", "Wk 5: taper before the first game (-40% volume).")] },
  in: { name: b("Αγωνιστική περίοδος: συντήρηση", "In-season: maintenance"), weeks: 16,
    intro: b("Κατά τη σεζόν: λίγες, σύντομες αλλά έντονες προπονήσεις για να μη χαθεί δύναμη και ισχύς, χωρίς να κουράζουν για τον αγώνα.", "During the season: few, short but intense sessions so strength and power aren't lost, without leaving fatigue for games."),
    prog: [b("Βαριά προπόνηση 48-72 ώρες πριν από τον αγώνα (ή αμέσως μετά από αυτόν + 1 ημέρα).", "Heavy session 48-72 hours before a game (or 1 day after one)."), b("Δύναμη: 2-3 σετ των 3-5 @80-85%, χωρίς αποτυχία.", "Strength: 2-3 sets of 3-5 @80-85%, never to failure."), b("Εβδομάδα με 2 αγώνες: μόνο η προπόνηση πρόληψης.", "Week with 2 games: prevention session only."), b("Κάθε 4-6 εβδομάδες: σύντομο τεστ άλματος για έλεγχο κόπωσης.", "Every 4-6 weeks: quick jump test to monitor fatigue.")] },
};
const LVLS = {
  b: b("Για αθλητές χωρίς εμπειρία στα βάρη ή ερασιτέχνες: απλές ασκήσεις, έμφαση στην τεχνική.", "For athletes new to weights or recreational players: simple exercises, focus on technique."),
  i: b("Για αθλητές με 1-2 χρόνια προπόνησης με βάρη.", "For athletes with 1-2 years of weight training."),
  a: b("Για έμπειρους αθλητές (ημιεπαγγελματίες, εθνικές κατηγορίες).", "For experienced athletes (semi-pro, national leagues)."),
  e: b("Για επαγγελματίες/διεθνείς αθλητές, σε συνεργασία με το τεχνικό τιμ.", "For professional/international athletes, in coordination with the technical staff."),
};

const rxS = (l, phase) => (role) => {
  const li = lvlIdx(l);
  const P = (a) => a[li];
  if (role === "main") {
    if (phase === "gpp") return { sets: P([3, 3, 4, 4]), reps: P(["10-12", "8-10", "6-8", "6-8"]), rest: 120, load: P(["RIR 3", "RIR 2", "@70-75% 1RM", "@72-77% 1RM"]), tempo: "3-0-1-0" };
    if (phase === "spp") return { sets: P([3, 4, 5, 5]), reps: P(["6-8", "5", "3-5", "2-4"]), rest: 180, load: P(["RIR 2", "@75-80% 1RM", "@80-87% 1RM", "@85-90% 1RM"]), tempo: "2-0-X-0" };
    if (phase === "pre") return { sets: 3, reps: P(["6", "4-5", "3-4", "2-3"]), rest: 180, load: P(["RIR 2", "@75-80% 1RM", "@80-85% 1RM", "@85-88% 1RM"]), tempo: "2-0-X-0" };
    return { sets: P([2, 2, 3, 3]), reps: P(["6", "4-5", "3-4", "3"]), rest: 150, load: P(["RIR 3", "@75-80% 1RM", "@80-85% 1RM", "@80-85% 1RM"]), tempo: "2-0-X-0" };
  }
  if (role === "acc") return { sets: phase === "in" ? 2 : 3, reps: phase === "gpp" ? "10-12" : "6-8", rest: 90, load: "RIR 2" };
  if (role === "iso") return { sets: phase === "in" ? 2 : 3, reps: "10-15", rest: 60, load: "RIR 2" };
  if (role === "core") return { sets: phase === "in" ? 2 : 3, reps: P(["8", "10", "12", "12"]), rest: 45 };
  if (role === "plyo") return { sets: P([3, 3, 4, 5]), reps: P(["3", "4", "5", "5"]), rest: 90, note: b("μέγιστη προσπάθεια, μαλακή προσγείωση", "maximal intent, soft landing") };
  if (role === "power") return { sets: P([3, 4, 5, 5]), reps: P(["5", "3", "3", "2"]), rest: 120, load: P([null, "@60-70% 1RM", "@70-80% 1RM", "@75-85% 1RM"]), tempo: "X" };
  throw new Error(role);
};

// Επιλογή ασκήσεων ανά επίπεδο
const POW = { b: "Kettlebell Swing", i: "Hang Clean", a: "Power Clean", e: "Power Clean" };
const PLYO = { b: ["Box Jump", "Pogo Hops"], i: ["Box Jump", "Broad Jump"], a: ["Hurdle Hops", "Lateral Bound"], e: ["Depth Jump", "Single-leg Box Jump"] };

/** Δόση μιας ειδικής/προληπτικής άσκησης (χρόνος, απόσταση ή επαναλήψεις ανάλογα με την άσκηση). */
function dose(ex, l, sets, reps, rest) {
  const r = adapt(ex, { sets, reps, rest }, l);
  const extra = {};
  if (ex === "Nordic Hamstring Curl") extra.note = b("έκκεντρη, όσο πιο αργά", "eccentric, as slow as possible");
  if (ex === "Neck Isometrics") return it(ex, sets, null, 30, { duration: b("10″ × 4 κατευθύνσεις", "10″ × 4 directions") });
  if (/Stretch|Hip 90\/90|Open Book|Wrist Mobility/.test(ex)) return it(ex, 2, ex === "Open Book" || ex === "Hip 90/90" ? perSide(6) : null, 0, { duration: /Stretch/.test(ex) ? perSide("30″") : ex === "Wrist Mobility" ? "60″" : null });
  if (ex === "Sled Push" || ex === "Sled Pull") return it(ex, sets, null, rest, { distance: "20 m", load: b("βαρύ", "heavy") });
  if (ex === "Hangboard Hang") return it(ex, [3, 4, 5, 6][lvlIdx(l)], null, 180, { duration: "7″", note: b("7″ κράτημα / 3″ ανάπαυση × 6, μεγάλη λαβή", "7″ hang / 3″ rest × 6, large edge") });
  return it(ex, r.sets, r.reps, r.rest, { duration: r.duration, distance: r.distance, ...extra });
}
const prevention = (sp, l, n = 3) => sp.prev.slice(0, n).map((ex) => dose(sub(ex, l), l, 3, ["8", "10", "12", "12"][lvlIdx(l)], 45));
const specific = (sp, l, from = 0, n = 3) => sp.spec.slice(from, from + n).map((ex) => dose(sub(ex, l), l, [3, 3, 4, 4][lvlIdx(l)], "6", 75));

function conditioning(sp, phase, l) {
  const li = lvlIdx(l);
  const P = (a) => a[li];
  const [kind, ...a] = sp.cond;
  if (phase === "gpp") {
    if (kind === "max") return [it("Sprint Intervals", P([6, 8, 8, 10]), null, 60, { distance: "100 m", load: b("70% ταχύτητας (tempo runs)", "70% speed (tempo runs)"), note: b("περπάτημα 100 m ανάμεσα", "walk 100 m between") })];
    return [timed(sp.base, 1, P(["20′", "25′", "30′", "35′"]), 0, { load: b("ζώνη 2 (αερόβια βάση)", "zone 2 (aerobic base)") })];
  }
  const vol = phase === "in" ? 0.6 : 1;
  const n = (arr) => Math.max(2, Math.round(P(arr) * vol));
  switch (kind) {
    case "rsa": { const [dist, reps, between] = a; return [it("Sprint Intervals", n([2, 2, 3, 3]), b(`${reps} × ${dist}`, `${reps} × ${dist}`), 180, { note: b(`${between}″ ανάμεσα στα σπριντ, 3′ ανάμεσα στα σετ`, `${between}″ between sprints, 3′ between sets`), load: "RPE 9" })]; }
    case "shuttle": { const [ex, work, rest] = a; return [it(ex, n([6, 8, 10, 12]), null, rest, { duration: `${work}″`, note: b(`${work}″ δουλειά / ${rest}″ ανάπαυση, αντίδραση σε σήμα`, `${work}″ on / ${rest}″ off, react to a cue`), load: "RPE 8-9" })]; }
    case "rounds": { const [m, rest, exs] = a; return exs.map((ex, i) => timed(ex, n([3, 4, 5, 6]), i === 0 ? `${m}′` : "30″", i === 0 ? rest : 30, { note: i === 0 ? b(`γύροι ${m}′ όπως στον αγώνα, ${rest}″ ανάπαυση`, `${m}′ rounds as in competition, ${rest}″ rest`) : null, load: i === 0 ? "RPE 8" : null })); }
    case "intervals": { const [ex, d, rest] = a; const isDist = /m$/.test(d); return [it(ex, n([4, 5, 6, 8]), null, rest, { duration: isDist ? null : d, distance: isDist ? d : null, load: b("85-95% μέγιστων παλμών", "85-95% max heart rate") })]; }
    case "max": { const [dist] = a; return [it("Sprint Intervals", n([4, 5, 6, 8]), null, 180, { distance: dist, load: b("μέγιστη ταχύτητα, πλήρης ανάκαμψη", "max speed, full recovery") })]; }
    case "swim": { const [dist, rest] = a; return [it("Swimming", n([8, 10, 12, 16]), null, rest, { distance: dist, load: b("γρήγορα (RPE 8-9)", "fast (RPE 8-9)") })]; }
    default: { const [ex] = a; return [timed(ex, n([3, 4, 5, 6]), ex === "Dead Hang" ? "30″" : "10′", 60, { load: ex === "Dead Hang" ? null : b("ζώνη 2-3", "zone 2-3") }), timed("Air Bike", n([6, 8, 10, 12]), "20″", 40, { note: b("20″ δυνατά / 40″ χαλαρά", "20″ hard / 40″ easy") })]; }
  }
}

function sportProgram(sp, phase, l) {
  const sport = b(sp.el, sp.en);
  const li = lvlIdx(l);
  const rx = rxS(l, phase);
  const main = (ex, role = "main") => { const e = sub(ex, l); const r = adapt(e, rx(role), l); return it(e, r.sets, r.reps, r.rest, { load: r.load, tempo: r.tempo, duration: r.duration, distance: r.distance }); };
  const P = (ex) => { const r = adapt(ex, rx("power"), l); return it(ex, r.sets, r.reps, r.rest, { load: r.load, tempo: r.tempo }); };
  const plyo = (ex) => { const r = adapt(ex, rx("plyo"), l); return it(ex, r.sets, r.reps, r.rest, { note: r.note }); };
  const o = { ctx: "gym", l, rx, used: new Set(sp.mains.map((x) => sub(x, l))) };
  const acc = (slots) => day("", slots, o).items;
  const W = (title, warm, items) => ({ title, items: [...warmup(warm, "gym"), ...items] });
  const [L1, L2, U1, U2] = sp.mains;
  let days;
  if (phase === "gpp") {
    days = [W(b("Κάτω σώμα · Δύναμη-αντοχή", "Lower body · Strength endurance"), "lower", [main(L1), ...acc([S("lunge", "acc"), S("hamCurl", "iso")]), ...prevention(sp, l, 2)]),
      W(b("Πάνω σώμα · Υπερτροφία", "Upper · Hypertrophy"), "upper", [main(U1), main(U2), ...acc([S("vpush", "acc"), S("hpull", "acc", 1), S("rear", "iso")])]),
      W(b("Ολόσωμη + αερόβια βάση", "Full body + aerobic base"), "full", [main(L2), ...acc([S("glute", "acc"), S("coreAntiRot", "core")]), ...specific(sp, l, 2, 1), ...conditioning(sp, "gpp", l)])];
    if (li >= 2) days.push(W(b("Πρόληψη τραυματισμών & κινητικότητα", "Injury prevention & mobility"), "full", [...acc([S("adductor", "iso"), S("abd", "iso")]), ...prevention(sp, l), it("World's Greatest Stretch", 2, perSide(5), 0), it("Hip 90/90", 2, perSide(5), 0)]));
  } else if (phase === "spp") {
    days = [W(b("Κάτω σώμα · Μέγιστη δύναμη + άλματα", "Lower body · Max strength + jumps"), "lower", [plyo(PLYO[l][0]), main(L1), ...acc([S("lunge", "acc")]), ...prevention(sp, l, 2)]),
      W(b("Πάνω σώμα · Δύναμη + ρίψεις", "Upper body · Strength + throws"), "upper", [...specific(sp, l, 0, 1), main(U1), main(U2), ...acc([S("vpush", "acc")])]),
      W(b("Ολόσωμη · Ισχύς", "Full body · Power"), "athletic", [P(POW[l]), plyo(PLYO[l][1]), main(L2), ...specific(sp, l, 1, 2), ...acc([S("coreAntiRot", "core")])])];
    if (li >= 2) days.push(W(b("Ταχύτητα, ευκινησία & πρόληψη", "Speed, agility & prevention"), "athletic", [it("Sprint Intervals", 6, null, 120, { distance: "10-20 m", load: b("επιταχύνσεις, μέγιστη ταχύτητα", "accelerations, max speed") }), ...conditioning(sp, "spp", l).slice(0, 1), ...prevention(sp, l)]));
  } else if (phase === "pre") {
    const n = [2, 3, 3, 4][li];
    days = [W(b("Ταχύτητα & ισχύς", "Speed & power"), "athletic", [it("Sprint Intervals", 6, null, 120, { distance: "10-30 m", load: b("μέγιστη ταχύτητα", "max speed") }), plyo(PLYO[l][1]), P(POW[l]), ...specific(sp, l, 0, 2)]),
      W(b("Δύναμη συντήρησης (ολόσωμη)", "Strength maintenance (full body)"), "full", [main(L1), main(U1), main(U2, "acc"), ...prevention(sp, l, 2)]),
      W(fmt(b("Ειδική φυσική κατάσταση: {0}", "Sport conditioning: {0}"), sport), "athletic", conditioning(sp, "pre", l)),
      W(b("Ισχύς Β + πρόληψη", "Power B + prevention"), "athletic", [plyo(PLYO[l][0]), main(L2), ...specific(sp, l, 2, 1), ...prevention(sp, l)])].slice(0, n);
  } else {
    days = [W(b("Ισχύς & δύναμη (48-72 ώρες πριν τον αγώνα)", "Power & strength (48-72 h before a game)"), "athletic", [plyo(PLYO[l][0]), P(POW[l]), main(L1), main(U1), main(U2, "acc")]),
      W(b("Πρόληψη τραυματισμών & κορμός", "Injury prevention & core"), "full", [...prevention(sp, l), ...specific(sp, l, 0, 1), ...acc([S("coreAntiExt", "core"), S("coreAntiRot", "core", 1)])])];
    if (l === "e") days.push({ title: b("Αποκατάσταση (μετά τον αγώνα)", "Recovery (after a game)"), items: [timed("Stationary Bike", 1, "15′", 0, { load: b("ζώνη 1", "zone 1") }), it("Foam Roll Quads", 1, null, 0, { duration: "60″" }), it("Foam Roll Upper Back", 1, null, 0, { duration: "60″" }), it("Hip Flexor Stretch", 2, perSide("30″"), 0), it("Pigeon Stretch", 2, perSide("30″"), 0), it("Diaphragmatic Breathing", 1, null, 0, { duration: "3′" })] });
    if (l !== "b") days[1].items.push(...conditioning(sp, "in", l));
  }
  const weighted = li >= 2 ? b("με επιπλέον βάρος, RIR 2", "weighted, RIR 2") : "RIR 2";
  for (const d of days) for (const x of d.items) if (["Pull-up", "Chin-up", "Inverted Row", "Push-up", "Pistol Squat", "Handstand Push-up"].includes(x.ex) && typeof x.load === "string" && x.load.startsWith("@")) x.load = weighted;
  for (const d of days) for (const x of d.items) if (["Lat Pulldown", "Seated Cable Row", "Face Pull", "Chest-supported Row", "One-arm Dumbbell Row", "Goblet Squat", "Split Squat", "Bulgarian Split Squat", "Single-leg Romanian Deadlift", "Dumbbell Bench Press", "Incline Dumbbell Press", "Dumbbell Floor Press", "Landmine Press", "Seated Dumbbell Shoulder Press", "Pike Push-up", "Hip Thrust", "Dumbbell Romanian Deadlift"].includes(x.ex) && typeof x.load === "string" && x.load.startsWith("@")) x.load = x.load.replace(/^@(\d+)-(\d+)% 1RM$/, (m, a2, b2) => `RIR ${+b2 >= 85 ? 1 : 2}`);
  const ph = PHASES[phase];
  return program({
    key: `cat-sport-${sp.key}-${phase}-${l}`,
    name: j(" · ", sport, ph.name, LEVEL_TXT[l]),
    level: l, goal: GOAL.ath, sport, days_per_week: days.length, weeks: ph.weeks,
    description: describe(j(" ", ph.intro, fmt(b("Έμφαση για {0}: {1}", "Focus for {0}: {1}"), sport, b(sp.focusEl, sp.focusEn)), LVLS[l]), ph.prog, [RPE_NOTE]),
    days,
  });
}

// ---------------------------------------------------------------- γενική ισχύς & ταχύτητα
function athletic() {
  const out = [];
  const F = {
    vert: { name: b("Κάθετο άλμα", "Vertical jump"), plyo: ["Box Jump", "Depth Jump", "Tuck Jump"], main: ["Back Squat", "Trap Bar Deadlift"], extra: ["Single-leg Calf Raise", "Bulgarian Split Squat"] },
    sprint: { name: b("Ταχύτητα σπριντ", "Sprint speed"), plyo: ["Broad Jump", "Alternate Leg Diagonal Bound", "Pogo Hops"], main: ["Trap Bar Deadlift", "Hip Thrust"], extra: ["Nordic Hamstring Curl", "Sled Push"] },
    agility: { name: b("Ευκινησία & αλλαγές κατεύθυνσης", "Agility & change of direction"), plyo: ["Lateral Bound", "Skater Jump", "Single-Leg Lateral Hop"], main: ["Front Squat", "Lateral Lunge"], extra: ["Copenhagen Plank", "Cone Shuttle Run"] },
    athlete: { name: b("Ολική αθλητικότητα", "Complete athleticism"), plyo: ["Box Jump", "Broad Jump", "Lateral Bound"], main: ["Power Clean", "Back Squat"], extra: ["Medicine Ball Rotational Throw", "Farmer's Walk"] },
  };
  for (const [fk, f] of Object.entries(F)) for (const l of ["b", "i", "a", "e"]) for (const dpw of [2, 3]) {
    const li = lvlIdx(l);
    const plyoOk = (ex) => !(li < 2 && ["Depth Jump", "Single-Leg Lateral Hop", "Alternate Leg Diagonal Bound"].includes(ex));
    const pl = f.plyo.filter(plyoOk);
    const mainEx = (ex) => (li === 0 ? ({ "Back Squat": "Goblet Squat", "Trap Bar Deadlift": "Trap Bar Deadlift", "Power Clean": "Kettlebell Swing", "Front Squat": "Goblet Squat", "Hip Thrust": "Hip Thrust", "Lateral Lunge": "Lateral Lunge" })[ex] : ex);
    const M = (ex) => { const r = adapt(ex, rxS(l, "spp")(ex === "Power Clean" || ex === "Kettlebell Swing" ? "power" : "main"), l); return it(ex, r.sets, r.reps, r.rest, { load: r.load, tempo: r.tempo }); };
    const PL = (ex) => { const r = adapt(ex, rxS(l, "spp")("plyo"), l); return it(ex, r.sets, r.reps, r.rest, { note: r.note }); };
    const sprint = it("Sprint Intervals", [4, 6, 6, 8][li], null, 120, { distance: fk === "sprint" ? ["20 m", "30 m", "40 m", "60 m"][li] : "10-20 m", load: b("μέγιστη ταχύτητα", "max speed") });
    const d1 = { title: b("Ισχύς Α: άλματα + δύναμη", "Power A: jumps + strength"), items: [...warmup("athletic", "gym"), PL(pl[0]), sprint, M(mainEx(f.main[0])), it(f.extra[0], 3, adapt(f.extra[0], { reps: "8" }, l).reps, 60, { distance: f.extra[0] === "Sled Push" ? "20 m" : null, duration: f.extra[0] === "Copenhagen Plank" ? "20″" : null }), timed("Plank", 3, "45″", 30)] };
    const d2 = { title: b("Ισχύς Β: ταχύτητα + δύναμη", "Power B: speed + strength"), items: [...warmup("athletic", "gym"), PL(pl[1] ?? pl[0]), M(mainEx(f.main[1])), it(f.extra[1], 3, adapt(f.extra[1], { reps: "6" }, l).reps, 60, { distance: ["Sled Push", "Farmer's Walk"].includes(f.extra[1]) ? "20 m" : null, duration: f.extra[1] === "Cone Shuttle Run" ? "15″" : null }), it("Medicine Ball Slam", 3, "6", 45)] };
    const d3 = { title: b("Ισχύς Γ: αντιδραστική δύναμη + μονόπλευρα", "Power C: reactive strength + single-leg"), items: [...warmup("athletic", "gym"), PL(pl[2] ?? pl[0]), it("Bulgarian Split Squat", 3, perLeg(6), 90, { load: "RIR 2" }), it("Single-leg Romanian Deadlift", 3, perLeg(8), 75), it("Pallof Press", 3, perSide(10), 45)] };
    out.push(program({ key: `cat-pow-${fk}-${dpw}d-${l}`, level: l, goal: GOAL.pow, days_per_week: dpw, weeks: 8,
      name: j(" · ", GOAL.pow, f.name, LEVEL_TXT[l], fmt(b("{0} ημέρες", "{0} days"), dpw)),
      description: describe(j(" ", b("Πρόγραμμα ισχύος: πλειομετρικά και σπριντ ξεκούραστος στην αρχή, μετά βαριά δύναμη. Λίγες, ποιοτικές επαναλήψεις με πλήρη ανάκαμψη.", "Power plan: plyometrics and sprints fresh at the start, then heavy strength. Few, high-quality reps with full recovery."), LVLS[l]),
        [b("Εβδ. 1-2: τεχνική προσγείωσης και επιτάχυνσης, χαμηλές επαφές.", "Wk 1-2: landing and acceleration technique, low contacts."), b("Εβδ. 3-6: +1 σετ άλματος/εβδ. (μέχρι ~80-120 επαφές), +2,5% στη δύναμη.", "Wk 3-6: +1 jump set/wk (up to ~80-120 contacts), +2.5% on strength."), b("Εβδ. 7: ελαφριά. Εβδ. 8: τεστ (άλμα, σπριντ 10/30 m, 505).", "Wk 7: light. Wk 8: test (jump, 10/30 m sprint, 505).")], [RPE_NOTE]),
      days: [d1, d2, d3].slice(0, dpw) }));
  }
  return out;
}

// ---------------------------------------------------------------- νεαροί αθλητές
function youth() {
  const out = [];
  const groups = [["team", b("Ομαδικά αθλήματα με μπάλα", "Team ball sports")], ["racket", b("Αθλήματα ρακέτας", "Racket sports")], ["combat", b("Πολεμικές τέχνες", "Martial arts")], ["athletics", b("Στίβος", "Athletics")],
    ["water", b("Υδάτινα αθλήματα", "Water sports")], ["gym", b("Γυμναστική & χορός", "Gymnastics & dance")], ["endur", b("Αθλήματα αντοχής", "Endurance sports")], ["general", b("Πολυαθλητική ανάπτυξη", "Multi-sport development")]];
  const KIDS = b("Παιδιά / έφηβοι", "Kids / teens");
  // Κάθε ομάδα: ταχύτητα/δεξιότητα (spd), συμπληρωματικές (acc) και μια ειδική 3η ημέρα (d3).
  const G = {
    team: { spd: ["Cone Shuttle Run", "Lateral Bound"], acc: ["Nordic Hamstring Curl", "Copenhagen Plank"], t3: b("Αλλαγές κατεύθυνσης & προστασία γονάτων", "Change of direction & knee protection"), d3: ["Skater Jump", "Lateral Shuffle", "Single-leg Romanian Deadlift", "Pallof Press"] },
    racket: { spd: ["Lateral Shuffle", "Lateral Line Hops"], acc: ["Medicine Ball Rotational Throw", "Face Pull"], t3: b("Περιστροφή, ώμοι & πλάγιες κινήσεις", "Rotation, shoulders & lateral movement"), d3: ["Woodchopper", "Band Pull-Apart", "Skater Jump", "Side Plank"] },
    combat: { spd: ["Jump Rope", "Tuck Jump"], acc: ["Medicine Ball Slam", "Bear Crawl"], t3: b("Σταθερότητα, κορμός & γύροι", "Stability, core & rounds"), d3: ["Medicine Ball Rotational Throw", "Hollow Hold", "Walking Lunge", "Push-up"] },
    athletics: { spd: ["A-skip", "Hurdle Hops"], acc: ["Broad Jump", "Single-leg Calf Raise"], t3: b("Τεχνική τρεξίματος & αλμάτων", "Running & jumping technique"), d3: ["Pogo Hops", "Split Jump", "Single-Leg Glute Bridge", "Plank"] },
    water: { spd: ["Medicine Ball Chest Pass", "Jump Rope"], acc: ["Inverted Row", "External Rotation (band)"], t3: b("Ώμοι, πλάτη & στάση σώματος", "Shoulders, back & posture"), d3: ["Superman", "Band Pull-Apart", "Hollow Hold", "Step-up"] },
    gym: { spd: ["Tuck Jump", "Pogo Hops"], acc: ["Hollow Hold", "Single-leg Stand"], t3: b("Σωματικός έλεγχος & στηρίξεις", "Body control & support holds"), d3: ["L-sit", "Wall Handstand Hold", "Hanging Knee Raise", "Superman"] },
    endur: { spd: ["A-skip", "Jump Rope"], acc: ["Single-leg Calf Raise", "Step-up"], t3: b("Αερόβια βάση & αντοχή ποδιών", "Aerobic base & leg endurance"), d3: ["Rowing Machine", "Reverse Lunge", "Wall Sit", "Bird Dog"] },
    general: { spd: ["Agility Ladder Drills", "Broad Jump"], acc: ["Medicine Ball Chest Pass", "Bird Dog"], t3: b("Παιχνίδι, ισορροπία & κορμός", "Games, balance & core"), d3: ["Bear Crawl", "Skater Jump", "Single-leg Stand", "Jump Rope"] },
  };
  const CARDIO = { "Rowing Machine": "5′", "Agility Ladder Drills": "20″", "Cone Shuttle Run": "15″", "Lateral Shuffle": "15″" };
  for (const [gk, g] of groups) for (const age of ["12-14", "15-17"]) {
    const older = age === "15-17";
    const x = G[gk];
    const R = (e, sets, reps, rest, o = {}) => { const r = adapt(e, { sets, reps, rest }, older ? "i" : "b"); return it(e, r.sets, CARDIO[e] ? null : r.reps, r.rest, { duration: CARDIO[e] ?? r.duration, distance: r.distance, ...o }); };
    const days = [
      { title: b("Κινητικές δεξιότητες & ταχύτητα", "Movement skills & speed"), items: [...warmup("athletic", "bw"), R(x.spd[0], 4, "6", 45), R("Sprint Intervals", older ? 6 : 5, null, 90, { distance: older ? "30 m" : "20 m" }), R(x.spd[1], 3, "6", 60, { note: b("μαλακή προσγείωση, ποιότητα πριν από ποσότητα", "soft landing, quality before quantity") }), R(x.acc[1], 3, "8", 45)] },
      { title: b("Δύναμη με τεχνική", "Strength with technique"), items: [...warmup("full", "gym"), R(older ? "Goblet Squat" : "Bodyweight Squat", 3, older ? "8" : "12", 60), R(older ? "Trap Bar Deadlift" : "Glute Bridge", 3, older ? "6" : "12", 75), R(older ? "Dumbbell Bench Press" : "Push-up", 3, older ? "8" : "8-10", 60), R(older ? "Inverted Row" : "TRX Row", 3, "8-10", 60), R(x.acc[0], 3, "6-8", 45)] },
      { title: x.t3, items: [...warmup("full", "bw"), ...x.d3.map((e) => R(e, 3, "8", 45))] },
    ].slice(0, older ? 3 : 2);
    if (!older) days[1].items.push(R(x.d3[3], 2, "8", 30));
    out.push(program({ key: `cat-youth-${gk}-${age}`, level: older ? "intermediate" : "beginner", goal: GOAL.ath, sport: g, condition: KIDS, days_per_week: days.length, weeks: 10,
      name: j(" · ", b("Νεαροί αθλητές", "Young athletes"), g, fmt(b("{0} ετών", "ages {0}"), age)),
      description: describe(j(" ", older ? b("Για εφήβους 15-17: εισαγωγή στα ελεύθερα βάρη με σωστή τεχνική, ταχύτητα και ισχύς.", "For teens 15-17: introduction to free weights with correct technique, speed and power.") : b("Για παιδιά 12-14: θεμελιώδεις κινήσεις, συντονισμός, ταχύτητα και δύναμη με βάρος σώματος, μέσα από παιχνίδι.", "For kids 12-14: fundamental movements, coordination, speed and bodyweight strength, through play."), YOUTH),
        [b("Πρόοδος μόνο όταν η τεχνική είναι σωστή σε όλα τα σετ.", "Progress only when technique is correct on every set."), b("Εβδ. 1-4: μάθηση κινήσεων. Εβδ. 5-8: +1-2 επαναλήψεις ή λίγο βάρος. Εβδ. 9-10: παιχνίδια-τεστ (άλμα, σπριντ, ισορροπία).", "Wk 1-4: learn the movements. Wk 5-8: +1-2 reps or a little load. Wk 9-10: test games (jump, sprint, balance).")]),
      notes: YOUTH, days }));
  }
  return out;
}

export function sports() {
  const out = [];
  for (const s of SPORTS) for (const phase of ["gpp", "spp", "pre", "in"]) for (const l of ["b", "i", "a", "e"]) out.push(sportProgram(s, phase, l));
  return [...out, ...athletic(), ...youth()];
}
