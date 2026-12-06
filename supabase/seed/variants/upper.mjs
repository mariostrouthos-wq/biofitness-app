// Στήθος, πλάτη, ώμοι, χέρια.
import { F, b, STD, tech, side } from "./lib.mjs";

const O = (id, en, el, x = {}) => ({ id, en, el, ...x });
const cue = b;

// ---------------------------------------------------------------- στήθος
const BENCH_ANGLE = { key: "angle", pre: true, opts: [STD,
  O("incline", "Incline", "σε κεκλιμένο πάγκο", { grp: "Στήθος", cue: cue("Πάγκος στις 30-45°: δουλεύει περισσότερο το πάνω στήθος και τους πρόσθιους δελτοειδείς.", "Bench at 30-45°: more upper chest and front delts.") }),
  O("lowinc", "Low-Incline", "σε πάγκο χαμηλής κλίσης", { not: ["sm"], cue: cue("Πάγκος στις 15-20°: ενδιάμεσο ανάμεσα σε επίπεδο και κεκλιμένο.", "Bench at 15-20°: between flat and incline.") }),
  O("decline", "Decline", "σε αρνητικό πάγκο", { lvl: "i", cue: cue("Πάγκος με κλίση προς τα κάτω (15-30°) και πόδια κλειδωμένα: έμφαση στο κάτω στήθος.", "Bench tilted down (15-30°) with feet locked: emphasis on the lower chest.") }),
] };
const BENCH_GRIP = { key: "grip", opts: [STD,
  O("close", "Close Grip", "κλειστή λαβή", { only: ["bb", "sm", "ez"], cue: cue("Χέρια στο πλάτος των ώμων, αγκώνες κοντά στο σώμα: περισσότερη δουλειά για τα τρικέφαλα.", "Hands shoulder-width, elbows close: more triceps work.") }),
  O("wide", "Wide Grip", "φαρδιά λαβή", { only: ["bb", "sm"], lvl: "i", cue: cue("Χέρια λίγο πιο ανοιχτά από το συνηθισμένο: περισσότερο στήθος, μικρότερο εύρος.", "Hands a little wider than usual: more chest, shorter range.") }),
  O("neutral", "Neutral Grip", "ουδέτερη λαβή", { only: ["db", "kb"], cue: cue("Παλάμες η μία απέναντι στην άλλη: πιο φιλικό για τους ώμους.", "Palms facing each other: friendlier on the shoulders.") }),
  O("reverse", "Reverse Grip", "ανάποδη λαβή", { only: ["bb", "sm", "db"], lvl: "a", cue: cue("Παλάμες προς το πρόσωπο: έμφαση στο πάνω στήθος. Χρησιμοποίησε βοηθό ή ασφάλειες.", "Palms facing you: upper-chest emphasis. Use a spotter or safeties.") }),
] };
F({ id: "bench", en: "Bench Press", el: "πιέσεις στήθους", group: "Στήθος", sec: ["Τρικέφαλα", "Ώμοι"], level: "b", imps: ["bb", "db", "sm", "kb"],
  name: ({ base, pre, imp }) => [base, ...(pre.length ? pre : ["σε επίπεδο πάγκο"]), imp].join(" "),
  how: cue("Ξάπλωσε στον πάγκο με τα πέλματα σταθερά στο έδαφος και τις ωμοπλάτες τραβηγμένες πίσω και κάτω. Κατέβασε το βάρος ελεγχόμενα προς το στήθος με τους αγκώνες περίπου στις 45° και σπρώξε μέχρι να τεντωθούν τα χέρια.",
    "Lie on the bench with feet planted and shoulder blades pulled back and down. Lower the weight under control to your chest with elbows at about 45°, then press until your arms are straight."),
  axes: [BENCH_ANGLE, BENCH_GRIP, side("arm", ["db", "kb"], true), tech("pause", "tempo", "half", "banded", "partial")] });
F({ id: "floorpress", en: "Floor Press", el: "πιέσεις από το έδαφος", group: "Στήθος", sec: ["Τρικέφαλα"], level: "b", imps: ["bb", "db", "kb", "sb"],
  how: cue("Ξάπλωσε στο έδαφος με λυγισμένα γόνατα. Κατέβασε το βάρος μέχρι να ακουμπήσουν απαλά οι αγκώνες στο πάτωμα, κάνε στιγμιαία παύση και σπρώξε προς τα πάνω.",
    "Lie on the floor with knees bent. Lower the weight until your elbows touch the floor gently, pause briefly, then press up."),
  axes: [{ key: "grip", opts: [STD, O("close", "Close Grip", "κλειστή λαβή", { only: ["bb"] }), O("neutral", "Neutral Grip", "ουδέτερη λαβή", { only: ["db", "kb"] })] }, side("arm", ["db", "kb"], true), tech("pause", "tempo")] });
F({ id: "fly", en: "Chest Fly", el: "ανοίγματα στήθους", group: "Στήθος", sec: ["Ώμοι"], level: "b", imps: ["db", "cb", "bd", "mc", "trx", "rg"],
  how: cue("Με ελαφρά λυγισμένους αγκώνες, άνοιξε τα χέρια σε τόξο μέχρι να νιώσεις τέντωμα στο στήθος και φέρε τα ξανά μπροστά σαν να αγκαλιάζεις ένα βαρέλι.",
    "With elbows slightly bent, open your arms in an arc until you feel a stretch in the chest, then bring them together as if hugging a barrel."),
  axes: [{ key: "angle", pre: true, opts: [STD,
    O("incline", "Incline", "σε κεκλιμένο πάγκο", { only: ["db", "cb"] }), O("decline", "Decline", "σε αρνητικό πάγκο", { only: ["db"] }),
    O("high", "High-to-Low", "από ψηλά προς τα κάτω", { only: ["cb", "bd"], cue: cue("Τροχαλίες ψηλά: τα χέρια κατεβαίνουν προς τη μέση, έμφαση στο κάτω στήθος.", "Pulleys high: hands sweep down towards the hips, lower-chest emphasis.") }),
    O("low", "Low-to-High", "από χαμηλά προς τα πάνω", { only: ["cb", "bd"], cue: cue("Τροχαλίες χαμηλά: τα χέρια ανεβαίνουν στο ύψος των ματιών, έμφαση στο πάνω στήθος.", "Pulleys low: hands rise to eye level, upper-chest emphasis.") }),
    O("seated", "Seated", "καθιστός", { only: ["cb", "mc"] }), O("floor", "Floor", "στο έδαφος", { only: ["db"], cue: cue("Στο έδαφος οι αγκώνες σταματούν στο πάτωμα: ασφαλέστερο εύρος.", "On the floor the elbows stop at the ground: a safer range.") })] },
    side("arm", ["cb", "bd", "mc"]), tech("pause", "tempo", "partial")] });
