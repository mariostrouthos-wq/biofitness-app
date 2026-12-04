// Διατάσεις, κινητικότητα αρθρώσεων, αυτομάλαξη και ισορροπία.
import { F, b, STD } from "./lib.mjs";

const O = (id, en, el, x = {}) => ({ id, en, el, ...x });
const cue = b;
const HOLD = { key: "mode", opts: [STD,
  O("pnf", "PNF Contract-Relax", "PNF σύσπαση-χαλάρωση", { lvl: "i", cue: cue("Στο τέλος του τεντώματος σφίξε τον μυ 5″ χωρίς κίνηση, χαλάρωσε και πήγαινε λίγο βαθύτερα. 3 κύκλοι.", "At end range contract the muscle for 5″ without moving, relax and go a little deeper. 3 rounds.") }),
  O("dyn", "Dynamic", "δυναμική", { cue: cue("Μπες και βγες ρυθμικά από το τέντωμα 8-12 φορές, ως ζέσταμα.", "Move rhythmically in and out of the stretch 8-12 times, as a warm-up.") }),
  O("loaded", "Loaded", "με φορτίο", { lvl: "a", cue: cue("Κράτα ελαφρύ βάρος ώστε να βαθύνει σταδιακά το εύρος και να χτιστεί δύναμη στο τέλος της κίνησης.", "Hold a light weight to deepen the range gradually and build end-range strength.") }),
] };
// Κάθε διάταση: id, ονομασία, ομάδα, θέσεις (pos) και οδηγίες.
const STRETCHES = [
  ["ham", "Hamstring Stretch", "διάταση οπισθίων μηριαίων", "Οπίσθιοι μηριαίοι", [O("standing", "Standing", "όρθιος"), O("seated", "Seated", "καθιστός"), O("supine", "Supine With Strap", "ανάσκελα με ιμάντα"), O("doorway", "Doorway", "στην πόρτα"), O("elevated", "Elevated Heel", "με φτέρνα ψηλά")],
    cue("Με ίσια πλάτη, λύγισε από τα ισχία προς το τεντωμένο πόδι μέχρι να νιώσεις τέντωμα στο πίσω μέρος του μηρού, χωρίς πόνο. Κράτα 30-60″ αναπνέοντας ήρεμα.", "With a long spine, hinge at the hips towards the straight leg until you feel a stretch behind the thigh, without pain. Hold 30-60″ breathing calmly.")],
  ["quad", "Quad Stretch", "διάταση τετρακεφάλων", "Τετρακέφαλοι", [O("standing", "Standing", "όρθιος"), O("lying", "Side-Lying", "ξαπλωμένος στο πλάι"), O("prone", "Prone", "μπρούμυτα"), O("couch", "Couch", "στον καναπέ (couch)", { lvl: "i" }), O("kneel", "Kneeling", "γονατιστός")],
    cue("Φέρε τη φτέρνα προς τον γλουτό κρατώντας τα γόνατα ενωμένα και τη λεκάνη ελαφρώς προς τα μέσα, μέχρι να νιώσεις τέντωμα μπροστά στον μηρό.", "Bring your heel towards your glute keeping the knees together and pelvis slightly tucked until you feel a stretch at the front of the thigh.")],
  ["hipflex", "Hip Flexor Stretch", "διάταση καμπτήρων ισχίου", "Κινητικότητα", [O("halfk", "Half-Kneeling", "σε μισό γονάτισμα"), O("standing", "Standing Lunge", "όρθιος σε προβολή"), O("reach", "With Overhead Reach", "με τέντωμα χεριού πάνω"), O("rot", "With Rotation", "με στροφή κορμού"), O("bench", "Rear Foot on Bench", "με το πίσω πόδι σε πάγκο", { lvl: "i" })],
    cue("Σε θέση προβολής, σφίξε τον γλουτό του πίσω ποδιού και σπρώξε τη λεκάνη ελαφρά μπροστά χωρίς να καμπουριάσει η μέση, μέχρι να νιώσεις τέντωμα μπροστά στο ισχίο.", "In a lunge, squeeze the glute of the back leg and shift the pelvis slightly forward without arching the lower back until you feel a stretch at the front of the hip.")],
  ["glute", "Glute Stretch", "διάταση γλουτών", "Γλουτοί", [O("figure4", "Figure-Four", "σε σχήμα 4"), O("pigeon", "Pigeon", "περιστεριού"), O("seated", "Seated", "καθιστός"), O("standing", "Standing", "όρθιος"), O("knee", "Knee-to-Opposite-Shoulder", "γόνατο προς τον αντίθετο ώμο")],
    cue("Φέρε το γόνατο ή τον αστράγαλο σε θέση που τεντώνει το πίσω-έξω μέρος του ισχίου και κράτα με ίσια πλάτη, χωρίς πόνο στο γόνατο.", "Place the knee or ankle in a position that stretches the back-outside of the hip and hold with a long spine, without knee pain.")],
  ["adductor", "Adductor Stretch", "διάταση προσαγωγών", "Προσαγωγοί", [O("butterfly", "Butterfly", "πεταλούδα"), O("frog", "Frog", "βατράχου", { lvl: "i" }), O("side", "Side Lunge", "σε πλάγια προβολή"), O("straddle", "Seated Straddle", "καθιστός με ανοιχτά πόδια"), O("wall", "Wall Straddle", "ανάσκελα στον τοίχο")],
    cue("Άνοιξε τα πόδια στη θέση της παραλλαγής και άφησε τους εσωτερικούς μηρούς να τεντωθούν σταδιακά, κρατώντας την πλάτη ίσια.", "Open your legs into the variation's position and let the inner thighs lengthen gradually, keeping your back long.")],
  ["calf", "Calf Stretch", "διάταση γάμπας", "Γάμπες", [O("wall", "Wall", "στον τοίχο"), O("step", "Step", "σε σκαλί"), O("bent", "Bent-Knee", "με λυγισμένο γόνατο"), O("downdog", "Downward-Dog", "σε θέση σκύλου"), O("strap", "Seated With Strap", "καθιστός με ιμάντα")],
    cue("Με τη φτέρνα στο έδαφος (ή να κρέμεται από σκαλί), φέρε το βάρος μπροστά μέχρι να τεντωθεί η γάμπα. Με λυγισμένο γόνατο τεντώνει ο υποκνημίδιος.", "With the heel down (or hanging off a step), shift your weight forward until the calf stretches. With a bent knee the soleus stretches.")],
  ["chest", "Chest Stretch", "διάταση στήθους", "Στήθος", [O("doorway", "Doorway", "στην πόρτα"), O("wall", "Single-Arm Wall", "με ένα χέρι στον τοίχο"), O("floor", "Floor", "στο έδαφος"), O("behind", "Hands Behind Back", "με χέρια πίσω"), O("ball", "On Stability Ball", "σε fitball")],
    cue("Με το χέρι ή τα χέρια πίσω από τη γραμμή του σώματος, στρίψε ή γείρε απαλά μακριά μέχρι να νιώσεις τέντωμα στο στήθος και μπροστά στον ώμο.", "With the arm or arms behind your body line, gently turn or lean away until you feel a stretch across the chest and front of the shoulder.")],
  ["lat", "Lat Stretch", "διάταση πλατέων", "Πλάτη", [O("kneel", "Kneeling Bench", "γονατιστός σε πάγκο"), O("hang", "Hanging", "κρεμαστός", { lvl: "i" }), O("side", "Standing Side", "όρθιος πλάγια"), O("child", "Child's Pose Side Reach", "σε θέση παιδιού πλάγια"), O("door", "Doorframe", "στο κούφωμα πόρτας")],
    cue("Με τα χέρια πάνω από το κεφάλι, σπρώξε τα ισχία πίσω ή στο πλάι μέχρι να νιώσεις τέντωμα στο πλάι της πλάτης ως τη μασχάλη.", "With your arms overhead, push your hips back or to the side until you feel a stretch along the side of the back up to the armpit.")],
  ["shoulder", "Shoulder Stretch", "διάταση ώμου", "Ώμοι", [O("cross", "Cross-Body", "χιαστί"), O("sleeper", "Sleeper", "sleeper"), O("towel", "Towel Behind Back", "με πετσέτα πίσω από την πλάτη"), O("thread", "Thread-the-Needle", "thread the needle"), O("overhead", "Overhead", "πάνω από το κεφάλι")],
    cue("Φέρε το χέρι στη θέση της παραλλαγής και άσκησε απαλή πίεση μέχρι να νιώσεις τέντωμα στο πίσω ή πάνω μέρος του ώμου, χωρίς τσίμπημα.", "Bring the arm into the variation's position and apply gentle pressure until you feel a stretch at the back or top of the shoulder, without pinching.")],
  ["triceps", "Triceps Stretch", "διάταση τρικεφάλων", "Τρικέφαλα", [O("overhead", "Overhead", "πάνω από το κεφάλι"), O("wall", "Wall", "στον τοίχο"), O("towel", "With Towel", "με πετσέτα")],
    cue("Λύγισε τον αγκώνα πάνω από το κεφάλι και σπρώξε τον απαλά πίσω μέχρι να τεντωθεί το πίσω μέρος του μπράτσου.", "Bend the elbow overhead and gently push it back until the back of the upper arm stretches.")],
  ["biceps", "Biceps Stretch", "διάταση δικεφάλων", "Δικέφαλα", [O("wall", "Wall", "στον τοίχο"), O("behind", "Hands Behind Back", "με χέρια πίσω"), O("seated", "Seated Floor", "καθιστός στο έδαφος")],
    cue("Με τεντωμένο χέρι και την παλάμη στον τοίχο ή πίσω σου, στρίψε το σώμα μακριά μέχρι να τεντωθεί το μπροστινό μέρος του μπράτσου.", "With a straight arm and palm on the wall or behind you, turn your body away until the front of the upper arm stretches.")],
  ["forearm", "Forearm Stretch", "διάταση πήχη", "Πήχεις", [O("flexor", "Wrist Flexor", "καμπτήρων καρπού"), O("extensor", "Wrist Extensor", "εκτεινόντων καρπού"), O("kneel", "Kneeling", "γονατιστός στις παλάμες"), O("prayer", "Prayer", "σε θέση προσευχής")],
    cue("Με τεντωμένο αγκώνα, λύγισε απαλά τον καρπό με το άλλο χέρι μέχρι να νιώσεις τέντωμα στον πήχη.", "With a straight elbow, gently bend the wrist with your other hand until you feel a stretch in the forearm.")],
  ["neck", "Neck Stretch", "διάταση αυχένα", "Αυχένας", [O("side", "Lateral", "πλάγια"), O("levator", "Levator Scapulae", "ανελκτήρα ωμοπλάτης"), O("ext", "Extension", "προς τα πίσω"), O("flex", "Flexion", "προς τα εμπρός"), O("scalene", "Scalene", "σκαληνών")],
    cue("Κάθισε ψηλά με τους ώμους χαλαρούς και φέρε απαλά το κεφάλι προς την κατεύθυνση της παραλλαγής. Βοήθησε με το χέρι μόνο ελαφρά.", "Sit tall with relaxed shoulders and gently move your head in the variation's direction. Assist with your hand only lightly.")],
  ["spine", "Spinal Twist", "στροφή σπονδυλικής", "Μέση", [O("supine", "Supine", "ανάσκελα"), O("seated", "Seated", "καθιστός"), O("standing", "Standing", "όρθιος"), O("quad", "Quadruped", "στα τέσσερα"), O("lunge", "Lunge", "σε προβολή")],
    cue("Στρίψε τον κορμό αργά προς τη μία πλευρά κρατώντας τη λεκάνη σταθερή, ανάπνεε βαθιά και άφησε τη στροφή να βαθύνει με κάθε εκπνοή.", "Rotate your trunk slowly to one side keeping the pelvis steady, breathe deeply and let the twist deepen with each exhale.")],
  ["itband", "Lateral Hip Stretch", "διάταση έξω ισχίου", "Γλουτοί", [O("standing", "Standing Cross-Over", "όρθιος χιαστί"), O("lying", "Supine Strap", "ανάσκελα με ιμάντα"), O("wall", "Wall Lean", "με κλίση στον τοίχο")],
    cue("Πέρασε το ένα πόδι μπροστά από το άλλο και γείρε τη λεκάνη προς τα έξω μέχρι να νιώσεις τέντωμα στο έξω μέρος του ισχίου.", "Cross one leg over the other and shift your hips out to the side until you feel a stretch along the outer hip.")],
];
for (const [id, en, el, group, pos, how] of STRETCHES)
  F({ id: `st-${id}`, en, el, group, level: "b", cat: "Διάταση", imps: ["bw"], how,
    axes: [{ key: "pos", pre: true, opts: pos }, { key: "side", opts: [STD, O("bilat", "Both Sides Together", "και οι δύο πλευρές μαζί", { when: (c) => ["butterfly", "frog", "straddle", "wall", "seated", "behind", "prayer", "flex", "ext", "supine", "child", "downdog", "hang", "floor", "doorway", "overhead"].includes(c.pos.id) && !["triceps", "shoulder", "lat"].includes(id) })] }, HOLD],
    when: (c) => !(c.mode.id === "loaded" && !["ham", "adductor", "calf", "chest", "hipflex", "lat"].includes(id)) && !(c.side.id === "bilat" && c.mode.id !== "std") });

