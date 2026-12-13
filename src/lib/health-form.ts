// The health declaration (κάρτα υγείας) every member signs in the app, in Greek and English.
// The exact text the member saw is saved with each signature, so this file can change safely:
// when the questions or the declarations change, raise VERSION and every member is asked to sign again.
//
// Draft written for BioFitness (Cyprus). The legal part should be reviewed by a Cyprus lawyer.

export const HEALTH_FORM_VERSION = "2026-12-v1";

type Text = { el: string; en: string };
export type HealthQuestion = { id: string; section: string; text: Text };
export type HealthSection = { id: string; title: Text };

const sections: HealthSection[] = [
  { id: "heart", title: { el: "Καρδιά και κυκλοφορικό", en: "Heart and circulation" } },
  { id: "chronic", title: { el: "Χρόνιες παθήσεις", en: "Chronic conditions" } },
  { id: "meds", title: { el: "Φάρμακα", en: "Medication" } },
  { id: "body", title: { el: "Μύες, οστά και αρθρώσεις", en: "Muscles, bones and joints" } },
  { id: "other", title: { el: "Άλλα", en: "Other" } },
];

const questions: HealthQuestion[] = [
  // Heart and circulation
  { id: "heart", section: "heart", text: { el: "Σου έχει πει ποτέ γιατρός ότι έχεις πρόβλημα με την καρδιά;", en: "Has a doctor ever told you that you have a heart condition?" } },
  { id: "blood_pressure", section: "heart", text: { el: "Έχεις υψηλή αρτηριακή πίεση (υπέρταση);", en: "Do you have high blood pressure (hypertension)?" } },
  { id: "chest_pain", section: "heart", text: { el: "Νιώθεις πόνο ή σφίξιμο στο στήθος σε ηρεμία, στις καθημερινές σου δραστηριότητες ή όταν γυμνάζεσαι;", en: "Do you feel pain or tightness in your chest at rest, during daily activities, or when you exercise?" } },
  { id: "palpitations", section: "heart", text: { el: "Έχεις νιώσει ταχυπαλμίες ή ακανόνιστο χτύπο της καρδιάς;", en: "Have you had palpitations or an irregular heartbeat?" } },
  { id: "dizziness", section: "heart", text: { el: "Τους τελευταίους 12 μήνες έχασες την ισορροπία σου από ζάλη ή έχασες τις αισθήσεις σου (λιποθυμία);", en: "In the past 12 months, have you lost your balance because of dizziness, or lost consciousness (fainted)?" } },
  { id: "breath", section: "heart", text: { el: "Λαχανιάζεις ασυνήθιστα πολύ με μικρή προσπάθεια;", en: "Do you get unusually short of breath with little effort?" } },
  { id: "stroke_clot", section: "heart", text: { el: "Είχες ποτέ εγκεφαλικό, θρόμβωση ή εμβολή;", en: "Have you ever had a stroke, a blood clot (thrombosis) or an embolism?" } },
  { id: "family_heart", section: "heart", text: { el: "Είχε κάποιος στενός συγγενής σου (γονιός, αδελφός/ή) καρδιακό επεισόδιο ή αιφνίδιο θάνατο πριν τα 55 (άνδρας) ή τα 65 (γυναίκα);", en: "Has a close relative (parent, brother or sister) had a heart attack or sudden death before 55 (men) or 65 (women)?" } },
  // Chronic conditions
  { id: "diabetes", section: "chronic", text: { el: "Έχεις διαβήτη (τύπου 1 ή 2);", en: "Do you have diabetes (type 1 or 2)?" } },
  { id: "respiratory", section: "chronic", text: { el: "Έχεις άσθμα ή άλλη πάθηση των πνευμόνων (π.χ. ΧΑΠ);", en: "Do you have asthma or another lung condition (e.g. COPD)?" } },
  { id: "neuro", section: "chronic", text: { el: "Έχεις επιληψία ή άλλη νευρολογική πάθηση;", en: "Do you have epilepsy or another neurological condition?" } },
  { id: "cancer", section: "chronic", text: { el: "Έχεις ή είχες καρκίνο τα τελευταία 5 χρόνια;", en: "Do you have cancer, or have you had cancer in the past 5 years?" } },
  { id: "kidney_liver", section: "chronic", text: { el: "Έχεις πάθηση στα νεφρά, στο συκώτι ή στον θυρεοειδή;", en: "Do you have a kidney, liver or thyroid condition?" } },
  { id: "other_chronic", section: "chronic", text: { el: "Έχεις κάποια άλλη χρόνια πάθηση ή κατάσταση υγείας (σωματική ή ψυχική) που μπορεί να επηρεάσει την άσκηση;", en: "Do you have any other chronic physical or mental health condition that could affect exercise?" } },
  // Medication
  { id: "medication", section: "meds", text: { el: "Παίρνεις αυτή την περίοδο φάρμακα με συνταγή γιατρού (π.χ. για πίεση, καρδιά, διαβήτη, αραίωση αίματος, άσθμα);", en: "Are you currently taking prescribed medication (e.g. for blood pressure, heart, diabetes, blood thinning, asthma)?" } },
  // Muscles, bones and joints
  { id: "joints", section: "body", text: { el: "Έχεις πρόβλημα ή πόνο σε μέση, αυχένα, ώμο, γόνατο, ισχίο ή άλλη άρθρωση;", en: "Do you have a problem or pain in your lower back, neck, shoulder, knee, hip or another joint?" } },
  { id: "injury", section: "body", text: { el: "Είχες τραυματισμό (π.χ. κάταγμα, διάστρεμμα, θλάση, ρήξη) τους τελευταίους 12 μήνες;", en: "Have you had an injury (e.g. fracture, sprain, strain, tear) in the past 12 months?" } },
  { id: "surgery", section: "body", text: { el: "Έκανες χειρουργείο τους τελευταίους 12 μήνες;", en: "Have you had surgery in the past 12 months?" } },
  { id: "bones_hernia", section: "body", text: { el: "Έχεις οστεοπόρωση, κήλη ή δισκοπάθεια;", en: "Do you have osteoporosis, a hernia, or a disc problem?" } },
  // Other
  { id: "pregnancy", section: "other", text: { el: "Είσαι έγκυος ή γέννησες τους τελευταίους 6 μήνες;", en: "Are you pregnant, or have you given birth in the past 6 months?" } },
  { id: "doctor_advice", section: "other", text: { el: "Σου έχει πει γιατρός να μη γυμνάζεσαι ή να γυμνάζεσαι μόνο με ιατρική παρακολούθηση;", en: "Has a doctor told you not to exercise, or to exercise only under medical supervision?" } },
  { id: "unwell", section: "other", text: { el: "Νιώθεις αδιάθετος/η αυτή την περίοδο (π.χ. πυρετός, ίωση, λοίμωξη);", en: "Are you currently unwell (e.g. fever, virus, infection)?" } },
  { id: "other_reason", section: "other", text: { el: "Υπάρχει κάποιος άλλος λόγος που ίσως δεν πρέπει να γυμναστείς;", en: "Is there any other reason why you perhaps should not exercise?" } },
];

