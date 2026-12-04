// Γεννήτρια παραλλαγών ασκήσεων: κάθε «οικογένεια» (π.χ. πιέσεις πάγκου) ορίζει τα εργαλεία
// και τους άξονες παραλλαγής (γωνία, λαβή, στάση, μονόπλευρη εκτέλεση, τεχνική) που ταιριάζουν σε αυτήν.
// Μόνο έγκυροι συνδυασμοί, το πολύ 2 τροποποιητές σε παρένθεση ανά άσκηση, και όριο ανά οικογένεια.

export const b = (el, en) => ({ el, en });
const LV = ["b", "i", "a"];
export const maxLevel = (...ls) => LV[Math.max(...ls.filter(Boolean).map((l) => LV.indexOf(l)))];

// ---------------------------------------------------------------- εργαλεία
// en: λέξη πριν από το όνομα, el: φράση μετά το όνομα, eq: τιμή equipment της βάσης.
export const IMP = {
  bw: { en: "", el: "", eq: "Σωματικό βάρος" },
  sl: { en: "", el: "", eq: "Έλκηθρο" },
  bx: { en: "Box", el: "", eq: "Box" },
  bb: { en: "Barbell", el: "με μπάρα", eq: "Μπάρα", cue: b("Κράτα τη μπάρα συμμετρικά, με σταθερούς και ευθείς καρπούς.", "Hold the bar evenly with firm, straight wrists.") },
  db: { en: "Dumbbell", el: "με αλτήρες", eq: "Αλτήρες", cue: b("Με αλτήρες κάθε πλευρά δουλεύει ανεξάρτητα: κράτα την κίνηση συμμετρική.", "With dumbbells each side works on its own: keep the movement symmetrical.") },
  kb: { en: "Kettlebell", el: "με kettlebell", eq: "Kettlebell", cue: b("Το βάρος του kettlebell κρέμεται έξω από τη λαβή: κράτα τον καρπό ευθύ.", "A kettlebell's weight sits outside the handle: keep your wrist straight.") },
  cb: { en: "Cable", el: "στην τροχαλία", eq: "Τροχαλία", cue: b("Η τροχαλία δίνει σταθερή αντίσταση σε όλο το εύρος: στάσου ώστε το καλώδιο να είναι τεντωμένο από την αρχή.", "The cable gives constant tension through the range: stand so the cable is taut from the start.") },
  bd: { en: "Band", el: "με λάστιχο", eq: "Λάστιχο", cue: b("Η αντίσταση του λάστιχου αυξάνεται όσο τεντώνει: έλεγξε και την επιστροφή.", "Band tension rises as it stretches: control the return too.") },
  mc: { en: "Machine", el: "σε μηχάνημα", eq: "Μηχάνημα", cue: b("Ρύθμισε κάθισμα και μαξιλάρια ώστε η άρθρωση που κινείται να ευθυγραμμίζεται με τον άξονα του μηχανήματος.", "Set the seat and pads so the working joint lines up with the machine's pivot.") },
  sm: { en: "Smith Machine", el: "στο Smith", eq: "Smith", cue: b("Στο Smith η μπάρα κινείται σε σταθερή τροχιά: τοποθέτησε το σώμα ώστε η τροχιά να είναι φυσική και ρύθμισε τις ασφάλειες.", "On the Smith machine the bar moves on a fixed path: position yourself so the path feels natural and set the safeties.") },
  lm: { en: "Landmine", el: "σε landmine", eq: "Μπάρα", cue: b("Στο landmine η μπάρα κινείται σε τόξο γύρω από το σημείο στήριξης: ακολούθησε το τόξο χωρίς να στρίβεις τον κορμό.", "On a landmine the bar travels in an arc around the anchor: follow the arc without twisting your torso.") },
  ez: { en: "EZ-Bar", el: "με μπάρα EZ", eq: "Μπάρα EZ", cue: b("Οι κυματιστές λαβές της μπάρας EZ μειώνουν την πίεση στους καρπούς και τους αγκώνες.", "The angled grips of the EZ-bar reduce stress on wrists and elbows.") },
  tb: { en: "Trap Bar", el: "με εξάγωνη μπάρα", eq: "Μπάρα hex", cue: b("Με την εξάγωνη μπάρα το βάρος είναι στο κέντρο του σώματος και τα χέρια στο πλάι.", "With a trap bar the load is centred on your body and your hands are at your sides.") },
  ssb: { en: "Safety Bar", el: "με μπάρα ασφαλείας", eq: "Μπάρα", cue: b("Η μπάρα ασφαλείας (SSB) κάθεται πιο ψηλά και μπροστά: κράτα τον κορμό όρθιο και πίεσε τη ράχη προς τα πάνω.", "The safety squat bar sits higher and pushes forward: keep your torso upright and drive your upper back into it.") },
  trx: { en: "Suspension", el: "με ιμάντες TRX", eq: "TRX", cue: b("Με τους ιμάντες όσο πιο οριζόντιο είναι το σώμα τόσο πιο δύσκολη η άσκηση: ρύθμισε την κλίση στο επίπεδό σου.", "On suspension straps the more horizontal your body, the harder it is: set the angle to your level.") },
  rg: { en: "Ring", el: "σε κρίκους", eq: "Άλλο", cue: b("Οι κρίκοι είναι ασταθείς: κράτα τους κοντά στο σώμα και τους ώμους σταθερούς.", "Rings are unstable: keep them close to your body and your shoulders stable.") },
  mb: { en: "Medicine Ball", el: "με medicine ball", eq: "Medicine ball", cue: b("Κράτα τη μπάλα σταθερά με τα δάχτυλα ανοιχτά.", "Hold the ball firmly with spread fingers.") },
  sb: { en: "Sandbag", el: "με σάκο άμμου", eq: "Άλλο", cue: b("Το φορτίο του σάκου μετακινείται: σφίξε τον κορμό και αγκάλιασε το σάκο σταθερά.", "A sandbag's load shifts: brace your trunk and hug the bag tightly.") },
  pl: { en: "Plate", el: "με δίσκο", eq: "Δίσκος", cue: b("Κράτα το δίσκο από τα πλάγια, κοντά στο σώμα.", "Hold the plate by its sides, close to your body.") },
  fb: { en: "Stability Ball", el: "σε fitball", eq: "Fitball", cue: b("Η fitball κυλά: ξεκίνα με μικρό εύρος μέχρι να νιώσεις σταθερός.", "The stability ball rolls: start with a small range until you feel stable.") },
};