F({ id: "cpress", en: "Chest Press", el: "πιέσεις στήθους", group: "Στήθος", sec: ["Τρικέφαλα", "Ώμοι"], level: "b", imps: ["mc", "cb", "bd", "lm"],
  how: cue("Με την πλάτη σταθερή και το στήθος ψηλά, σπρώξε τις λαβές μπροστά μέχρι σχεδόν να τεντωθούν τα χέρια και γύρνα αργά μέχρι οι αγκώνες να έρθουν λίγο πίσω από τον κορμό.",
    "With your back steady and chest up, press the handles forward until your arms are nearly straight, then return slowly until your elbows are just behind your torso."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("standing", "Standing", "όρθιος", { only: ["cb", "bd", "lm"] }), O("split", "Split-Stance", "σε διάσταση", { only: ["cb", "bd", "lm"] }), O("halfk", "Half-Kneeling", "σε μισό γονάτισμα", { only: ["cb", "lm"] }), O("incline", "Incline", "κεκλιμένες", { only: ["mc"] }), O("decline", "Decline", "αρνητικές", { only: ["mc"] })] },
    side("arm", null, true), tech("pause", "tempo")] });
const PUSHUP_POS = { key: "pos", pre: true, opts: [STD,
  O("incline", "Incline", "με χέρια ψηλά", { cue: cue("Χέρια σε πάγκο ή κουτί: πιο εύκολη παραλλαγή.", "Hands on a bench or box: an easier version.") }),
  O("decline", "Decline", "με πόδια ψηλά", { lvl: "i", cue: cue("Πόδια σε πάγκο: περισσότερο βάρος στα χέρια και στο πάνω στήθος.", "Feet on a bench: more load on the arms and upper chest.") }),
  O("knee", "Kneeling", "στα γόνατα", { cue: cue("Στήριξη στα γόνατα με ευθεία γραμμή από τα γόνατα ως το κεφάλι.", "Supported on the knees with a straight line from knees to head.") }),
  O("deficit", "Deficit", "με αυξημένο εύρος", { lvl: "i", cue: cue("Χέρια πάνω σε δίσκους ή λαβές ώστε το στήθος να κατεβαίνει πιο χαμηλά.", "Hands on plates or handles so the chest drops lower.") }),
] };
F({ id: "pushup", en: "Push-Up", el: "κάμψεις", group: "Στήθος", sec: ["Τρικέφαλα", "Ώμοι", "Κοιλιακοί"], level: "b", imps: ["bw", "trx", "rg", "mb", "fb", "bd"], impCue: true,
  how: cue("Χέρια λίγο πιο ανοιχτά από τους ώμους, σώμα σε ευθεία γραμμή με σφιγμένους γλουτούς και κοιλιακούς. Κατέβασε το στήθος κοντά στο έδαφος με τους αγκώνες στις 45° και σπρώξε προς τα πάνω.",
    "Hands slightly wider than shoulders, body in a straight line with glutes and abs tight. Lower your chest close to the floor with elbows at 45°, then push back up."),
  axes: [PUSHUP_POS,
    { key: "hand", opts: [STD, O("wide", "Wide", "φαρδιά", { only: ["bw"] }), O("diamond", "Diamond", "διαμάντι", { only: ["bw", "mb"], cue: cue("Χέρια κάτω από το στήθος, οι αντίχειρες και οι δείκτες ενώνονται: έμφαση στα τρικέφαλα.", "Hands under the chest with thumbs and index fingers touching: triceps emphasis.") }),
      O("stagger", "Staggered Hands", "χέρια σε διαφορετικό ύψος", { only: ["bw"] }), O("archer", "Archer", "τοξότη", { only: ["bw", "rg"], lvl: "a", cue: cue("Το βάρος πηγαίνει στο ένα χέρι ενώ το άλλο μένει τεντωμένο στο πλάι.", "Shift your weight onto one arm while the other stays straight out to the side.") }),
      O("fist", "Knuckle", "στις γροθιές", { only: ["bw"] }), O("pike", "Pike", "pike", { only: ["bw"], grp: "Ώμοι", cue: cue("Ισχία ψηλά σε σχήμα Λ: το κεφάλι κατεβαίνει μπροστά από τα χέρια, έμφαση στους ώμους.", "Hips high in an inverted V: your head lowers in front of your hands, shoulder emphasis.") }),
      O("hindu", "Hindu", "hindu", { only: ["bw"], lvl: "i" }), O("spider", "Spiderman", "spiderman", { only: ["bw"], lvl: "i", cue: cue("Σε κάθε κατέβασμα φέρνεις το γόνατο προς τον αγκώνα της ίδιας πλευράς.", "On each descent bring a knee towards the elbow on the same side.") }),
      O("plyo", "Plyometric", "εκρηκτικές", { only: ["bw"], lvl: "a", cue: cue("Σπρώξε τόσο δυνατά ώστε τα χέρια να φύγουν από το έδαφος· προσγειώσου μαλακά.", "Push hard enough for your hands to leave the floor; land softly.") }),
      O("tap", "Shoulder Tap", "με άγγιγμα ώμου", { only: ["bw"], cue: cue("Στο πάνω σημείο άγγιξε τον αντίθετο ώμο χωρίς να στρίψει η λεκάνη.", "At the top tap the opposite shoulder without the hips rotating.") })] },
    tech("pause", "tempo", "half")] });
F({ id: "dip", en: "Dip", el: "βυθίσεις", group: "Στήθος", sec: ["Τρικέφαλα", "Ώμοι"], level: "i", imps: ["bw", "rg", "mc"],
  how: cue("Στηρίξου με τεντωμένα χέρια, ώμοι μακριά από τα αυτιά. Λύγισε τους αγκώνες μέχρι οι ώμοι να φτάσουν περίπου στο ύψος των αγκώνων και σπρώξε προς τα πάνω.",
    "Support yourself on straight arms, shoulders away from your ears. Bend your elbows until your shoulders are about level with your elbows, then press up."),
  axes: [{ key: "lean", opts: [STD, O("chest", "Chest Lean", "κλίση μπροστά", { cue: cue("Κορμός με κλίση μπροστά και αγκώνες λίγο ανοιχτοί: περισσότερο στήθος.", "Torso leaning forward with elbows slightly flared: more chest.") }), O("upright", "Upright", "όρθιος κορμός", { grp: "Τρικέφαλα", cue: cue("Κορμός κάθετος και αγκώνες κοντά: περισσότερα τρικέφαλα.", "Torso vertical and elbows tucked: more triceps.") })] },
    { key: "load", opts: [STD, O("assist", "Band-Assisted", "με βοήθεια λάστιχου", { only: ["bw"], lvl: "b" }), O("neg", "Negative", "μόνο κατέβασμα", { only: ["bw", "rg"] }), O("weighted", "Weighted", "με επιπλέον βάρος", { only: ["bw", "rg"], lvl: "a" })] }, tech("pause", "tempo")] });