// ---------------------------------------------------------------- κινητικότητα αρθρώσεων
const JOINTS = [
  ["hip", "Hip", "ισχίου", "Κινητικότητα", ["CARs", "90/90 Switch", "Internal Rotation", "External Rotation", "Rock-Back", "Airplane", "Cossack Shift", "Frog Rock"],
    ["κυκλικές κινήσεις (CARs)", "εναλλαγές 90/90", "έσω στροφή", "έξω στροφή", "λίκνισμα πίσω", "αεροπλάνο", "μεταφορές cossack", "λίκνισμα βατράχου"]],
  ["shoulder", "Shoulder", "ώμου", "Ώμοι", ["CARs", "Wall Slide", "Pass-Through", "Scapular Push-Up", "Prone Swimmer", "Wall Angel", "Floor Slide", "Sleeper Rotation"],
    ["κυκλικές κινήσεις (CARs)", "ολίσθηση στον τοίχο", "περάσματα με ραβδί", "κάμψεις ωμοπλατών", "κολυμβητής μπρούμυτα", "άγγελος στον τοίχο", "ολίσθηση στο έδαφος", "στροφές sleeper"]],
  ["tspine", "Thoracic", "θωρακικής", "Πλάτη", ["Open Book", "Extension on Foam Roller", "Quadruped Rotation", "Cat-Camel", "Bench Extension", "Side-Lying Windmill", "Seated Rotation", "Prayer Stretch"],
    ["ανοιχτό βιβλίο", "έκταση σε κύλινδρο", "στροφή στα τέσσερα", "γάτα-καμήλα", "έκταση σε πάγκο", "ανεμόμυλος στο πλάι", "στροφή καθιστός", "έκταση προσευχής"]],
  ["ankle", "Ankle", "αστραγάλου", "Γάμπες", ["CARs", "Knee-to-Wall", "Banded Dorsiflexion", "Alphabet", "Rocking", "Heel Walk", "Toe Walk", "Inversion-Eversion"],
    ["κυκλικές κινήσεις (CARs)", "γόνατο στον τοίχο", "ραχιαία κάμψη με λάστιχο", "αλφάβητο", "λίκνισμα", "βάδισμα στις φτέρνες", "βάδισμα στα δάχτυλα", "έσω-έξω στροφή"]],
  ["wrist", "Wrist", "καρπού", "Πήχεις", ["CARs", "Rocks", "Push-Up Position Rocks", "Flexion-Extension", "Circles", "Fist Rolls"],
    ["κυκλικές κινήσεις (CARs)", "λίκνισμα", "λίκνισμα σε θέση κάμψης", "κάμψη-έκταση", "κύκλοι", "κυλίσματα γροθιάς"]],
  ["spine", "Spine", "σπονδυλικής", "Μέση", ["Cat-Cow", "Segmental Roll-Down", "Jefferson Curl", "Pelvic Tilts", "Child's Pose Rock", "Cobra", "Sphinx", "Thread-the-Needle"],
    ["γάτα-αγελάδα", "τμηματικό ρολάρισμα", "Jefferson curl", "κλίσεις λεκάνης", "λίκνισμα σε θέση παιδιού", "κόμπρα", "σφίγγα", "thread the needle"]],
  ["knee", "Knee", "γονάτου", "Τετρακέφαλοι", ["Heel Slides", "Terminal Extension", "Deep Squat Rock", "Patellar Mobilization", "Prone Hang", "Wall Slide"],
    ["ολίσθηση φτέρνας", "τελική έκταση", "λίκνισμα σε βαθύ κάθισμα", "κινητοποίηση επιγονατίδας", "κρέμαση μπρούμυτα", "ολίσθηση στον τοίχο"]],
  ["neck", "Neck", "αυχένα", "Αυχένας", ["CARs", "Chin Tuck", "Rotation", "Side Bend", "Isometric Holds", "Nod"],
    ["κυκλικές κινήσεις (CARs)", "ανάσυρση πηγουνιού", "στροφές", "πλάγιες κάμψεις", "ισομετρικά κρατήματα", "κατάνευση"]],
];
for (const [id, en, el, group, kinds, kindsEl] of JOINTS)
  F({ id: `mob-${id}`, en: `${en} Mobility`, el: `κινητικότητα ${el}`, group, level: "b", cat: "Κινητικότητα", imps: ["bw", "bd", "fb"],
    name: ({ base, c, imp }) => [base, ":", c.kind.el, imp].filter(Boolean).join(" ").replace(" :", ":"),
    how: cue("Κινήσου αργά και ελεγχόμενα σε όλο το διαθέσιμο εύρος χωρίς πόνο, με ήρεμη αναπνοή. 6-10 επαναλήψεις ή 30-60″ ανά πλευρά.", "Move slowly and with control through your full pain-free range, breathing calmly. 6-10 reps or 30-60″ per side."),
    axes: [{ key: "kind", opts: kinds.map((k, i) => O(`k${i}`, k, kindsEl[i])) }, { key: "x", opts: [STD, O("active", "Active End-Range", "ενεργητικό τέλος εύρους", { lvl: "i", cue: cue("Στο τέλος του εύρους σφίξε τους μύες που κρατούν τη θέση για 5-10″.", "At end range contract the muscles holding the position for 5-10″.") })] }],
    when: (c) => !(c.imp === "fb" && !["tspine", "spine", "hip"].includes(id)) && !(c.imp !== "bw" && c.x.id !== "std") });