// ---------------------------------------------------------------- κοινές επιλογές
export const STD = { id: "std", en: "", el: "" };
const TECH = {
  pause: { id: "pause", en: "Paused", el: "με παύση", cue: b("Κάνε παύση 2″ στο πιο δύσκολο σημείο της κίνησης χωρίς να χαλαρώσεις.", "Pause for 2″ at the hardest point of the movement without relaxing.") },
  tempo: { id: "tempo", en: "3-Second Eccentric", el: "αργή επιστροφή 3″", cue: b("Επέστρεψε το βάρος αργά, σε 3 δευτερόλεπτα, και ανέβα με έλεγχο.", "Lower the weight slowly over 3 seconds, then lift under control.") },
  half: { id: "half", en: "1½ Reps", el: "1½ επανάληψη", cue: b("Κάθε επανάληψη: ολόκληρο εύρος και μία μισή επανάληψη από το πιο δύσκολο σημείο.", "Each rep: one full range plus one half rep from the hardest point.") },
  iso: { id: "iso", en: "Isometric Hold", el: "ισομετρικό κράτημα", cue: b("Κράτα ακίνητος τη θέση στο μέσο της κίνησης για 20-40″ με σφιγμένους τους μύες.", "Hold still mid-range for 20-40″ with the muscles tensed.") },
  banded: { id: "banded", en: "Banded", el: "με λάστιχα", only: ["bb", "sm"], lvl: "a", cue: b("Πρόσθεσε λάστιχα στη μπάρα ώστε η αντίσταση να αυξάνεται στο πάνω μέρος: κινήσου εκρηκτικά.", "Add bands to the bar so resistance rises near lockout: move explosively.") },
  partial: { id: "partial", en: "Partial Range", el: "μερικό εύρος", lvl: "i", cue: b("Δούλεψε μόνο στο μισό εύρος όπου ο μυς είναι πιο τεντωμένος, για επιπλέον όγκο.", "Work only the half of the range where the muscle is most stretched, for extra volume.") },
};
/** Άξονας τεχνικής με τις επιλογές που δίνονται, π.χ. tech("pause", "tempo"). */
export const tech = (...ids) => ({ key: "tech", opts: [STD, ...ids.map((i) => TECH[i])] });
const SIDE = {
  arm: { id: "uni", en: "Single-Arm", el: "με ένα χέρι", cue: b("Δούλεψε ένα χέρι τη φορά, χωρίς να στρίβει ο κορμός. Ξεκίνα από την πιο αδύναμη πλευρά.", "Work one arm at a time without rotating your torso. Start with the weaker side.") },
  leg: { id: "uni", en: "Single-Leg", el: "με ένα πόδι", lvl: "i", cue: b("Δούλεψε ένα πόδι τη φορά, με τη λεκάνη ίσια και το γόνατο στη γραμμή των δαχτύλων. Ξεκίνα από την πιο αδύναμη πλευρά.", "Work one leg at a time with the pelvis level and the knee tracking over the toes. Start with the weaker side.") },
  alt: { id: "alt", en: "Alternating", el: "εναλλάξ", cue: b("Εναλλάσσεις δεξί και αριστερό σε κάθε επανάληψη, ενώ η άλλη πλευρά μένει σταθερή.", "Alternate right and left each rep while the other side stays steady.") },
};
/** Άξονας πλευράς: side("arm", ["db","kb"], true) → αμφίπλευρα, με ένα χέρι (μόνο στα db/kb) και εναλλάξ. */
export const side = (kind, only = null, alt = false) => ({
  key: "side",
  opts: [STD, { ...SIDE[kind], ...(only ? { only } : {}) }, ...(alt ? [{ ...SIDE.alt, ...(only ? { only } : {}) }] : [])],
});