F({ id: "benchdip", en: "Bench Dip", el: "βυθίσεις σε πάγκο", group: "Τρικέφαλα", sec: ["Στήθος", "Ώμοι"], level: "b", imps: ["bw"],
  how: cue("Χέρια στην άκρη του πάγκου πίσω σου, δάχτυλα μπροστά. Κατέβασε τη λεκάνη λυγίζοντας τους αγκώνες ως τις 90° και σπρώξε πάνω.", "Hands on the bench edge behind you, fingers forward. Lower your hips by bending the elbows to 90°, then press up."),
  axes: [{ key: "legs", opts: [STD, O("bent", "Knees Bent", "λυγισμένα γόνατα"), O("elev", "Feet Elevated", "πόδια ψηλά", { lvl: "i" }), O("plate", "Plate on Lap", "δίσκος στα πόδια", { lvl: "a" })] }, tech("pause", "tempo")] });
F({ id: "svend", en: "Squeeze Press", el: "πιέσεις με σφίξιμο", group: "Στήθος", sec: ["Τρικέφαλα"], level: "b", imps: ["db", "pl", "kb", "mb"],
  how: cue("Κράτα το βάρος μπροστά στο στήθος πιέζοντας τις παλάμες μεταξύ τους. Σπρώξε μπροστά συνεχίζοντας να πιέζεις και επέστρεψε αργά.", "Hold the weight at chest height, squeezing your palms together. Press forward while keeping the squeeze and return slowly."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("incline", "Incline", "σε κεκλιμένο πάγκο", { only: ["db"] }), O("standing", "Standing", "όρθιος", { not: ["db"] })] }, tech("pause", "tempo", "iso")] });

// ---------------------------------------------------------------- πλάτη
const ROW_GRIP = { key: "grip", opts: [STD,
  O("under", "Underhand", "ύπτια λαβή", { only: ["bb", "sm", "cb", "ez"], cue: cue("Παλάμες προς τα πάνω: περισσότερη δουλειά για τους πλατείς και τους δικέφαλους.", "Palms up: more lats and biceps.") }),
  O("wide", "Wide Grip", "φαρδιά λαβή", { only: ["bb", "sm", "cb", "mc"], cue: cue("Φαρδιά λαβή και αγκώνες ανοιχτοί: έμφαση στο πάνω μέρος της πλάτης και στους οπίσθιους δελτοειδείς.", "Wide grip with elbows out: upper-back and rear-delt emphasis.") }),
  O("neutral", "Neutral Grip", "ουδέτερη λαβή", { only: ["db", "kb", "cb", "mc", "trx", "rg"] }),
  O("rope", "Rope", "με σχοινί", { only: ["cb"] }),
] };
F({ id: "bentrow", en: "Bent-Over Row", el: "κωπηλατική σε κάμψη", group: "Πλάτη", sec: ["Δικέφαλα", "Ώμοι", "Μέση"], level: "i", imps: ["bb", "db", "kb", "sm", "bd", "lm"],
  how: cue("Λύγισε από τα ισχία με ελαφρώς λυγισμένα γόνατα και ουδέτερη μέση, κορμός περίπου στις 45°. Τράβηξε το βάρος προς την κοιλιά οδηγώντας με τους αγκώνες και κατέβασέ το ελεγχόμενα.",
    "Hinge at the hips with soft knees and a neutral spine, torso at about 45°. Pull the weight towards your belly leading with the elbows, then lower it under control."),
  axes: [{ key: "style", pre: true, opts: [STD, O("pendlay", "Pendlay", "τύπου Pendlay", { only: ["bb"], lvl: "a", cue: cue("Κορμός παράλληλος με το έδαφος· η μπάρα ξεκινά από το πάτωμα σε κάθε επανάληψη.", "Torso parallel to the floor; the bar starts from the floor every rep.") }), O("yates", "Yates", "τύπου Yates", { only: ["bb"], cue: cue("Κορμός πιο όρθιος (περίπου 70°) και ύπτια λαβή.", "More upright torso (about 70°) and an underhand grip.") }), O("seal", "Seal", "σε ψηλό πάγκο", { only: ["bb", "db"], cue: cue("Μπρούμυτα σε ψηλό πάγκο: η μέση δεν φορτίζεται.", "Lying face down on a high bench: no load on the lower back.") })] },
    ROW_GRIP, side("arm", ["db", "kb", "bd", "lm"], true), tech("pause", "tempo")] });
F({ id: "onearmrow", en: "Supported Row", el: "κωπηλατική με στήριξη", group: "Πλάτη", sec: ["Δικέφαλα", "Ώμοι"], level: "b", imps: ["db", "kb", "cb", "bd"],
  how: cue("Στηρίξου με το ένα χέρι και γόνατο σε πάγκο, πλάτη ίσια. Τράβηξε το βάρος προς το ισχίο με τον αγκώνα κοντά στο σώμα και κατέβασέ το μέχρι να τεντωθεί ο ώμος.",
    "Brace one hand and knee on a bench with a flat back. Row the weight towards your hip with the elbow close, then lower until the shoulder stretches."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("tripod", "Tripod", "σε τρίποδη στάση"), O("kroc", "Kroc", "τύπου Kroc", { only: ["db"], lvl: "a", cue: cue("Βαριές, πολλές επαναλήψεις (15-25) με ελαφρώς χαλαρότερη τεχνική για ένταση.", "Heavy, high reps (15-25) with slightly looser form for intensity.") })] },
    tech("pause", "tempo", "partial")] });
F({ id: "chestrow", en: "Chest-Supported Row", el: "κωπηλατική με στήριξη στήθους", group: "Πλάτη", sec: ["Δικέφαλα", "Ώμοι"], level: "b", imps: ["db", "kb", "mc", "bb"],
  how: cue("Μπρούμυτα σε κεκλιμένο πάγκο ή στο μαξιλάρι του μηχανήματος. Τράβηξε τους αγκώνες πίσω σφίγγοντας τις ωμοπλάτες και επέστρεψε μέχρι να τεντωθούν τα χέρια.",
    "Lie face down on an incline bench or the machine pad. Drive your elbows back squeezing the shoulder blades, then return until your arms are straight."),
  axes: [ROW_GRIP, side("arm", ["db", "kb", "mc"], true), tech("pause", "tempo")] });
F({ id: "cablerow", en: "Seated Row", el: "κωπηλατική καθιστός", group: "Πλάτη", sec: ["Δικέφαλα", "Ώμοι"], level: "b", imps: ["cb", "mc", "bd"],
  how: cue("Κάθισε με τον κορμό όρθιο και τα γόνατα ελαφρώς λυγισμένα. Τράβηξε τη λαβή προς την κοιλιά φέρνοντας τις ωμοπλάτες πίσω και άφησε τα χέρια να τεντωθούν ελεγχόμενα.",
    "Sit tall with knees slightly bent. Pull the handle to your belly bringing the shoulder blades back, then let your arms extend under control."),
  axes: [ROW_GRIP, side("arm", null), { key: "height", opts: [STD, O("high", "High Row", "ψηλή τροχιά", { cue: cue("Τράβηξε στο ύψος του στήθους με ανοιχτούς αγκώνες για το πάνω μέρος της πλάτης.", "Pull to chest height with elbows out for the upper back.") })] }, tech("pause", "tempo")] });