// ---------------------------------------------------------------- αυτομάλαξη
const ROLL = [["quads", "Quads", "τετρακέφαλων", "Τετρακέφαλοι"], ["hams", "Hamstrings", "οπισθίων μηριαίων", "Οπίσθιοι μηριαίοι"], ["calves", "Calves", "γάμπας", "Γάμπες"], ["glutes", "Glutes", "γλουτών", "Γλουτοί"], ["adductors", "Adductors", "προσαγωγών", "Προσαγωγοί"],
  ["itb", "Outer Thigh", "έξω μηρού", "Τετρακέφαλοι"], ["tspine", "Upper Back", "πάνω πλάτης", "Πλάτη"], ["lats", "Lats", "πλατέων", "Πλάτη"], ["pecs", "Pecs", "στήθους", "Στήθος"], ["feet", "Feet", "πέλματος", "Γάμπες"], ["forearms", "Forearms", "πήχεων", "Πήχεις"], ["shins", "Shins", "κνήμης", "Γάμπες"], ["hipflex", "Hip Flexors", "καμπτήρων ισχίου", "Κινητικότητα"], ["traps", "Upper Traps", "τραπεζοειδή", "Ώμοι"]];
for (const [id, en, el, group] of ROLL)
  F({ id: `roll-${id}`, en: `${en} Self-Massage`, el: `αυτομάλαξη ${el}`, group, level: "b", cat: "Αποκατάσταση", imps: ["bw"],
    how: cue("Κύλησε αργά πάνω στον μυ 60-90″, σταματώντας 20-30″ στα πιο ευαίσθητα σημεία, χωρίς να πιέζεις αρθρώσεις ή οστά.", "Roll slowly over the muscle for 60-90″, pausing 20-30″ on tender spots, without pressing on joints or bone."),
    axes: [{ key: "tool", opts: [O("roller", "Foam Roller", "με κύλινδρο"), O("ball", "Lacrosse Ball", "με μπαλάκι", { when: () => !["quads", "itb", "tspine", "hams", "adductors"].includes(id) || ["glutes"].includes(id) }), O("stick", "Massage Stick", "με ραβδί", { when: () => ["quads", "hams", "calves", "itb", "adductors", "shins"].includes(id) }), O("gun", "Massage Gun", "με πιστόλι μασάζ")] }] });

