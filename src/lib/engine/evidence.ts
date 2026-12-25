// Sources behind the engine's rules. Each rule the engine applies cites one or more of these ids
// (Msg.src), so the coach and the client see where a rule comes from. Grade: A = position stand,
// guideline or meta-analysis; B = randomised trials; C = expert consensus or clinical judgement.
// Only published, citable works go here; a rule with no source here is marked as clinical judgement.

export type Source = { id: string; short: string; cite: string; url: string; grade: "A" | "B" | "C" };

export const SOURCES: Record<string, Source> = {
  acsm2009: {
    id: "acsm2009", short: "ACSM 2009", grade: "A",
    cite: "American College of Sports Medicine. Progression models in resistance training for healthy adults. Med Sci Sports Exerc. 2009;41(3):687-708.",
    url: "https://doi.org/10.1249/MSS.0b013e3181915670",
  },
  garber2011: {
    id: "garber2011", short: "ACSM 2011", grade: "A",
    cite: "Garber CE, et al. Quantity and quality of exercise for developing and maintaining cardiorespiratory, musculoskeletal, and neuromotor fitness in apparently healthy adults. Med Sci Sports Exerc. 2011;43(7):1334-59.",
    url: "https://doi.org/10.1249/MSS.0b013e318213fefb",
  },
  who2020: {
    id: "who2020", short: "WHO 2020", grade: "A",
    cite: "Bull FC, et al. World Health Organization 2020 guidelines on physical activity and sedentary behaviour. Br J Sports Med. 2020;54(24):1451-62.",
    url: "https://doi.org/10.1136/bjsports-2020-102955",
  },
  nsca2016: {
    id: "nsca2016", short: "NSCA 2016", grade: "C",
    cite: "Haff GG, Triplett NT, eds. Essentials of Strength Training and Conditioning. 4th ed. NSCA / Human Kinetics; 2016.",
    url: "https://www.nsca.com/education/books/essentials-of-strength-training-and-conditioning/",
  },
  schoenfeld2017: {
    id: "schoenfeld2017", short: "Schoenfeld 2017", grade: "A",
    cite: "Schoenfeld BJ, Ogborn D, Krieger JW. Dose-response relationship between weekly resistance training volume and increases in muscle mass: a systematic review and meta-analysis. J Sports Sci. 2017;35(11):1073-82.",
    url: "https://doi.org/10.1080/02640414.2016.1210197",
  },
  schoenfeld2016: {
    id: "schoenfeld2016", short: "Schoenfeld 2016", grade: "A",
    cite: "Schoenfeld BJ, Ogborn D, Krieger JW. Effects of resistance training frequency on measures of muscle hypertrophy: a systematic review and meta-analysis. Sports Med. 2016;46(11):1689-97.",
    url: "https://doi.org/10.1007/s40279-016-0543-8",
  },
  refalo2023: {
    id: "refalo2023", short: "Refalo 2023", grade: "A",
    cite: "Refalo MC, et al. Influence of resistance training proximity-to-failure on skeletal muscle hypertrophy: a systematic review with meta-analysis. Sports Med. 2023;53(3):649-65.",
    url: "https://doi.org/10.1007/s40279-022-01784-y",
  },
  helms2016: {
    id: "helms2016", short: "Helms 2016", grade: "C",
    cite: "Helms ER, et al. Application of the repetitions in reserve-based rating of perceived exertion scale for resistance training. Strength Cond J. 2016;38(4):42-9.",
    url: "https://doi.org/10.1519/SSC.0000000000000218",
  },
  grgic2018: {
    id: "grgic2018", short: "Grgic 2018", grade: "A",
    cite: "Grgic J, et al. Effects of rest interval duration in resistance training on measures of muscular strength: a systematic review. Sports Med. 2018;48(1):137-51.",
    url: "https://doi.org/10.1007/s40279-017-0788-x",
  },
  rhea2002: {
    id: "rhea2002", short: "Rhea 2002", grade: "B",
    cite: "Rhea MR, et al. A comparison of linear and daily undulating periodized programs with equated volume and intensity for strength. J Strength Cond Res. 2002;16(2):250-5.",
    url: "https://pubmed.ncbi.nlm.nih.gov/11991778/",
  },
  parq2011: {
    id: "parq2011", short: "PAR-Q+ 2011", grade: "A",
    cite: "Warburton DER, et al. The Physical Activity Readiness Questionnaire for Everyone (PAR-Q+) and electronic Physical Activity Readiness Medical Examination (ePARmed-X+). Health Fit J Can. 2011;4(2):3-23.",
    url: "https://hfjc.library.ubc.ca/index.php/HFJC/article/view/103",
  },
  pescatello2019: {
    id: "pescatello2019", short: "ACSM 2019 (υπέρταση)", grade: "A",
    cite: "Pescatello LS, et al. Physical activity to prevent and treat hypertension: a systematic review. Med Sci Sports Exerc. 2019;51(6):1314-23.",
    url: "https://doi.org/10.1249/MSS.0000000000001943",
  },
  kanaley2022: {
    id: "kanaley2022", short: "ACSM 2022 (διαβήτης)", grade: "A",
    cite: "Kanaley JA, et al. Exercise/physical activity in individuals with type 2 diabetes: a consensus statement from the American College of Sports Medicine. Med Sci Sports Exerc. 2022;54(2):353-68.",
    url: "https://doi.org/10.1249/MSS.0000000000002800",
  },
  acog2020: {
    id: "acog2020", short: "ACOG 2020", grade: "A",
    cite: "American College of Obstetricians and Gynecologists. Physical activity and exercise during pregnancy and the postpartum period. Committee Opinion No. 804. Obstet Gynecol. 2020;135(4):e178-88.",
    url: "https://doi.org/10.1097/AOG.0000000000003772",
  },
  beck2017: {
    id: "beck2017", short: "ESSA 2017 (οστεοπόρωση)", grade: "A",
    cite: "Beck BR, et al. Exercise and Sports Science Australia (ESSA) position statement on exercise prescription for the prevention and management of osteoporosis. J Sci Med Sport. 2017;20(5):438-45.",
    url: "https://doi.org/10.1016/j.jsams.2016.10.001",
  },
  fragala2019: {
    id: "fragala2019", short: "NSCA 2019 (ηλικιωμένοι)", grade: "A",
    cite: "Fragala MS, et al. Resistance training for older adults: position statement from the National Strength and Conditioning Association. J Strength Cond Res. 2019;33(8):2019-52.",
    url: "https://doi.org/10.1519/JSC.0000000000003230",
  },
  faigenbaum2009: {
    id: "faigenbaum2009", short: "NSCA 2009 (νέοι)", grade: "A",
    cite: "Faigenbaum AD, et al. Youth resistance training: updated position statement paper from the National Strength and Conditioning Association. J Strength Cond Res. 2009;23(5 Suppl):S60-79.",
    url: "https://doi.org/10.1519/JSC.0b013e31819df407",
  },
  silbernagel2007: {
    id: "silbernagel2007", short: "Silbernagel 2007", grade: "B",
    cite: "Silbernagel KG, et al. Continued sporting activity, using a pain-monitoring model, during rehabilitation in patients with Achilles tendinopathy: a randomized controlled study. Am J Sports Med. 2007;35(6):897-906.",
    url: "https://doi.org/10.1177/0363546506298279",
  },
  lauersen2014: {
    id: "lauersen2014", short: "Lauersen 2014", grade: "A",
    cite: "Lauersen JB, Bertelsen DM, Andersen LB. The effectiveness of exercise interventions to prevent sports injuries: a systematic review and meta-analysis of randomised controlled trials. Br J Sports Med. 2014;48(11):871-7.",
    url: "https://doi.org/10.1136/bjsports-2013-092538",
  },
  vanderhorst2015: {
    id: "vanderhorst2015", short: "van der Horst 2015", grade: "B",
    cite: "van der Horst N, et al. The preventive effect of the Nordic hamstring exercise on hamstring injuries in amateur soccer players: a randomized controlled trial. Am J Sports Med. 2015;43(6):1316-23.",
    url: "https://doi.org/10.1177/0363546515574057",
  },
  haroy2019: {
    id: "haroy2019", short: "Harøy 2019", grade: "B",
    cite: "Harøy J, et al. The Adductor Strengthening Programme prevents groin problems among male football players: a cluster-randomised controlled trial. Br J Sports Med. 2019;53(3):150-7.",
    url: "https://doi.org/10.1136/bjsports-2017-098937",
  },
  soligard2008: {
    id: "soligard2008", short: "FIFA 11+ 2008", grade: "B",
    cite: "Soligard T, et al. Comprehensive warm-up programme to prevent injuries in young female footballers: cluster randomised controlled trial. BMJ. 2008;337:a2469.",
    url: "https://doi.org/10.1136/bmj.a2469",
  },
  paluch2022: {
    id: "paluch2022", short: "Paluch 2022 (βήματα)", grade: "A",
    cite: "Paluch AE, et al. Daily steps and all-cause mortality: a meta-analysis of 15 international cohorts. Lancet Public Health. 2022;7(3):e219-28.",
    url: "https://doi.org/10.1016/S2468-2667(21)00302-9",
  },
  schumann2022: {
    id: "schumann2022", short: "Schumann 2022", grade: "A",
    cite: "Schumann M, et al. Compatibility of concurrent aerobic and strength training for skeletal muscle size and function: an updated systematic review and meta-analysis. Sports Med. 2022;52(3):601-612.",
    url: "https://doi.org/10.1007/s40279-021-01587-7",
  },
  murphy2022: {
    id: "murphy2022", short: "Murphy & Koehler 2022", grade: "A",
    cite: "Murphy C, Koehler K. Energy deficiency impairs resistance training gains in lean mass but not strength: a meta-analysis and meta-regression. Scand J Med Sci Sports. 2022;32(1):125-137.",
    url: "https://doi.org/10.1111/sms.14075",
  },
  jager2017: {
    id: "jager2017", short: "ISSN 2017 (πρωτεΐνη)", grade: "A",
    cite: "Jäger R, et al. International Society of Sports Nutrition position stand: protein and exercise. J Int Soc Sports Nutr. 2017;14:20.",
    url: "https://doi.org/10.1186/s12970-017-0177-8",
  },
  clinical: {
    id: "clinical", short: "Κλινική κρίση", grade: "C",
    cite: "Κλινική κρίση φυσικοθεραπευτή/προπονητή (εμβιομηχανική φόρτιση των αρθρώσεων), χωρίς άμεση ερευνητική μέτρηση.",
    url: "",
  },
};