F({ id: "tbarrow", en: "T-Bar Row", el: "κωπηλατική T-bar", group: "Πλάτη", sec: ["Δικέφαλα", "Μέση"], level: "i", imps: ["lm", "mc"],
  how: cue("Πάτα πάνω από τη μπάρα, λύγισε από τα ισχία με ίσια πλάτη και τράβηξε τη λαβή προς το στήθος.", "Straddle the bar, hinge with a flat back and row the handle to your chest."),
  axes: [{ key: "grip", opts: [STD, O("wide", "Wide Grip", "φαρδιά λαβή"), O("neutral", "Close Neutral Grip", "στενή ουδέτερη λαβή")] }, tech("pause", "tempo")] });
F({ id: "invrow", en: "Inverted Row", el: "ανάστροφη κωπηλατική", group: "Πλάτη", sec: ["Δικέφαλα", "Κοιλιακοί"], level: "b", imps: ["bw", "trx", "rg", "sm"],
  how: cue("Κρεμάσου κάτω από μπάρα ή ιμάντες με το σώμα ευθύ. Τράβηξε το στήθος προς τα χέρια σφίγγοντας τις ωμοπλάτες και κατέβα αργά.", "Hang under a bar or straps with your body straight. Pull your chest to your hands squeezing the shoulder blades, then lower slowly."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("feet", "Feet-Elevated", "με πόδια ψηλά", { lvl: "i" }), O("bent", "Bent-Knee", "με λυγισμένα γόνατα")] },
    { key: "grip", opts: [STD, O("under", "Underhand", "ύπτια λαβή", { only: ["bw", "sm"] }), O("wide", "Wide Grip", "φαρδιά λαβή", { only: ["bw", "sm"] }), O("neutral", "Neutral Grip", "ουδέτερη λαβή", { only: ["trx", "rg"] })] },
    side("arm", ["trx", "rg"]), tech("pause", "tempo")] });
F({ id: "renegade", en: "Renegade Row", el: "κωπηλατική σε σανίδα", group: "Πλάτη", sec: ["Κοιλιακοί", "Στήθος"], level: "i", imps: ["db", "kb"],
  how: cue("Σε θέση σανίδας πάνω στα βάρη με ανοιχτά πόδια. Τράβηξε το ένα βάρος στο πλευρό χωρίς να στρίψει η λεκάνη, άφησέ το και άλλαξε χέρι.", "In a plank on the weights with feet wide. Row one weight to your side without the hips rotating, set it down and switch."),
  axes: [{ key: "x", opts: [STD, O("push", "With Push-Up", "με κάμψη"), O("knee", "Kneeling", "στα γόνατα", { lvl: "b" })] }, tech("pause", "tempo")] });
const PD_GRIP = { key: "grip", opts: [STD,
  O("close", "Close Neutral Grip", "στενή ουδέτερη λαβή", { cue: cue("Λαβή V με τις παλάμες αντικριστά: μεγαλύτερο εύρος για τους πλατείς.", "V-handle with palms facing: longer range for the lats.") }),
  O("under", "Underhand", "ύπτια λαβή", { cue: cue("Παλάμες προς εσένα, στο πλάτος των ώμων: περισσότεροι δικέφαλοι.", "Palms towards you, shoulder-width: more biceps.") }),
  O("wide", "Wide Grip", "φαρδιά λαβή"),
  O("neutral", "Wide Neutral Grip", "φαρδιά ουδέτερη λαβή"),
] };
F({ id: "pulldown", en: "Lat Pulldown", el: "έλξεις τροχαλίας", group: "Πλάτη", sec: ["Δικέφαλα", "Ώμοι"], level: "b", imps: ["cb", "mc", "bd"],
  how: cue("Κάθισε με τους μηρούς κάτω από τα μαξιλάρια και το στήθος ψηλά. Τράβηξε τη λαβή στο πάνω στήθος οδηγώντας με τους αγκώνες προς τα πλευρά και άφησε τα χέρια να τεντωθούν τελείως.",
    "Sit with thighs under the pads and chest up. Pull the handle to your upper chest driving the elbows down to your sides, then let your arms straighten fully."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("kneel", "Kneeling", "γονατιστός", { only: ["cb", "bd"] }), O("half", "Half-Kneeling", "σε μισό γονάτισμα", { only: ["cb", "bd"] })] }, PD_GRIP, side("arm", ["cb", "mc", "bd"]), tech("pause", "tempo")] });
F({ id: "pullup", en: "Pull-Up", el: "έλξεις μονόζυγου", group: "Πλάτη", sec: ["Δικέφαλα", "Πήχεις", "Κοιλιακοί"], level: "i", imps: ["bw", "rg"],
  how: cue("Κρεμάσου με τεντωμένα χέρια και σφιγμένους κοιλιακούς. Τράβηξε τους αγκώνες προς τα πλευρά μέχρι το πηγούνι να περάσει τη μπάρα και κατέβα ελεγχόμενα ως το τέλος.",
    "Hang with straight arms and tight abs. Drive your elbows to your sides until your chin clears the bar, then lower under control all the way."),
  axes: [{ key: "grip", opts: [STD, O("wide", "Wide Grip", "φαρδιά λαβή"), O("neutral", "Neutral Grip", "ουδέτερη λαβή", { only: ["bw"] }), O("mixed", "Mixed Grip", "μικτή λαβή", { only: ["bw"] }), O("commando", "Commando", "commando", { only: ["bw"], lvl: "a" }), O("towel", "Towel Grip", "με πετσέτες", { only: ["bw"], lvl: "a", grp: "Πήχεις" })] },
    { key: "load", opts: [STD, O("band", "Band-Assisted", "με βοήθεια λάστιχου", { lvl: "b" }), O("neg", "Negative", "μόνο κατέβασμα", { lvl: "b", cue: cue("Ανέβα με άλμα ή σκαλί και κατέβα σε 3-5 δευτερόλεπτα.", "Jump or step to the top and lower over 3-5 seconds.") }), O("weighted", "Weighted", "με επιπλέον βάρος", { lvl: "a" }), O("lsit", "L-Sit", "με πόδια σε Γ", { lvl: "a", grp: "Κοιλιακοί" }), O("archer", "Archer", "τοξότη", { lvl: "a" }), O("scap", "Scapular", "ωμοπλατών", { lvl: "b", cue: cue("Μόνο οι ωμοπλάτες κινούνται: κατέβασέ τες και ανέβα λίγα εκατοστά με τεντωμένα χέρια.", "Only the shoulder blades move: pull them down and rise a few centimetres with straight arms.") })] },
    tech("pause", "tempo")] });
F({ id: "chinup", en: "Chin-Up", el: "έλξεις με ύπτια λαβή", group: "Πλάτη", sec: ["Δικέφαλα", "Πήχεις"], level: "i", imps: ["bw", "rg"],
  how: cue("Πιάσε τη μπάρα με τις παλάμες προς εσένα στο πλάτος των ώμων. Τράβηξε μέχρι το πηγούνι να περάσει τη μπάρα και κατέβα ελεγχόμενα.", "Grip the bar palms towards you, shoulder-width. Pull until your chin clears the bar, then lower under control."),
  axes: [{ key: "load", opts: [STD, O("band", "Band-Assisted", "με βοήθεια λάστιχου", { lvl: "b" }), O("neg", "Negative", "μόνο κατέβασμα", { lvl: "b" }), O("weighted", "Weighted", "με επιπλέον βάρος", { lvl: "a" }), O("close", "Close Grip", "κλειστή λαβή")] }, tech("pause", "tempo", "iso")] });
