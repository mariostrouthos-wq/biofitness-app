// Reading a profile from what the coach writes, e.g. «Γυναίκα 45, πόνος στη μέση, 3 μέρες, απώλεια βάρους, 45 λεπτά».
// No AI and no network: word rules in Greek (with or without accents) and English, so it also runs inside Anatomy 3D.
// Only what the text says changes; everything else in the profile stays as it was.
import { CONDITION_LABEL, EQUIPMENT, REGION_LABEL, SPORTS, type Condition, type EquipmentKey, type Region, type SportKey } from "./pools";
import type { Goal, Injury, Level, Profile } from "./types";

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ς/g, "σ"); // i18n-ignore

const GOAL_WORDS: [Goal, RegExp][] = [
  ["fat", /αδυνατ|απωλεια (βαρου|κιλ|λιπου)|χασει (\d+ )?(κιλα|βαροσ)|χασω (\d+ )?κιλα|καψιμο|λιποσ|weight loss|lose weight|fat loss/],
  ["hyp", /μυικη μαζα|μυικο ογκο|ογκο|υπερτροφ|hypertroph|muscle (mass|gain)|bodybuild|φουσκω/],
  ["str", /δυναμη|δυνατοσ|δυνατη|strength|powerlift/],
  ["pow", /ισχυ|εκρηκτικ|ταχυτητα|αλτικ|power|explosive|speed/],
  ["end", /αντοχη|αντοχησ|endurance|μαραθων|ημιμαραθων|stamina/],
  ["ath", /αθλητικη αποδοση|αγωνιστικ|performance|αθλητη|αθλητρια/],
  ["mob", /κινητικοτητα|ευλυγισια|ελαστικοτητα|mobility|flexibility|διατασεισ|stretching/],
  ["health", /υγεια|αποκατασταση|rehab|ευεξια|wellness/],
  ["fit", /φυσικη κατασταση|γενικη ενδυναμωση|ενδυναμωση|γυμνασ(τει|τουμε) γενικα|fitness|tone|σφιξιμο|γραμμωση/],
];
const GOAL_NAME: Record<Goal, string> = {
  hyp: "Μυϊκή μάζα", str: "Δύναμη", fat: "Απώλεια βάρους", fit: "Γενική φυσική κατάσταση", end: "Αντοχή",
  pow: "Ισχύς & ταχύτητα", ath: "Αθλητική απόδοση", mob: "Κινητικότητα", health: "Υγεία & αποκατάσταση",
};
const LEVEL_WORDS: [Level, RegExp][] = [
  ["e", /επαγγελματ|πρωταθλητ|ελιτ|elite|professional|\bpro\b/],
  ["a", /προχωρημεν|advanced|πολυ εμπειρ/],
  ["i", /μετρι|μεσαι|intermediate|εμπειρ|γυμναζεται ηδη|ηδη γυμναζ/],
  ["b", /αρχαρι|beginner|πρωτη φορα|ποτε δεν (εχει )?γυμναστ|ξεκιναει|ξεκινα τωρα|αγυμναστ|καθολου γυμναστ/],
];
const LEVEL_NAME: Record<Level, string> = { b: "Αρχάριος", i: "Μέτριος", a: "Προχωρημένος", e: "Ελίτ / επαγγελματίας" };
const REGION_WORDS: [Region, RegExp][] = [
  ["knee", /γονατ|χιαστ|μηνισκ|επιγονατιδ|knee|acl|menisc/],
  ["shoulder", /ωμο|ωμου|στροφικ|shoulder|rotator/],
  ["lowback", /μεση|μεσησ|οσφυ|δισκοκηλ|κηλη|ισχιαλγ|lower back|low back|lumbar|disc/],
  ["neck", /αυχεν|σβερκ|neck|cervical/],
  ["hip", /ισχιο|γοφο|γοφου|λεκανη|hip/],
  ["ankle", /αστραγαλ|ποδοκνημ|αχιλλει|ankle|achilles/],
  ["elbow", /αγκων|επικονδυλ|elbow/],
  ["wrist", /καρπο|καρπου|χερι|δαχτυλ|wrist|hand/],
];
const HURT = /πον|τραυμα|χειρουργ|επεμβασ|αρθροσκοπ|ρηξη|θλασ|διαστρεμ|καταγμα|σπασ|τενοντ|φλεγμον|ενοχλ|προβλημα|αρθριτ|αρθρωσ|κηλη|ισχιαλγ|pain|injur|surgery|tear|sprain|strain|sore|hurt/;
const CONDITION_WORDS: [Condition, RegExp][] = [
  ["hypertension", /υπερτασ|υψηλη πιεση|ψηλη πιεση|πιεση αιματοσ|hypertension|high blood pressure/],
  ["diabetes", /διαβητ|ζαχαρο|diabet/],
  ["heart", /καρδι|εμφραγμ|στεφαν|αρρυθμ|heart|cardiac/],
  ["osteoporosis", /οστεοπορ|οστεοπεν|osteopor/],
  ["asthma", /ασθμ|asthma/],
  ["pregnancy", /εγκυοσ|εγκυμοσυν|pregnan/],
  ["postpartum", /τοκετ|λοχει|γεννησε|μωρο|postpartum|after birth/],
];
const EQUIPMENT_WORDS: [EquipmentKey, RegExp][] = [
  ["dumbbells", /αλτηρ|dumbbell/], ["barbell", /μπαρα|barbell/], ["bench", /παγκο|bench/], ["kettlebell", /kettlebell|κετλμπελ|κεττλ/],
  ["bands", /λαστιχ|band/], ["pullup", /μονοζυγο|pull ?up bar/], ["trx", /trx/], ["machines", /μηχανημα|machine/], ["cables", /τροχαλι|cable/],
  ["cardio", /διαδρομο|ποδηλατο γυμναστ|ελλειπτικ|treadmill|bike/], ["medball", /μπαλα βαρουσ|medicine ball|med ball/], ["ball", /fitball|swiss ball|πιλατεσ μπαλα/],
  ["rope", /σχοινακι|jump rope/], ["box", /κουτι|box/],
];
const EQUIPMENT_NAME: Record<EquipmentKey, string> = {
  barbell: "Μπάρα", dumbbells: "Αλτήρες", bench: "Πάγκος", kettlebell: "Kettlebell", bands: "Λάστιχα", pullup: "Μονόζυγο", dip: "Δίζυγο", machines: "Μηχανήματα", // i18n-ignore
  cables: "Τροχαλίες", cardio: "Καρδιο", box: "Κουτί", medball: "Μπάλα βάρους", ball: "Fitball", trx: "TRX", rope: "Σχοινάκι", wheel: "Ροδέλα κοιλιακών", // i18n-ignore
};
const FOCUS_WORDS: [string, RegExp][] = [
  ["Γλουτοί", /γλουτ|glute|οπισθια/], ["Οπίσθιοι μηριαίοι", /οπισθιουσ μηριαι|οπισθιοι|hamstring/], ["Τετρακέφαλοι", /τετρακεφαλ|quad/],
  ["Γάμπες", /γαμπ|calf|calves/], ["Στήθος", /στηθοσ|στηθουσ|chest/], ["Πλάτη", /πλατη|πλατησ|back muscles|\blats\b/],
  ["Ώμοι", /ωμουσ|ωμοι|delts/], ["Δικέφαλα", /δικεφαλ|μπρατσ|biceps|arms/], ["Τρικέφαλα", /τρικεφαλ|triceps/], ["Κοιλιακοί", /κοιλιακ|κοιλια|κορμο|abs|core|six ?pack/],
];
const NUMBER_WORDS: Record<string, number> = { μια: 1, ενα: 1, δυο: 2, τρεισ: 3, τρια: 3, τεσσερισ: 4, τεσσερα: 4, πεντε: 5, εξι: 6, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const numWord = "(?<![a-zα-ω0-9])(\\d+|μια|ενα|δυο|τρεισ|τρια|τεσσερισ|τεσσερα|πεντε|εξι|one|two|three|four|five|six)"; // i18n-ignore
const toNum = (s: string) => (/^\d+$/.test(s) ? Number(s) : NUMBER_WORDS[s] ?? NaN);

export type TextResult = {
  profile: Profile;
  /** What was understood, in Greek (the app translates on display), one line each. */
  understood: string[];
};

/**
 * Reads the coach's text into the profile. Words like «όχι» or «χωρίς» before a region or a condition do not add it,
 * and «χωρίς εξοπλισμό» means bodyweight only. Corrections work too: «βάλε 4 μέρες», «45 λεπτά».
 */
export function profileFromText(text: string, base: Profile): TextResult {
  const t = " " + plain(text).replace(/[«»"“”]/g, " ").replace(/\s+/g, " ") + " ";
  const p: Profile = { ...base, injuries: [...base.injuries], conditions: [...base.conditions], equipment: [...base.equipment], focus: [...(base.focus ?? [])] };
  const said: string[] = [];
  const before = (i: number, n = 14) => t.slice(Math.max(0, i - n), i);
  const negated = (i: number) => /(οχι|χωρισ|δεν εχει|δεν|no|without|not)\s*$/.test(before(i, 18).trim() + " ") || /(οχι|χωρισ|no|without)\s+\S*\s*$/.test(before(i, 22));

  // Sex and age
  const sexM = t.match(/(?<![a-zα-ω0-9])(γυναικα|κυρια|κοπελα|κοριτσι|ποδοσφαιριστρια|αθλητρια|female|woman|girl)(?![a-zα-ω0-9])|(?<![a-zα-ω0-9])(ανδρασ|αντρασ|κυριοσ|αγορι|νεαροσ|ποδοσφαιριστησ|αθλητησ|δρομεασ|male|man|boy)(?![a-zα-ω0-9])/);
  if (sexM) { p.sex = sexM[1] ? "f" : "m"; said.push(p.sex === "f" ? "Φύλο: Γυναίκα" : "Φύλο: Άνδρας"); } // i18n-ignore
  const ageM = t.match(/(\d{1,2})\s*(?:χρονων|χρονια|χρονο|χρ\.?|ετων|ετη|yo|y\/o|years old|year old)(?! (?:γυμναστ|προπον|εμπειρ|training))/)
    ?? t.match(/(?:ηλικια|age)\s*:?\s*(\d{1,2})\b/)
    ?? t.match(/(?<![a-zα-ω0-9])(?:γυναικα|κυρια|κοπελα|ανδρασ|αντρασ|κυριοσ|woman|man|male|female)\s*,?\s*(\d{2})\b(?!\s*(?:κιλ|kg|λεπτ|min|εκ|cm))/);
  if (ageM) { const a = Number(ageM[1]); if (a >= 8 && a <= 100) { p.age = a; said.push(`Ηλικία: ${a}`); } }
  const kg = t.match(/(\d{2,3}(?:[.,]\d)?)\s*(?:κιλα|κιλων|κιλ|kg|kilos)/);
  if (kg && !/(χασει|χασω|lose|να χασ)\s*$/.test(before(kg.index!, 12))) { p.weight_kg = Number(kg[1].replace(",", ".")); said.push(`Βάρος: ${p.weight_kg} kg`); }
  const cm = t.match(/(\d{3})\s*(?:εκ\.?|cm|εκατοστα)/) ?? t.match(/(?<![0-9])(1[.,]\d{2})\s*(?:μ|m)(?![a-zα-ω])/);
  if (cm) { const v = cm[1].includes(".") || cm[1].includes(",") ? Math.round(Number(cm[1].replace(",", ".")) * 100) : Number(cm[1]); if (v >= 120 && v <= 230) { p.height_cm = v; said.push(`Ύψος: ${v} cm`); } }

  // Goals: the first one named is the main goal, the next the second goal.
  const goals = GOAL_WORDS.map(([g, re]) => ({ g, i: t.search(re) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i).map((x) => x.g);
  if (goals.length) {
    p.goal = goals[0];
    p.goal2 = goals.find((g) => g !== goals[0]) ?? null;
    said.push(`Στόχος: ${GOAL_NAME[p.goal]}${p.goal2 ? ` (και ${GOAL_NAME[p.goal2]})` : ""}`);
  }
  for (const [lvl, re] of LEVEL_WORDS) if (re.test(t)) { p.level = lvl; said.push(`Επίπεδο: ${LEVEL_NAME[lvl]}`); break; }
  const years = t.match(/(\d{1,2})\s*(?:χρονια|ετη|years)\s*(?:γυμναστ|προπον|εμπειρ|training)/);
  if (years) { p.years_training = Number(years[1]); said.push(`Χρόνια προπόνησης: ${p.years_training}`); }

  // Days, minutes, weeks
  const days = t.match(new RegExp(`${numWord}\\s*(?:φορεσ|μερεσ|ημερεσ|μερα|days|times|x)\\s*(?:την |τη |τ' |\\/|a |per )?(?:εβδομαδα|εβδ|week|wk)?`));
  if (days && /φορεσ|μερεσ|ημερεσ|days|times|εβδ|week/.test(days[0])) { const d = toNum(days[1]); if (d >= 1 && d <= 7) { p.days = Math.min(d, 6); said.push(`Ημέρες την εβδομάδα: ${p.days}`); } }
  let minutes: number | null = null;
  const min = t.match(/(\d{2,3})\s*(?:λεπτα|λεπτων|λεπτ|min|minutes|')/);
  if (min) minutes = Number(min[1]);
  else if (/ωρα και μιση|1[.,]5 ωρ|μιαμιση ωρα|hour and a half|1\.5 hours?/.test(t)) minutes = 90;
  else if (/μιση ωρα|half an hour|30 ?λ/.test(t)) minutes = 30;
  else if (/(\b1|μια) ωρα|one hour|1 hour|an hour/.test(t)) minutes = 60;
  if (minutes && minutes >= 15 && minutes <= 150) { p.minutes = Math.max(20, Math.min(120, minutes)); said.push(`Διάρκεια προπόνησης: ${p.minutes} λεπτά`); }
  const weeks = t.match(new RegExp(`${numWord}\\s*(?:εβδομαδεσ|εβδομαδων|weeks)`)) ;
  const months = t.match(new RegExp(`${numWord}\\s*(?:μηνεσ|μηνων|μηνα|months?)`));
  const w = weeks ? toNum(weeks[1]) : months ? toNum(months[1]) * 4 : NaN;
  if (w >= 2 && w <= 16) { p.weeks = w; said.push(`Διάρκεια προγράμματος: ${w} εβδομάδες`); }

  // Where and with what
  if (/σπιτι|home/.test(t)) p.place = "home";
  else if (/εξω|παρκο|υπαιθρ|outdoor|park/.test(t)) p.place = "outdoor";
  else if (/γυμναστηριο|gym/.test(t)) p.place = "gym";
  if (p.place !== base.place || /σπιτι|home|εξω|παρκο|γυμναστηριο|gym/.test(t)) said.push(`Χώρος: ${{ gym: "Γυμναστήριο", home: "Σπίτι", outdoor: "Έξω" }[p.place]}`);
  if (/χωρισ (εξοπλισμο|τιποτα|βαρη|οργανα)|μονο (με )?(το )?σωμα|bodyweight|no equipment/.test(t)) {
    p.equipment = [];
    said.push("Εξοπλισμός: μόνο βάρος σώματος"); // i18n-ignore
  } else {
    const eq = EQUIPMENT_WORDS.filter(([, re]) => { const m = t.match(re); return m && !negated(m.index!); }).map(([k]) => k).filter((k) => k in EQUIPMENT);
    if (eq.length) { p.equipment = [...new Set([...p.equipment, ...eq])]; said.push(`Εξοπλισμός: ${eq.map((k) => EQUIPMENT_NAME[k]).join(", ")}`); }
  }

  // Injuries: a region counts when words of pain or injury are near it.
  const regionsHurt = new Set<Region>();
  for (const [region, re] of REGION_WORDS) {
    const g = new RegExp(re.source, "g");
    for (const m of t.matchAll(g)) {
      const i = m.index!;
      const near = t.slice(Math.max(0, i - 45), i + m[0].length + 45);
      const injuryWord = /χιαστ|μηνισκ|δισκοκηλ|κηλη|ισχιαλγ|επικονδυλ|αχιλλει|στροφικ|acl|menisc/.test(m[0]);
      if ((injuryWord || HURT.test(near)) && !negated(i)) { regionsHurt.add(region); break; }
    }
  }
  for (const region of regionsHurt) {
    const g = new RegExp(REGION_WORDS.find(([r]) => r === region)![1].source);
    const i = t.search(g);
    const near = t.slice(Math.max(0, i - 60), i + 70);
    const status: Injury["status"] = /παλια|παλιο|ειχε|θεραπευτηκε|επουλωθηκε|πριν (απο )?\d+ (χρονια|χρονο|ετη)|πριν (απο )?(ενα|δυο|τρια|πολλα) χρονια|healed|old injury|used to|years ago/.test(near) ? "healed" : /χρονι|χρονια|χρονιο|συχνα|chronic|for years/.test(near) ? "chronic" : "active";
    const surgery = /χειρουργ|επεμβασ|αρθροσκοπ|συνδεσμοπλαστ|surgery|operated|reconstruct/.test(near);
    const pain = near.match(/(\d{1,2})\s*\/\s*10/);
    const injury: Injury = { region, status, surgery, pain: pain ? Math.min(10, Number(pain[1])) : null, weeks: null, moves: [] };
    p.injuries = [...p.injuries.filter((x) => x.region !== region), injury];
    said.push(`Τραυματισμός: ${REGION_LABEL[region]} (${{ active: "τώρα", chronic: "χρόνιος", healed: "παλιός" }[status]}${surgery ? ", χειρουργείο" : ""}${injury.pain != null ? `, πόνος ${injury.pain}/10` : ""})`); // i18n-ignore
  }
  if (regionsHurt.size && /(ασκησεισ αποκαταστασησ|αποκατασταση) (στην|στη|σαν) προθερμανση|rehab (in|as) warm/.test(t)) {
    p.rehab_warmup = [...regionsHurt].slice(0, 3);
    said.push("Ασκήσεις αποκατάστασης στην προθέρμανση"); // i18n-ignore
  }

  for (const [c, re] of CONDITION_WORDS) {
    const m = t.match(re);
    if (m && !negated(m.index!) && !p.conditions.includes(c)) { p.conditions = [...p.conditions, c]; said.push(`Κατάσταση υγείας: ${CONDITION_LABEL[c]}`); }
  }

  // Sport and season
  const sport = (Object.keys(SPORTS) as SportKey[]).find((k) => SPORTS[k].words.test(t));
  if (sport) {
    p.sport = SPORTS[sport].label;
    said.push(`Άθλημα: ${SPORTS[sport].label}`);
    if (!goals.length) p.goal = "ath";
  }
  if (/προετοιμασια|προαγωνιστικ|pre-?season/.test(t)) { p.season = "pre"; said.push("Περίοδος: προετοιμασία"); } // i18n-ignore
  else if (/αγωνιστικη περιοδο|μεσα στη σεζον|in-?season|εχει αγωνεσ/.test(t)) { p.season = "in"; said.push("Περίοδος: αγωνιστική"); } // i18n-ignore
  else if (/εκτοσ σεζον|off-?season|διακοπεσ/.test(t)) { p.season = "off"; said.push("Περίοδος: εκτός σεζόν"); } // i18n-ignore

  // Muscle groups to bring up (not the ones only named as painful)
  const focus = FOCUS_WORDS.filter(([name, re]) => {
    const m = t.match(re);
    if (!m || negated(m.index!)) return false;
    if (name === "Ώμοι" && regionsHurt.has("shoulder")) return false;
    if (name === "Πλάτη" && regionsHurt.has("lowback")) return false;
    return !HURT.test(t.slice(Math.max(0, m.index! - 25), m.index! + m[0].length + 25));
  }).map(([name]) => name);
  if (focus.length) { p.focus = [...new Set([...(p.focus ?? []), ...focus])].slice(0, 4); said.push(`Έμφαση: ${focus.join(", ")}`); }

  // Way of training and daily life
  if (/υπερσειρ|superset/.test(t)) { p.style = "supersets"; said.push("Τρόπος: υπερσειρές"); } // i18n-ignore
  else if (/κυκλικ|circuit/.test(t)) { p.style = "circuit"; said.push("Τρόπος: κυκλική προπόνηση"); } // i18n-ignore
  const sleep = t.match(/(\d{1,2})\s*ωρεσ\s*(?:υπνο|κοιμ)|κοιμαται\s*(\d{1,2})/);
  if (sleep) { p.sleep_hours = Number(sleep[1] ?? sleep[2]); said.push(`Ύπνος: ${p.sleep_hours} ώρες`); }
  if (/αγχοσ|στρεσ|stress|πιεσμενοσ|πιεσμενη/.test(t)) { p.stress = 4; said.push("Πολύ άγχος"); } // i18n-ignore
  if (/γραφειο|καθιστικ|καθεται πολλ|desk|sedentary|οδηγοσ/.test(t)) { p.job = "sedentary"; said.push("Καθιστική δουλειά"); } // i18n-ignore
  else if (/οικοδομ|χειρωνακτ|ορθιοσ ολη|σερβιτορ|physical job/.test(t)) { p.job = "active"; said.push("Δουλειά με κίνηση"); } // i18n-ignore
  const pct = t.match(/\+\s*(\d{1,2})\s*%/);
  if (pct) { p.progress_pct = Number(pct[1]); said.push(`Δυσκολία ανά κύκλο: +${p.progress_pct}%`); }

  return { profile: p, understood: said };
}