// ---------------------------------------------------------------- ισορροπία
F({ id: "balance", en: "Single-Leg Balance", el: "ισορροπία σε ένα πόδι", group: "Ισορροπία", sec: ["Γάμπες", "Γλουτοί"], level: "b", cat: "Ισορροπία", imps: ["bw", "mb", "db", "bd"],
  how: cue("Στάσου σε ένα πόδι με ελαφρά λυγισμένο γόνατο, λεκάνη ίσια και βλέμμα σταθερό, και εκτέλεσε την παραλλαγή χωρίς να ακουμπήσει το άλλο πόδι.", "Stand on one leg with a soft knee, level pelvis and steady gaze, and perform the variation without the other foot touching down."),
  axes: [{ key: "surface", pre: true, opts: [STD, O("foam", "Foam Pad", "σε αφρώδες μαξιλάρι", { lvl: "i" }), O("bosu", "BOSU", "σε BOSU", { lvl: "i" }), O("eyes", "Eyes-Closed", "με κλειστά μάτια", { lvl: "i" })] },
    { key: "task", opts: [STD, O("reach", "Star Reach", "με προσεγγίσεις αστεριού"), O("toss", "Ball Toss", "με πάσες μπάλας", { only: ["mb"] }), O("rdl", "Reach to Floor", "με άγγιγμα εδάφους"), O("swing", "Leg Swing", "με αιώρηση ποδιού", { only: ["bw"] }), O("pert", "Band Perturbation", "με τράβηγμα λάστιχου", { only: ["bd"] }), O("clock", "Clock Taps", "με αγγίγματα ρολογιού", { only: ["bw"] }), O("press", "Overhead Press", "με πίεση πάνω", { only: ["db"] })] }],
  when: (c) => !(c.imp !== "bw" && c.task.id === "std") });