F({ id: "straightarm", en: "Straight-Arm Pulldown", el: "έλξεις με τεντωμένα χέρια", group: "Πλάτη", sec: ["Τρικέφαλα", "Κοιλιακοί"], level: "b", imps: ["cb", "bd"],
  how: cue("Με ελαφρά λυγισμένους αγκώνες και κορμό σε μικρή κλίση, φέρε τη λαβή από το ύψος του κεφαλιού ως τους μηρούς χρησιμοποιώντας μόνο τους πλατείς.", "With slightly bent elbows and a small forward lean, sweep the handle from head height to your thighs using only the lats."),
  axes: [{ key: "grip", opts: [STD, O("rope", "Rope", "με σχοινί", { only: ["cb"] }), O("single", "Single-Arm", "με ένα χέρι"), O("kneel", "Kneeling", "γονατιστός")] }, tech("pause", "tempo")] });
F({ id: "pullover", en: "Pullover", el: "pullover", group: "Πλάτη", sec: ["Στήθος", "Τρικέφαλα"], level: "i", imps: ["db", "bb", "ez", "kb", "cb", "mc"],
  how: cue("Ξαπλωμένος με τα χέρια σχεδόν τεντωμένα πάνω από το στήθος, κατέβασε το βάρος πίσω από το κεφάλι μέχρι να τεντωθούν οι πλατείς και φέρε το ξανά πάνω από το στήθος.", "Lying with arms almost straight above your chest, lower the weight behind your head until the lats stretch, then bring it back over your chest."),
  axes: [{ key: "pos", opts: [STD, O("cross", "Across Bench", "κάθετα στον πάγκο", { only: ["db"] }), O("floor", "Floor", "στο έδαφος", { only: ["db", "kb", "bb"] })] }, tech("pause", "tempo")] });
F({ id: "facepull", en: "Face Pull", el: "face pull", group: "Ώμοι", sec: ["Πλάτη"], level: "b", imps: ["cb", "bd"],
  how: cue("Με την τροχαλία στο ύψος των ματιών, τράβηξε το σχοινί προς το πρόσωπο ανοίγοντας τα χέρια και περιστρέφοντας τους ώμους προς τα έξω.", "With the pulley at eye level, pull the rope towards your face, splitting the hands and rotating the shoulders outwards."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("seated", "Seated", "καθιστός"), O("kneel", "Half-Kneeling", "σε μισό γονάτισμα"), O("lying", "Lying", "ξαπλωμένος", { only: ["cb"] })] }, tech("pause", "tempo")] });
F({ id: "revfly", en: "Reverse Fly", el: "ανάποδα ανοίγματα", group: "Ώμοι", sec: ["Πλάτη"], level: "b", imps: ["db", "cb", "bd", "mc", "trx", "kb"],
  how: cue("Με ελαφρά λυγισμένους αγκώνες, άνοιξε τα χέρια στο πλάι οδηγώντας με τα πίσω μέρη των ώμων, χωρίς να σηκώνεις τους ώμους προς τα αυτιά.", "With slightly bent elbows, open your arms out to the sides leading with the backs of the shoulders, without shrugging."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("bent", "Bent-Over", "σε κάμψη", { only: ["db", "kb", "bd"] }), O("incline", "Chest-Supported", "με στήριξη στήθους", { only: ["db", "kb"] }), O("seated", "Seated", "καθιστός", { only: ["db", "mc"] }), O("high", "High", "ψηλά", { only: ["cb"] })] }, side("arm", ["db", "cb", "bd", "kb"]), tech("pause", "tempo")] });
F({ id: "shrug", en: "Shrug", el: "ανασηκώσεις ώμων", group: "Ώμοι", sec: ["Αυχένας", "Πήχεις"], level: "b", imps: ["bb", "db", "tb", "sm", "cb", "mc", "kb"],
  how: cue("Με τα χέρια τεντωμένα, ανέβασε τους ώμους ίσια προς τα αυτιά, κράτα 1″ και κατέβασέ τους αργά.", "With straight arms, raise your shoulders straight up towards your ears, hold 1″ and lower slowly."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("behind", "Behind-the-Back", "πίσω από την πλάτη", { only: ["bb", "sm"] }), O("seated", "Seated", "καθιστός", { only: ["db"] }), O("incline", "Incline", "σε κεκλιμένο πάγκο", { only: ["db"], cue: cue("Μπρούμυτα σε κεκλιμένο πάγκο: έμφαση στο μέσο τραπεζοειδή.", "Face down on an incline bench: mid-trap emphasis.") })] }, side("arm", ["db", "cb", "kb"]), tech("pause", "tempo")] });
F({ id: "backext", en: "Back Extension", el: "εκτάσεις κορμού", group: "Μέση", sec: ["Γλουτοί", "Οπίσθιοι μηριαίοι"], level: "b", imps: ["bw", "pl", "bb", "bd", "db"],
  how: cue("Στον πάγκο εκτάσεων με τα ισχία στην άκρη του μαξιλαριού. Κατέβα λυγίζοντας από τα ισχία και ανέβα μέχρι το σώμα να γίνει ευθεία γραμμή, χωρίς υπερέκταση.", "On the extension bench with hips at the pad edge. Lower by bending at the hips, then rise until your body forms a straight line, without over-arching."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("90", "Horizontal", "οριζόντιες", { lvl: "i" })] }, { key: "x", opts: [STD, O("glute", "Glute Focus", "έμφαση γλουτών", { grp: "Γλουτοί", cue: cue("Πέλματα προς τα έξω και στρογγυλή ράχη: ο γλουτός κάνει τη δουλειά.", "Feet turned out and upper back rounded: the glutes do the work.") }), O("single", "Single-Leg", "με ένα πόδι", { lvl: "a" })] }, tech("pause", "tempo", "iso")] });
F({ id: "revhyper", en: "Reverse Hyperextension", el: "ανάποδες υπερεκτάσεις", group: "Γλουτοί", sec: ["Μέση", "Οπίσθιοι μηριαίοι"], level: "i", imps: ["mc", "bw", "fb", "bd"],
  how: cue("Μπρούμυτα με τη λεκάνη στην άκρη του πάγκου και τα πόδια κρεμασμένα. Σήκωσε τα πόδια μέχρι την ευθεία του σώματος σφίγγοντας τους γλουτούς και κατέβασέ τα αργά.", "Face down with your hips at the edge of the bench and legs hanging. Raise your legs to body level squeezing the glutes, then lower slowly."),
  axes: [{ key: "x", opts: [STD, O("single", "Single-Leg", "με ένα πόδι"), O("bent", "Bent-Knee", "με λυγισμένα γόνατα")] }, tech("pause", "tempo")] });