const declarations: HealthQuestion[] = [
  {
    id: "truthful",
    section: "legal",
    text: {
      el: "Δηλώνω ότι οι απαντήσεις μου είναι αληθείς και πλήρεις και ότι δεν απέκρυψα καμία πληροφορία για την υγεία μου. Κατανοώ ότι το BioFitness βασίζεται σε αυτές για την ασφάλειά μου και για το πρόγραμμά μου.",
      en: "I declare that my answers are true and complete and that I have not withheld any information about my health. I understand that BioFitness relies on them for my safety and for my training program.",
    },
  },
  {
    id: "doctor",
    section: "legal",
    text: {
      el: "Κατανοώ ότι το προσωπικό του BioFitness δεν είναι γιατροί και δεν δίνει ιατρικές συμβουλές. Συνιστάται να συμβουλευτώ γιατρό πριν ξεκινήσω πρόγραμμα άσκησης. Αν απάντησα ΝΑΙ σε κάποια ερώτηση, θα πάρω έγκριση από τον γιατρό μου πριν γυμναστώ και θα τη δώσω στο γυμναστήριο αν μου ζητηθεί.",
      en: "I understand that the BioFitness staff are not doctors and do not give medical advice. I am advised to consult a doctor before starting an exercise program. If I answered YES to any question, I will get my doctor's approval before exercising and give it to the gym if asked.",
    },
  },
  {
    id: "risk",
    section: "legal",
    text: {
      el: "Κατανοώ ότι η άσκηση έχει κινδύνους, όπως μυϊκούς τραυματισμούς, διαστρέμματα, κατάγματα, πτώσεις, και σε σπάνιες περιπτώσεις καρδιακό επεισόδιο ή και θάνατο. Συμμετέχω στις προπονήσεις, στα μαθήματα και στη χρήση των εγκαταστάσεων και των οργάνων εθελοντικά και με δική μου ευθύνη, και αποδέχομαι αυτούς τους κινδύνους.",
      en: "I understand that exercise carries risks, such as muscle injuries, sprains, fractures, falls and, in rare cases, a heart attack or even death. I take part in training, classes and the use of the facilities and equipment voluntarily and at my own responsibility, and I accept these risks.",
    },
  },
  {
    id: "rules",
    section: "legal",
    text: {
      el: "Θα ακολουθώ τις οδηγίες του προσωπικού και τους κανόνες του γυμναστηρίου, θα χρησιμοποιώ σωστά τα όργανα, θα κάνω προθέρμανση και θα γυμνάζομαι στα όριά μου. Θα σταματήσω αμέσως και θα ενημερώσω το προσωπικό αν νιώσω πόνο στο στήθος, ζάλη, δύσπνοια, έντονο πόνο ή αδιαθεσία.",
      en: "I will follow the staff's instructions and the gym's rules, use the equipment correctly, warm up and train within my limits. I will stop immediately and tell the staff if I feel chest pain, dizziness, shortness of breath, sharp pain or feel unwell.",
    },
  },
  {
    id: "liability",
    section: "legal",
    text: {
      el: "Στον βαθμό που επιτρέπει ο νόμος, το BioFitness, οι ιδιοκτήτες και το προσωπικό του δεν ευθύνονται για τραυματισμό, ασθένεια ή ζημιά που οφείλεται σε δική μου αμέλεια, στο ότι δεν ακολούθησα τις οδηγίες ή τους κανόνες, σε ψευδή ή ελλιπή στοιχεία υγείας που έδωσα, ή στους φυσιολογικούς κινδύνους της άσκησης. Αυτό δεν περιορίζει την ευθύνη του γυμναστηρίου για δική του αμέλεια ή όπου ο νόμος δεν επιτρέπει περιορισμό.",
      en: "To the extent permitted by law, BioFitness, its owners and staff are not liable for injury, illness or damage caused by my own negligence, by my not following instructions or rules, by false or incomplete health information I gave, or by the normal risks of exercise. This does not limit the gym's liability for its own negligence or where the law does not allow a limitation.",
    },
  },
  {
    id: "emergency",
    section: "legal",
    text: {
      el: "Σε περίπτωση ανάγκης, εξουσιοδοτώ το προσωπικό να μου δώσει πρώτες βοήθειες, να καλέσει ασθενοφόρο ή τις υπηρεσίες έκτακτης ανάγκης και να ειδοποιήσει το άτομο επικοινωνίας που έδωσα.",
      en: "In an emergency, I authorise the staff to give me first aid, call an ambulance or the emergency services, and contact the emergency contact I gave.",
    },
  },
  {
    id: "belongings",
    section: "legal",
    text: {
      el: "Κατανοώ ότι το γυμναστήριο δεν ευθύνεται για απώλεια ή ζημιά σε προσωπικά μου αντικείμενα, εκτός αν οφείλεται σε δική του αμέλεια.",
      en: "I understand that the gym is not responsible for the loss of or damage to my personal belongings, unless caused by its own negligence.",
    },
  },
  {
    id: "update",
    section: "legal",
    text: {
      el: "Θα ενημερώσω αμέσως το γυμναστήριο αν αλλάξει κάτι στην υγεία μου (π.χ. νέα διάγνωση, τραυματισμός, εγκυμοσύνη, νέα φάρμακα) και θα ξανασυμπληρώσω την κάρτα όταν μου ζητηθεί.",
      en: "I will tell the gym straight away if anything about my health changes (e.g. a new diagnosis, injury, pregnancy or new medication) and fill in this card again when asked.",
    },
  },
  {
    id: "gdpr",
    section: "legal",
    text: {
      el: "Δίνω τη ρητή συγκατάθεσή μου (άρθρο 9 του Κανονισμού (ΕΕ) 2016/679 – GDPR και Νόμος 125(Ι)/2018) ώστε το BioFitness να επεξεργάζεται τα στοιχεία υγείας μου για την ασφάλειά μου, για τη σωστή προσαρμογή της προπόνησής μου και ως απόδειξη αυτής της δήλωσης. Τα στοιχεία φυλάσσονται με ασφάλεια, τα βλέπουν μόνο εγώ και το προσωπικό του γυμναστηρίου, δεν δίνονται σε τρίτους (εκτός από τις υπηρεσίες έκτακτης ανάγκης όταν χρειαστεί) και κρατούνται όσο είμαι μέλος και όσο απαιτεί ο νόμος. Έχω δικαίωμα πρόσβασης, διόρθωσης και διαγραφής, μπορώ να ανακαλέσω τη συγκατάθεσή μου μέσω της ρεσεψιόν, και να υποβάλω παράπονο στον Επίτροπο Προστασίας Δεδομένων Προσωπικού Χαρακτήρα. Κατανοώ ότι χωρίς αυτή τη δήλωση το γυμναστήριο μπορεί να μη μου επιτρέψει να γυμναστώ.",
      en: "I give my explicit consent (Article 9 of Regulation (EU) 2016/679 – GDPR and Cyprus Law 125(I)/2018) for BioFitness to process my health data for my safety, to adapt my training properly, and as proof of this declaration. The data is kept securely, only I and the gym's staff can see it, it is not shared with third parties (except the emergency services when needed), and it is kept while I am a member and as long as the law requires. I have the right to access, correct and delete it, I can withdraw my consent at the reception, and I can complain to the Commissioner for Personal Data Protection. I understand that without this declaration the gym may not allow me to train.",
    },
  },
  {
    id: "esign",
    section: "legal",
    text: {
      el: "Συμφωνώ να υπογράψω αυτή τη δήλωση ηλεκτρονικά και ότι η ηλεκτρονική μου υπογραφή με δεσμεύει όπως η ιδιόχειρη. Το γυμναστήριο κρατά αντίγραφο με την ημερομηνία και ώρα υπογραφής, που μπορώ να δω στην εφαρμογή.",
      en: "I agree to sign this declaration electronically and that my electronic signature binds me like a handwritten one. The gym keeps a copy with the date and time of signing, which I can see in the app.",
    },
  },
];