/** Short labels of a rule's sources, e.g. "ACSM 2009, Schoenfeld 2017". */
export const sourceLabel = (ids?: readonly string[]) => (ids ?? []).map((i) => SOURCES[i]?.short).filter(Boolean).join(", ");

/** Every source cited in a list of messages, in order of first use. */
export function citedSources(msgs: readonly { src?: string[] }[]): Source[] {
  const seen = new Set<string>();
  for (const m of msgs) for (const s of m.src ?? []) seen.add(s);
  return [...seen].map((s) => SOURCES[s]).filter(Boolean);
}

/** The engine's rules in plain words, by area, with their sources: shown on the coach's rules page. */
export const RULES: { area: string; rules: { k: string; src: string[] }[] }[] = [
  { area: "Ασφάλεια και υγεία", rules: [
    { k: "Ερωτηματολόγιο PAR-Q+: με «ναι» σε κάποια ερώτηση, πρόγραμμα μόνο με ιατρική έγκριση και χαμηλή ένταση.", src: ["parq2011"] },
    { k: "Υπέρταση: χωρίς κράτηση αναπνοής, μέτρια ένταση, αερόβια τις περισσότερες ημέρες.", src: ["pescatello2019"] },
    { k: "Διαβήτης τύπου 2: αερόβια και δύναμη, όχι πάνω από 2 συνεχόμενες ημέρες χωρίς άσκηση.", src: ["kanaley2022"] },
    { k: "Οστεοπόρωση: προοδευτική δύναμη και ήπια κρούση, χωρίς κάμψη της σπονδυλικής στήλης υπό φορτίο.", src: ["beck2017"] },
    { k: "Εγκυμοσύνη και μετά τον τοκετό: μέτρια ένταση, χωρίς ύπτια θέση μετά το 1ο τρίμηνο και χωρίς κίνδυνο πτώσης.", src: ["acog2020"] },
    { k: "Ηλικιωμένοι: δύναμη 2-3 φορές την εβδομάδα, ισορροπία και ισχύς για πρόληψη πτώσεων.", src: ["fragala2019"] },
    { k: "Ανήλικοι: τεχνική πρώτα, επίβλεψη, προοδευτική επιβάρυνση.", src: ["faigenbaum2009"] },
    { k: "Τραυματισμοί: αποκλείονται οι ασκήσεις που φορτίζουν την περιοχή, ανάλογα με τον πόνο (0-10), τη διάρκεια και τις κινήσεις που πονάνε. Πόνος έως 3/10 στην άσκηση είναι αποδεκτός.", src: ["silbernagel2007", "clinical"] },
    { k: "Κάθε άσκηση και κάθε εναλλακτική ελέγχεται ξανά για ασφάλεια σε κάθε εβδομάδα.", src: ["clinical"] },
  ] },
  { area: "Όγκος, συχνότητα και ένταση", rules: [
    { k: "Εβδομαδιαία σετ ανά μεγάλη μυϊκή ομάδα ανάλογα με το επίπεδο (περίπου 6-10 αρχάριοι έως 12-20 προχωρημένοι).", src: ["schoenfeld2017", "acsm2009"] },
    { k: "Κάθε μεγάλη μυϊκή ομάδα τουλάχιστον 2 φορές την εβδομάδα.", src: ["schoenfeld2016"] },
    { k: "Ένταση με επαναλήψεις σε απόθεμα (RIR): 3-4 στην εκμάθηση, 1-3 στην πρόοδο. Όχι αποτυχία στις βασικές ασκήσεις.", src: ["helms2016", "refalo2023"] },
    { k: "Διαλείμματα: 2-3 λεπτά στις βασικές ασκήσεις δύναμης, 60-90″ στις βοηθητικές.", src: ["grgic2018"] },
    { k: "Ισορροπία ώθησης και έλξης, και μονόπλευρη άσκηση ποδιών κάθε εβδομάδα.", src: ["nsca2016"] },
  ] },
  { area: "Πρόοδος και περιοδισμός", rules: [
    { k: "Γραμμική πρόοδος για αρχάριους: +1 επανάληψη ή +2,5% βάρος όταν βγαίνουν όλες οι επαναλήψεις.", src: ["acsm2009"] },
    { k: "Κυματοειδής περιοδισμός (βαριά και ελαφριά ημέρα) για μέτριους και προχωρημένους.", src: ["rhea2002"] },
    { k: "Αποφόρτιση κάθε 4-6 εβδομάδες. Οι βοηθητικές ασκήσεις αλλάζουν κάθε 4 εβδομάδες.", src: ["nsca2016"] },
    { k: "Αρχικό βάρος από τεστ δύναμης (βάρος × επαναλήψεις → 1RM), με απόθεμα επαναλήψεων.", src: ["nsca2016", "helms2016"] },
    { k: "Επανεκτίμηση κάθε 4-6 εβδομάδες και στο τέλος κάθε προγράμματος.", src: ["acsm2009", "nsca2016"] },
  ] },
  { area: "Αερόβια, άθλημα και πρόληψη", rules: [
    { k: "Τουλάχιστον 150′ μέτριας ή 75′ έντονης αερόβιας άσκησης την εβδομάδα, και βήματα κάθε μέρα.", src: ["who2020", "garber2011", "paluch2022"] },
    { k: "Ασκήσεις πρόληψης τραυματισμών για το άθλημα (π.χ. Nordic, Copenhagen, FIFA 11+).", src: ["lauersen2014", "vanderhorst2015", "haroy2019", "soligard2008"] },
    { k: "Αγωνιστική περίοδος: −30% όγκος. Προετοιμασία: προστίθενται πλειομετρικά.", src: ["nsca2016"] },
    { k: "Πρωτεΐνη 1,6-2,2 g/kg την ημέρα για μυϊκή μάζα και δύναμη.", src: ["jager2017"] },
  ] },
  { area: "Εξατομίκευση", rules: [
    { k: "Οι ασκήσεις βαθμολογούνται από τον στόχο, το επίπεδο, τον εξοπλισμό, τους χρόνιους τραυματισμούς, τις προτιμήσεις του γυμναστηρίου και όσα μαθαίνει η μηχανή από το μέλος (αλλαγές, πόνος, στασιμότητα).", src: ["clinical"] },
    { k: "Ο πελάτης αλλάζει άσκηση μόνο σε ίδια κίνηση και ίδια ή ευκολότερη δυσκολία. Ο προπονητής ειδοποιείται.", src: ["clinical"] },
  ] },
];