// ---------------------------------------------------------------- ώμοι
const OHP_POS = { key: "pos", pre: true, opts: [STD,
  O("seated", "Seated", "καθιστός", { not: ["lm"], cue: cue("Καθιστός με στήριξη στην πλάτη: λιγότερη συμμετοχή του κορμού.", "Seated with back support: less trunk involvement.") }),
  O("halfk", "Half-Kneeling", "σε μισό γονάτισμα", { only: ["db", "kb", "lm", "bd", "cb"], cue: cue("Στο ένα γόνατο, σφίξε το γλουτό του πίσω ποδιού για να μη λυγίσει η μέση.", "On one knee, squeeze the glute of the back leg so the lower back doesn't arch.") }),
  O("tallk", "Tall-Kneeling", "γονατιστός", { only: ["db", "kb", "bd"] }),
  O("zpress", "Z-Press", "Z-press", { only: ["bb", "db", "kb"], lvl: "a", cue: cue("Καθιστός στο έδαφος με τεντωμένα πόδια, χωρίς στήριξη: απαιτεί δυνατό κορμό και κινητικότητα.", "Seated on the floor with legs straight and no support: demands a strong trunk and mobility.") }),
] };
F({ id: "ohp", en: "Shoulder Press", el: "πιέσεις ώμων", group: "Ώμοι", sec: ["Τρικέφαλα", "Κοιλιακοί"], level: "b", imps: ["bb", "db", "kb", "sm", "mc", "lm", "bd", "cb"],
  how: cue("Ξεκίνα με το βάρος στο ύψος των ώμων και τους αγκώνες λίγο μπροστά από τον κορμό. Σπρώξε το βάρος πάνω από το κεφάλι μέχρι να τεντωθούν τα χέρια, με σφιγμένους κοιλιακούς και γλουτούς, και κατέβασέ το ελεγχόμενα.",
    "Start with the weight at shoulder height and elbows slightly in front of your body. Press overhead until your arms are straight, with abs and glutes tight, then lower under control."),
  axes: [OHP_POS,
    { key: "grip", opts: [STD, O("neutral", "Neutral Grip", "ουδέτερη λαβή", { only: ["db", "kb", "mc"] }), O("bottoms", "Bottoms-Up", "ανάποδο kettlebell", { only: ["kb"], lvl: "i", cue: cue("Το kettlebell ανάποδα (βάση προς τα πάνω): απαιτεί δυνατή λαβή και σταθερό ώμο.", "Kettlebell held upside down (base up): demands a strong grip and stable shoulder.") }), O("arnold", "Arnold", "Arnold", { only: ["db"], cue: cue("Ξεκίνα με παλάμες προς εσένα και στρίψε τα χέρια καθώς πιέζεις.", "Start palms facing you and rotate your hands as you press.") }), O("close", "Close Grip", "κλειστή λαβή", { only: ["bb", "sm"] })] },
    side("arm", ["db", "kb", "lm", "bd", "cb", "mc"], true), tech("pause", "tempo", "half")] });
F({ id: "pushpress", en: "Push Press", el: "push press", group: "Ώμοι", sec: ["Τρικέφαλα", "Τετρακέφαλοι"], level: "i", cat: "Ολυμπιακή άρση", imps: ["bb", "db", "kb", "sb", "lm"],
  how: cue("Με το βάρος στους ώμους, κάνε ένα μικρό γρήγορο λύγισμα των γονάτων και σπρώξε εκρηκτικά με τα πόδια ώστε το βάρος να φύγει πάνω από το κεφάλι· τελείωσε με τα χέρια.", "With the weight on your shoulders, dip the knees quickly and drive with the legs so the weight leaves your shoulders; finish the press with the arms."),
  axes: [side("arm", ["db", "kb", "lm"]), { key: "x", opts: [STD, O("behind", "Behind-the-Neck", "πίσω από τον αυχένα", { only: ["bb"], lvl: "a" })] }] });
F({ id: "lateral", en: "Lateral Raise", el: "πλάγιες εκτάσεις", group: "Ώμοι", level: "b", imps: ["db", "cb", "bd", "mc", "kb", "pl"],
  how: cue("Με ελαφρά λυγισμένους αγκώνες, σήκωσε τα χέρια στο πλάι μέχρι το ύψος των ώμων οδηγώντας με τους αγκώνες, χωρίς να σηκώνεις τους ώμους, και κατέβασέ τα αργά.", "With slightly bent elbows, raise your arms out to the sides to shoulder height leading with the elbows, without shrugging, then lower slowly."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("seated", "Seated", "καθιστός", { only: ["db", "kb", "mc"] }), O("lean", "Leaning", "με κλίση", { only: ["db", "cb", "kb"], cue: cue("Κρατήσου από στήριγμα και γείρε μακριά του: μεγαλύτερο εύρος στο κάτω μέρος.", "Hold a post and lean away: a longer range at the bottom.") }), O("lying", "Side-Lying", "ξαπλωμένος στο πλάι", { only: ["db"] }), O("behind", "Behind-the-Back", "πίσω από την πλάτη", { only: ["cb"] }), O("y", "Y-Raise", "σε σχήμα Y", { only: ["db", "cb", "bd"], cue: cue("Σήκωσε τα χέρια διαγώνια σε σχήμα Y, με τους αντίχειρες προς τα πάνω.", "Raise your arms diagonally in a Y shape, thumbs up.") })] },
    side("arm", ["db", "cb", "bd", "mc", "kb"]), tech("pause", "tempo", "partial")] });
F({ id: "frontraise", en: "Front Raise", el: "εμπρός εκτάσεις", group: "Ώμοι", sec: ["Στήθος"], level: "b", imps: ["db", "bb", "cb", "bd", "pl", "kb", "ez"],
  how: cue("Με τα χέρια σχεδόν τεντωμένα, σήκωσε το βάρος μπροστά μέχρι το ύψος των ματιών και κατέβασέ το αργά, χωρίς ταλάντευση του κορμού.", "With arms nearly straight, raise the weight in front to eye level and lower slowly, without swinging."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("incline", "Incline", "σε κεκλιμένο πάγκο", { only: ["db"] }), O("seated", "Seated", "καθιστός", { only: ["db"] })] }, side("arm", ["db", "cb", "bd", "kb"], true), tech("pause", "tempo")] });
F({ id: "upright", en: "Upright Row", el: "κωπηλατική όρθια", group: "Ώμοι", sec: ["Πλάτη"], level: "i", imps: ["bb", "db", "cb", "ez", "kb", "bd", "sm"],
  how: cue("Με φαρδιά λαβή, τράβηξε το βάρος κοντά στο σώμα μέχρι το κάτω στήθος οδηγώντας με τους αγκώνες, που μένουν λίγο κάτω από το ύψος των ώμων.", "With a wide grip, pull the weight close to your body up to the lower chest, leading with the elbows, which stay just below shoulder height."),
  axes: [side("arm", ["db", "cb", "kb"]), tech("pause", "tempo")] });