export const HEALTH_FORM = {
  title: { el: "Κάρτα υγείας και δήλωση ευθύνης", en: "Health card and declaration of responsibility" },
  intro: {
    el: "Πριν γυμναστείς στο BioFitness, διάβασε προσεκτικά, απάντησε με ειλικρίνεια σε όλες τις ερωτήσεις και υπόγραψε. Αν απαντήσεις ΝΑΙ σε κάποια, μίλησε με τον γιατρό σου πριν γυμναστείς και ενημέρωσε τον προπονητή σου. Οι απαντήσεις σου φυλάσσονται με ασφάλεια και τις βλέπει μόνο το προσωπικό του γυμναστηρίου.",
    en: "Before training at BioFitness, please read carefully, answer every question honestly and sign. If you answer YES to any of them, talk to your doctor before exercising and let your trainer know. Your answers are kept securely and only the gym's staff can see them.",
  },
  sections,
  questions,
  declarations,
};

export type HealthLang = "el" | "en";

/** The exact text shown to the member, in their language: saved with the signature. */
export function formSnapshot(lang: HealthLang, gym = "BioFitness") {
  const g = (x: string) => x.replaceAll("BioFitness", gym);
  return {
    version: HEALTH_FORM_VERSION,
    title: g(HEALTH_FORM.title[lang]),
    intro: g(HEALTH_FORM.intro[lang]),
    sections: HEALTH_FORM.sections.map((s) => ({ id: s.id, title: g(s.title[lang]) })),
    questions: HEALTH_FORM.questions.map((q) => ({ id: q.id, section: q.section, text: g(q.text[lang]) })),
    declarations: HEALTH_FORM.declarations.map((d) => ({ id: d.id, text: g(d.text[lang]) })),
  };
}
export type FormSnapshot = ReturnType<typeof formSnapshot>;