// ---------------------------------------------------------------- οικογένειες
export const FAMILIES = [];
/**
 * f: { id, en, el, group, sec, cat, level, imps, axes, how, cap, impCue, name(parts) }
 * axes: [{ key, pre?, opts: [{ id, en, el, only?, not?, lvl?, cue?, when?(combo) }] }]
 * pre: true → η επιλογή μπαίνει στο όνομα (Incline, Seated…), αλλιώς σε παρένθεση.
 */
export const F = (f) => FAMILIES.push(f);

const allowed = (o, imp) => (!o.only || o.only.includes(imp)) && (!o.not || !o.not.includes(imp));

function* combos(f) {
  const axes = f.axes ?? [];
  function* rec(i, acc) {
    if (i === axes.length) { yield acc; return; }
    for (const o of axes[i].opts) if (allowed(o, acc.imp)) yield* rec(i + 1, { ...acc, [axes[i].key]: o });
  }
  for (const imp of f.imps) yield* rec(0, { imp });
}

const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Όλες οι ασκήσεις μιας οικογένειας, ταξινομημένες ώστε πρώτα να έρχονται οι πιο βασικές. */
export function expand(f) {
  const out = [];
  for (const c of combos(f)) {
    const opts = (f.axes ?? []).map((a) => ({ a, o: c[a.key] })).filter(({ o }) => o.id !== "std");
    if (opts.some(({ o }) => o.when && !o.when(c))) continue;
    if (f.when && !f.when(c)) continue;
    const pre = opts.filter(({ a }) => a.pre);
    const mods = opts.filter(({ a }) => !a.pre && !a.main);
    if (mods.length > 2) continue;
    const imp = IMP[c.imp];
    const preEn = pre.map(({ o }) => o.en).filter(Boolean);
    const impEn = f.en2?.[c.imp] ?? imp.en;
    const en = (f.nameEn ? f.nameEn({ c, imp: impEn, pre: preEn }) : [...preEn, impEn, f.en].filter(Boolean).join(" ")).replace(/\s+/g, " ").trim() + (mods.length ? ` (${mods.map(({ o }) => o.en).join(", ")})` : "");
    const preEl = pre.map(({ o }) => o.el).filter(Boolean);
    const elBase = f.name ? f.name({ base: f.el, pre: preEl, imp: imp.el, c }) : [f.el, ...preEl, imp.el].filter(Boolean).join(" ");
    const el = cap1(elBase) + (mods.length ? ` (${mods.map(({ o }) => o.el).join(", ")})` : "");
    const cues = [f.impCue === false ? null : imp.cue, ...opts.map(({ o }) => o.cue)].filter(Boolean);
    out.push({
      en, el, family: f.id,
      group: opts.map(({ o }) => o.grp).filter(Boolean).at(-1) ?? f.group, sec: f.sec ?? [],
      equipment: imp.eq, category: opts.map(({ o }) => o.cat).filter(Boolean).at(-1) ?? f.cat ?? "Δύναμη",
      level: maxLevel(f.level ?? "b", ...opts.map(({ o }) => o.lvl)),
      instr: [f.how.el, ...cues.map((x) => x.el)].join(" "),
      instrEn: [f.how.en, ...cues.map((x) => x.en)].join(" "),
      weight: opts.length, imp: c.imp,
    });
  }
  // Ταξινόμηση: πρώτα λιγότεροι τροποποιητές, και εναλλάξ ανάμεσα στα εργαλεία ώστε το όριο να μην «κόβει» ένα εργαλείο.
  const seen = new Map();
  for (const x of out) { const k = `${x.imp}|${x.weight}`; seen.set(k, (seen.get(k) ?? 0) + 1); x.k = seen.get(k); }
  out.sort((a, b2) => a.weight - b2.weight || a.k - b2.k);
  return f.cap ? out.slice(0, f.cap) : out;
}