F({ id: "extrot", en: "External Rotation", el: "εξωτερικές στροφές ώμου", group: "Ώμοι", sec: ["Πλάτη"], level: "b", cat: "Σταθεροποίηση", imps: ["bd", "cb", "db"],
  how: cue("Με τον αγκώνα λυγισμένο στις 90°, γύρνα τον πήχη προς τα έξω χωρίς να μετακινήσεις τον αγκώνα και επέστρεψε αργά.", "With your elbow bent at 90°, rotate your forearm outwards without moving the elbow, then return slowly."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("9090", "90/90", "στις 90/90", { lvl: "i", cue: cue("Μπράτσο στο ύψος του ώμου, αγκώνας στις 90°: η θέση της ρίψης.", "Upper arm at shoulder height, elbow at 90°: the throwing position.") }), O("lying", "Side-Lying", "ξαπλωμένος στο πλάι", { only: ["db"] }), O("towel", "With Towel Under Elbow", "με πετσέτα στον αγκώνα", { not: ["db"] })] }, tech("pause", "tempo", "iso")] });
F({ id: "introt", en: "Internal Rotation", el: "εσωτερικές στροφές ώμου", group: "Ώμοι", sec: ["Στήθος"], level: "b", cat: "Σταθεροποίηση", imps: ["bd", "cb"],
  how: cue("Με τον αγκώνα κολλημένο στο πλευρό και λυγισμένο στις 90°, φέρε τον πήχη προς την κοιλιά και επέστρεψε αργά.", "With your elbow at your side bent to 90°, bring the forearm across to your belly, then return slowly."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("9090", "90/90", "στις 90/90", { lvl: "i" })] }, tech("pause", "tempo", "iso")] });
F({ id: "ytw", en: "Prone Raise", el: "ανυψώσεις μπρούμυτα", group: "Ώμοι", sec: ["Πλάτη"], level: "b", cat: "Σταθεροποίηση", imps: ["bw", "db", "pl"],
  how: cue("Μπρούμυτα σε πάγκο ή στο έδαφος, με το μέτωπο χαμηλά. Σήκωσε τα χέρια στο σχήμα της παραλλαγής σφίγγοντας τις ωμοπλάτες προς τα πίσω και κάτω.", "Face down on a bench or the floor, forehead low. Raise your arms in the shape of the variation, squeezing the shoulder blades back and down."),
  axes: [{ key: "shape", opts: [O("y", "Y", "σε σχήμα Y"), O("t", "T", "σε σχήμα T"), O("w", "W", "σε σχήμα W"), O("i", "I", "σε σχήμα I")] }, { key: "pos", pre: true, opts: [STD, O("incline", "Incline", "σε κεκλιμένο πάγκο", { not: ["bw"] })] }, tech("pause", "iso")] });

// ---------------------------------------------------------------- χέρια
const CURL_POS = { key: "pos", pre: true, opts: [STD,
  O("seated", "Seated", "καθιστός", { only: ["db", "kb", "bd"] }),
  O("incline", "Incline", "σε κεκλιμένο πάγκο", { only: ["db"], cue: cue("Ο κεκλιμένος πάγκος αφήνει τα χέρια πίσω από τον κορμό: μεγαλύτερο τέντωμα στον δικέφαλο.", "The incline lets your arms hang behind your body: a bigger biceps stretch.") }),
  O("preacher", "Preacher", "σε πάγκο Scott", { only: ["db", "bb", "ez", "cb", "mc"], cue: cue("Τα μπράτσα στηρίζονται στο μαξιλάρι: δεν γίνεται ταλάντευση.", "Upper arms rest on the pad: no swinging.") }),
  O("spider", "Spider", "spider", { only: ["db", "bb", "ez"], lvl: "i", cue: cue("Μπρούμυτα σε κεκλιμένο πάγκο, χέρια κρέμονται κάθετα: έμφαση στη σύσπαση.", "Face down on an incline bench, arms hanging straight down: emphasis on the squeeze.") }),
  O("conc", "Concentration", "συγκέντρωσης", { only: ["db", "kb", "cb"] }),
  O("drag", "Drag", "drag", { only: ["bb", "ez", "db"], lvl: "i", cue: cue("Η μπάρα «σέρνεται» πάνω στον κορμό με τους αγκώνες να πηγαίνουν πίσω.", "Drag the bar up your torso with the elbows travelling back.") }),
  O("bayesian", "Behind-the-Body", "πίσω από το σώμα", { only: ["cb", "bd"], lvl: "i" }),
  O("high", "High Cable", "ψηλής τροχαλίας", { only: ["cb"] }),
] };
F({ id: "curl", en: "Biceps Curl", el: "κάμψεις δικεφάλων", group: "Δικέφαλα", sec: ["Πήχεις"], level: "b", imps: ["db", "bb", "ez", "cb", "bd", "kb", "mc", "trx"],
  how: cue("Με τους αγκώνες σταθερούς δίπλα στον κορμό, λύγισε τα χέρια φέρνοντας το βάρος προς τους ώμους χωρίς ταλάντευση και κατέβασέ το αργά μέχρι να τεντωθούν τα χέρια.",
    "With elbows fixed at your sides, curl the weight towards your shoulders without swinging, then lower slowly until your arms are straight."),
  axes: [CURL_POS,
    { key: "grip", opts: [STD, O("hammer", "Hammer", "σφυριού", { only: ["db", "kb", "cb", "bd"], grp: "Πήχεις", cue: cue("Ουδέτερη λαβή (αντίχειρες πάνω): δουλεύει βραχιόνιο και βραχιονοκερκιδικό.", "Neutral grip (thumbs up): works the brachialis and brachioradialis.") }), O("reverse", "Reverse Grip", "πρηνή λαβή", { only: ["bb", "ez", "db", "cb"], grp: "Πήχεις", cue: cue("Παλάμες προς τα κάτω: έμφαση στους πήχεις.", "Palms down: forearm emphasis.") }), O("zottman", "Zottman", "Zottman", { only: ["db"], lvl: "i" }), O("cross", "Cross-Body", "χιαστί", { only: ["db", "kb"] }), O("wide", "Wide Grip", "φαρδιά λαβή", { only: ["bb", "ez"] }), O("close", "Close Grip", "κλειστή λαβή", { only: ["bb", "ez"] })] },
    side("arm", ["db", "kb", "cb", "bd", "mc"], true), tech("pause", "tempo", "half", "partial")] });