F({ id: "tandem", en: "Gait & Balance Drill", el: "άσκηση βάδισης και ισορροπίας", group: "Ισορροπία", level: "b", cat: "Ισορροπία", imps: ["bw"],
  name: ({ c }) => c.type.el,
  how: cue("Εκτέλεσε την άσκηση κοντά σε τοίχο ή σταθερό στήριγμα, με αργό ρυθμό και ψηλό κορμό.", "Perform the drill near a wall or sturdy support, at a slow pace with a tall posture."),
  axes: [{ key: "type", opts: [O("tandem", "Tandem Walk", "βάδισμα σε γραμμή"), O("tandemst", "Tandem Stance", "στάση σε γραμμή"), O("back", "Backward Walk", "βάδισμα προς τα πίσω"), O("side", "Side Stepping", "πλάγια βήματα"), O("heel", "Heel-to-Toe Walk", "βάδισμα φτέρνα-δάχτυλα"), O("march", "High-Knee March", "βάδισμα με ψηλά γόνατα"), O("obst", "Obstacle Step-Over", "βήματα πάνω από εμπόδια"), O("turn", "180° Turns", "στροφές 180°")] },
    { key: "x", opts: [STD, O("head", "With Head Turns", "με στροφές κεφαλιού", { lvl: "i" }), O("dual", "Dual-Task", "με ταυτόχρονη νοητική εργασία", { lvl: "i" })] }] });
