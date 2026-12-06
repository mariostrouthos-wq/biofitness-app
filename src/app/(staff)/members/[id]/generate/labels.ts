// Text for the profile form, translated on the server and passed to the client component.
import type { T } from "@/lib/i18n/core";
import { CONDITIONS, CONDITION_LABEL, EQUIPMENT, FOCUS, GOAL_LABEL, LEVEL_LABEL, MOVES, MOVE_LABEL, REGIONS, REGION_LABEL, SPORTS, type Goal, type Level } from "@/lib/engine";

const EQUIPMENT_LABEL: Record<keyof typeof EQUIPMENT, string> = {
  barbell: "Μπάρα & rack", dumbbells: "Αλτήρες", bench: "Πάγκος", kettlebell: "Kettlebell", bands: "Λάστιχα αντίστασης", pullup: "Μονόζυγο", dip: "Δίζυγο",
  machines: "Μηχανήματα", cables: "Τροχαλίες", cardio: "Καρδιο μηχανήματα", box: "Κουτί πλειομετρικών / step", medball: "Medicine ball", ball: "Μπάλα σταθεροποίησης (Swiss ball)",
  trx: "TRX", rope: "Σχοινάκι", wheel: "Ροδάκι κοιλιακών",
};

export function generatorLabels(t: T) {
  return {
    goals: (Object.keys(GOAL_LABEL) as Goal[]).map((k) => ({ value: k, label: t(GOAL_LABEL[k]) })),
    levels: (Object.keys(LEVEL_LABEL) as Level[]).map((k) => ({ value: k, label: t(LEVEL_LABEL[k]) })),
    equipment: (Object.keys(EQUIPMENT) as (keyof typeof EQUIPMENT)[]).map((k) => ({ value: k, label: t(EQUIPMENT_LABEL[k]) })),
    regions: REGIONS.map((k) => ({ value: k, label: t(REGION_LABEL[k]) })),
    conditions: CONDITIONS.map((k) => ({ value: k, label: t(CONDITION_LABEL[k]) })),
    moves: MOVES.map((k) => ({ value: k, label: t(MOVE_LABEL[k]) })),
    focus: FOCUS.map((k) => ({ value: k, label: t(k) })),
    sports: Object.values(SPORTS).map((x) => t(x.label)),
    s: {
      aiTitle: t("✍️ Γράψτε το πρόγραμμα που θέλετε"),
      aiHint: t("Π.χ. «Άντρας 25, αρχάριος, πόνος στο γόνατο 5/10, γενική ενδυνάμωση και αποκατάσταση γονάτου, 4 μέρες, πάντα ασκήσεις αποκατάστασης στην προθέρμανση, 4 εβδομάδες, μετά +10% δυσκολία». Μετά γράψτε διορθώσεις, π.χ. «βάλε 3 μέρες» ή «όχι άλματα»."),
      aiSend: t("Στείλε"), aiThinking: t("Σκέφτεται…"), aiYou: t("Εσείς"), aiNote: t("Από το κείμενο συμπληρώνεται μόνο το προφίλ (φαίνεται τι καταλάβαμε). Τις ασκήσεις τις επιλέγει η μηχανή με τους δικούς της κανόνες ασφαλείας και πηγές. Ελέγξτε πάντα την προεπισκόπηση."),
      aiClear: t("Καθαρισμός"), advanced: t("Φόρμα για προχωρημένους"),
      nextBlock: t("➡️ Επόμενο μπλοκ (+{pct}% δυσκολία)"), nextBlockHint: t("Παίρνει το προφίλ του τελευταίου προγράμματος, ανεβάζει τη δυσκολία και λαμβάνει υπόψη τις καταγραφές του μέλους."),
      block: t("Μπλοκ"), weeks: t("Διάρκεια (εβδομάδες)"), weeksAuto: t("Αυτόματα"), progressPct: t("Δυσκολία στο επόμενο μπλοκ (+%)"),
      rehabWarmup: t("Ασκήσεις αποκατάστασης πάντα στην προθέρμανση"),
      basics: t("Βασικά"), age: t("Ηλικία"), sex: t("Φύλο"), male: t("Άνδρας"), female: t("Γυναίκα"), height: t("Ύψος (cm)"), weight: t("Βάρος (kg)"),
      goalSection: t("Στόχος και εμπειρία"), goal: t("Κύριος στόχος"), level: t("Επίπεδο"), levelAuto: t("Από την προπονητική ηλικία"), years: t("Προπονητική ηλικία (χρόνια)"),
      targetDate: t("Ημερομηνία-στόχος (προαιρετικά)"), sport: t("Άθλημα (προαιρετικά)"),
      time: t("Διαθεσιμότητα"), days: t("Ημέρες την εβδομάδα"), minutes: t("Λεπτά ανά προπόνηση"),
      place: t("Χώρος προπόνησης"), gym: t("Γυμναστήριο"), home: t("Σπίτι"), outdoor: t("Έξω"), equipment: t("Διαθέσιμος εξοπλισμός"), gymAll: t("Στο γυμναστήριο θεωρούμε ότι υπάρχει όλος ο εξοπλισμός."),
      health: t("Υγεία και τραυματισμοί"), parq: t("Απάντησε «ναι» σε κάποια ερώτηση του PAR-Q+ (καρδιά, πόνος στο στήθος, ζάλη, φάρμακα για πίεση);"),
      cleared: t("Έχει ιατρική έγκριση για άσκηση"), region: t("Περιοχή"), status: t("Κατάσταση"), none: t("Κανένα"),
      active: t("Οξύς / ενεργός τραυματισμός"), chronic: t("Χρόνιος / παλιός τραυματισμός"), healed: t("Αποκαταστάθηκε"), pain: t("Πόνος (NPRS 0-10)"), surgery: t("Χειρουργείο"),
      conditions: t("Παθήσεις"), consent: t("Το μέλος συμφωνεί να αποθηκευτούν τα στοιχεία υγείας του για τη δημιουργία του προγράμματος."),
      lifestyle: t("Τρόπος ζωής"), sleep: t("Ώρες ύπνου"), stress: t("Στρες 1-5"), job: t("Εργασία"), sedentary: t("Καθιστική"), activeJob: t("Χειρωνακτική / όρθια"),
      prefs: t("Προτιμήσεις"), style: t("Μορφή προπόνησης"), normal: t("Κανονικά σετ"), supersets: t("Υπερσειρές"), circuit: t("Κυκλική"),
      favorites: t("Αγαπημένες ασκήσεις"), never: t("Ασκήσεις που δεν θέλει ποτέ"), add: t("Προσθήκη"), pickExercise: t("Γράψτε όνομα άσκησης"),
      main: t("Τα βασικά"), more: t("Περισσότερα (προαιρετικά)"), moreHint: t("Επίπεδο αναλυτικά, άθλημα, παθήσεις, PAR-Q+, σωματικά στοιχεία, τρόπος ζωής, προτιμήσεις."),
      injuries: t("Τραυματισμοί"), injuriesHint: t("Πατήστε την περιοχή που έχει πρόβλημα."), details: t("Λεπτομέρειες"),
      refresh: t("🔄 Ενημέρωση προεπισκόπησης"), stale: t("Αλλάξατε στοιχεία. Πατήστε «Ενημέρωση προεπισκόπησης» για να δείτε το νέο πρόγραμμα."),
      preview: t("Προεπισκόπηση"), updating: t("Ενημέρωση…"), another: t("🔄 Άλλη πρόταση"), save: t("Αποθήκευση προφίλ"), saved: t("Το προφίλ αποθηκεύτηκε."),
      create: t("✓ Δημιουργία προγράμματος για το μέλος"), creating: t("Δημιουργία…"),
      createHint: t("Το πρόγραμμα ανοίγει στη σελίδα προγράμματος για έλεγχο και αλλαγές. Το μέλος το βλέπει στην εφαρμογή του."),
      warnings: t("Προσοχή"), why: t("Γιατί έτσι"), progression: t("Πρόοδος ανά εβδομάδα"), weeklySets: t("Εβδομαδιαία σετ ανά μυϊκή ομάδα"),
      rehab: t("Πρωτόκολλα αποκατάστασης"), muscles: t("Μύες"), clearance: t("Μόνο με ιατρική έγκριση"), unknown: t("—"),
      consentNeeded: t("Για τα στοιχεία υγείας χρειάζεται η συγκατάθεση του μέλους."), video: t("Βίντεο στο YouTube"),
      season: t("Περίοδος"), seasonOff: t("Εκτός αγώνων"), seasonPre: t("Προετοιμασία"), seasonIn: t("Αγωνιστική περίοδος"),
      focus: t("Έμφαση σε (αδύναμα σημεία ή στόχοι σώματος)"), injuryWeeks: t("Εβδομάδες"), moves: t("Πονάει σε:"),
      checks: t("Έλεγχος εβδομάδας"), sources: t("Πηγές"), learned: t("Η μηχανή έμαθε από το μέλος"),
      template: t("Πρότυπο"), loadTemplate: t("Φόρτωση προτύπου…"), saveTemplate: t("Αποθήκευση ως πρότυπο"), templateName: t("Όνομα προτύπου"), templateSaved: t("Το πρότυπο αποθηκεύτηκε."),
      rulesLink: t("Όλοι οι κανόνες και οι πηγές"),
      grades: t("A = θέση επιστημονικού φορέα, οδηγία ή μετα-ανάλυση · B = τυχαιοποιημένες μελέτες · C = συναίνεση ειδικών ή κλινική κρίση"),
    },
  };
}
export type GeneratorLabels = ReturnType<typeof generatorLabels>;