F({ id: "pushdown", en: "Triceps Pushdown", el: "εκτάσεις τρικεφάλων στην τροχαλία", group: "Τρικέφαλα", level: "b", imps: ["cb", "bd"], impCue: true,
  how: cue("Με τους αγκώνες κολλημένους στο πλευρό, σπρώξε τη λαβή προς τα κάτω μέχρι να τεντωθούν τα χέρια και άφησέ τη να ανέβει μέχρι τις 90°.", "With elbows pinned to your sides, push the handle down until your arms are straight, then let it rise to 90°."),
  name: ({ base, c }) => (c.imp === "bd" ? "εκτάσεις τρικεφάλων προς τα κάτω με λάστιχο" : base),
  axes: [{ key: "grip", opts: [STD, O("rope", "Rope", "με σχοινί"), O("v", "V-Bar", "με λαβή V", { only: ["cb"] }), O("reverse", "Reverse Grip", "ύπτια λαβή"), O("straight", "Straight Bar", "με ίσια μπάρα", { only: ["cb"] })] }, side("arm", null), { key: "lean", opts: [STD, O("lean", "Leaning", "με κλίση", { cue: cue("Γείρε μπροστά με τους αγκώνες λίγο μπροστά από τον κορμό για μεγαλύτερο εύρος.", "Lean forward with elbows slightly ahead of your torso for a longer range.") })] }, tech("pause", "tempo")] });
F({ id: "ohext", en: "Overhead Triceps Extension", el: "εκτάσεις τρικεφάλων πάνω από το κεφάλι", group: "Τρικέφαλα", level: "b", imps: ["db", "cb", "ez", "bd", "kb", "pl"],
  how: cue("Με το βάρος πάνω από το κεφάλι και τους αγκώνες να δείχνουν μπροστά, κατέβασε το βάρος πίσω από το κεφάλι λυγίζοντας μόνο τους αγκώνες και τέντωσε ξανά.", "With the weight overhead and elbows pointing forward, lower it behind your head by bending only at the elbows, then extend again."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("seated", "Seated", "καθιστός", { not: ["cb"] }), O("kneel", "Kneeling", "γονατιστός", { only: ["cb", "bd"] })] }, side("arm", ["db", "cb", "bd", "kb"]), tech("pause", "tempo", "partial")] });
F({ id: "skull", en: "Lying Triceps Extension", el: "εκτάσεις τρικεφάλων ξαπλωμένος", group: "Τρικέφαλα", level: "i", imps: ["ez", "bb", "db", "cb", "kb"],
  how: cue("Ξαπλωμένος με τα χέρια κάθετα, λύγισε τους αγκώνες κατεβάζοντας το βάρος προς το μέτωπο ή πίσω από το κεφάλι και τέντωσε τα χέρια χωρίς να ανοίγουν οι αγκώνες.", "Lying with arms vertical, bend at the elbows to lower the weight to your forehead or behind your head, then extend without the elbows flaring."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("incline", "Incline", "σε κεκλιμένο πάγκο"), O("decline", "Decline", "σε αρνητικό πάγκο"), O("floor", "Floor", "στο έδαφος", { not: ["cb"] })] }, side("arm", ["db", "cb", "kb"]), tech("pause", "tempo")] });
F({ id: "kickback", en: "Triceps Kickback", el: "κλοτσιές τρικεφάλων", group: "Τρικέφαλα", level: "b", imps: ["db", "cb", "bd", "kb"],
  how: cue("Σε κάμψη από τα ισχία, με το μπράτσο παράλληλο στο έδαφος, τέντωσε τον αγκώνα πίσω και σφίξε στο τέλος.", "Hinged at the hips with your upper arm parallel to the floor, extend the elbow back and squeeze at the end."),
  axes: [{ key: "pos", opts: [STD, O("bench", "Bench-Supported", "με στήριξη σε πάγκο", { not: ["cb"] })] }, side("arm", ["db", "kb"]), tech("pause", "tempo")] });
F({ id: "cgbench", en: "Close-Grip Press", el: "πιέσεις κλειστής λαβής", group: "Τρικέφαλα", sec: ["Στήθος", "Ώμοι"], level: "i", imps: ["db", "ez", "kb"],
  how: cue("Ξαπλωμένος, κράτα τα βάρη κοντά μεταξύ τους με τους αγκώνες κολλημένους στο σώμα. Κατέβασε στο κάτω στήθος και σπρώξε πάνω.", "Lying down, hold the weights close together with elbows tucked. Lower to the lower chest and press up."),
  axes: [{ key: "pos", pre: true, opts: [STD, O("incline", "Incline", "σε κεκλιμένο πάγκο"), O("floor", "Floor", "στο έδαφος")] }, tech("pause", "tempo")] });
F({ id: "wristcurl", en: "Wrist Curl", el: "κάμψεις καρπών", group: "Πήχεις", level: "b", imps: ["bb", "db", "cb", "bd", "kb", "ez"],
  how: cue("Με τους πήχεις ακουμπισμένους στους μηρούς ή σε πάγκο και τους καρπούς έξω από την άκρη, λύγισε τους καρπούς προς τα πάνω και κατέβασε αργά.", "Forearms resting on your thighs or a bench with wrists over the edge, curl your wrists up and lower slowly."),
  axes: [{ key: "dir", opts: [STD, O("reverse", "Reverse", "ανάποδες", { cue: cue("Παλάμες προς τα κάτω: δουλεύουν οι εκτείνοντες του καρπού.", "Palms down: works the wrist extensors.") }), O("behind", "Behind-the-Back", "πίσω από την πλάτη", { only: ["bb", "sm"] })] }, side("arm", ["db", "cb", "bd", "kb"]), tech("pause", "tempo")] });
F({ id: "forearmrot", en: "Forearm Rotation", el: "στροφές πήχη", group: "Πήχεις", level: "b", cat: "Αποκατάσταση", imps: ["db", "bd", "bw"],
  how: cue("Με τον αγκώνα στις 90° και τον πήχη στηριγμένο, γύρνα την παλάμη πάνω και κάτω αργά, κρατώντας το βάρος από τη μία άκρη.", "With the elbow at 90° and forearm supported, turn your palm up and down slowly, holding the weight by one end."),
  axes: [{ key: "dir", opts: [O("pro", "Pronation", "πρηνισμός"), O("sup", "Supination", "υπτιασμός"), O("rad", "Radial Deviation", "κερκιδική απόκλιση", { not: ["bw"] }), O("uln", "Ulnar Deviation", "ωλένια απόκλιση", { not: ["bw"] })] }, tech("tempo")] });
F({ id: "grip", en: "Grip Hold", el: "κράτημα λαβής", group: "Πήχεις", sec: ["Ώμοι"], level: "b", imps: ["db", "bb", "kb", "pl", "tb"],
  how: cue("Κράτα το βάρος με τεντωμένα χέρια, ώμους κάτω και ίσια πλάτη για 20-60″ χωρίς να ανοίξουν τα δάχτυλα.", "Hold the weight with straight arms, shoulders down and back flat for 20-60″ without your fingers opening."),
  axes: [{ key: "x", opts: [STD, O("pinch", "Pinch Grip", "με τσίμπημα", { only: ["pl", "db"], cue: cue("Κράτα με τα δάχτυλα και τον αντίχειρα, χωρίς να πιάνεις τη λαβή.", "Hold with fingers and thumb only, not the handle.") }), O("fat", "Thick Grip", "χοντρή λαβή", { only: ["db", "bb"] }), O("bottoms", "Bottoms-Up", "ανάποδο kettlebell", { only: ["kb"] }), O("single", "Single-Arm", "με ένα χέρι", { not: ["pl"] })] }] });