F({ id: "sts", en: "Sit-to-Stand", el: "σηκώματα από καρέκλα", group: "Τετρακέφαλοι", sec: ["Γλουτοί"], level: "b", cat: "Λειτουργική", imps: ["bw", "db", "kb", "mb", "bd"],
  how: cue("Κάθισε στην άκρη μιας σταθερής καρέκλας, φέρε το σώμα μπροστά πάνω από τα πέλματα και σήκω όρθιος χωρίς χέρια, και κάθισε αργά.", "Sit at the edge of a sturdy chair, bring your body forward over your feet and stand up without using your hands, then sit down slowly."),
  axes: [{ key: "x", opts: [STD, O("low", "Low Seat", "από χαμηλό κάθισμα", { lvl: "i" }), O("split", "Staggered Feet", "με πόδια σε διάσταση"), O("single", "Single-Leg", "με ένα πόδι", { lvl: "a", only: ["bw"] })] }, { key: "t", opts: [STD, O("tempo", "3-Second Lowering", "αργό κάθισμα 3″"), O("fast", "Fast Rise", "γρήγορο σήκωμα", { cue: cue("Σήκω όσο πιο γρήγορα μπορείς: εκπαιδεύει την ισχύ, σημαντική για την αποφυγή πτώσεων.", "Stand as fast as you can: trains power, important for preventing falls.") })] }] });
F({ id: "breath", en: "Breathing Drill", el: "άσκηση αναπνοής", group: "Κοιλιακοί", level: "b", cat: "Αποκατάσταση", imps: ["bw"],
  name: ({ c }) => c.type.el,
  how: cue("Σε άνετη θέση, ανάπνεε από τη μύτη με αργό ρυθμό ακολουθώντας το μοτίβο της άσκησης. Τα πλευρά ανοίγουν πλάγια, οι ώμοι μένουν χαλαροί.", "In a comfortable position, breathe through your nose at a slow pace following the drill's pattern. The ribs expand sideways, the shoulders stay relaxed."),
  axes: [{ key: "type", opts: [O("dia", "Diaphragmatic Breathing", "διαφραγματική αναπνοή"), O("box", "Box Breathing", "αναπνοή κουτιού 4-4-4-4"), O("90", "90/90 Breathing", "αναπνοή 90/90"), O("crocodile", "Crocodile Breathing", "αναπνοή κροκόδειλου"), O("balloon", "Balloon Breathing", "αναπνοή με μπαλόνι"), O("long", "Long Exhale", "παρατεταμένη εκπνοή"), O("lateral", "Lateral Rib Breathing", "πλάγια πλευρική αναπνοή"), O("pelvic", "Pelvic Floor Breathing", "αναπνοή πυελικού εδάφους")] },
    { key: "pos", opts: [STD, O("supine", "Supine", "ανάσκελα"), O("seated", "Seated", "καθιστός")] }] });
