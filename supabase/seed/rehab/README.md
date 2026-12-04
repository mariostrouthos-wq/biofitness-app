# Πρωτόκολλα αποκατάστασης (JSON)

Ένα αρχείο `<key>.json` ανά δημοσιευμένο πρωτόκολλο. Το `supabase/seed/rehab.mjs` τα διαβάζει,
και το `node scripts/gen-library-sql.mjs` τα γράφει στο `library.sql` (ελληνικά) και στο
`src/lib/i18n/en-rehab.ts` (αγγλικά). Έλεγχος χωρίς εγγραφή: `node scripts/gen-library-sql.mjs --check`.

Κανόνες περιεχομένου:
- Περίληψη με δικά μας λόγια, όχι αντιγραφή κειμένου. Ονόματα ασκήσεων και αριθμοί (εβδομάδες, μοίρες, %) επιτρέπονται.
- Μόνο ό,τι γράφει το πρωτότυπο. Δεν προσθέτουμε φάσεις, ασκήσεις ή κριτήρια που δεν υπάρχουν.
- Κάθε κείμενο είναι ζεύγος `["ελληνικά", "English"]`. Κείμενο χωρίς ελληνικά γράμματα (π.χ. `"10"`, `"3′"`, `"30″"`) μπορεί να είναι σκέτο string.

```jsonc
{
  "key": "rehab-uwh-acl-pt-graft",          // rehab-<mgb|bwh|uwh>-<λατινικά-με-παύλες>, μοναδικό
  "org": "UW Health Sports Medicine",       // ή "Mass General Brigham Sports Medicine (Massachusetts General Hospital)", "Brigham and Women's Hospital"
  "source_title": "Rehabilitation Guidelines for ACL Reconstruction ...", // ο τίτλος του PDF, στα αγγλικά
  "revised": "8/2024",                       // αν υπάρχει, αλλιώς null
  "url": "https://...pdf",
  "surgical": true,                          // false για συντηρητική αντιμετώπιση (χωρίς χειρουργείο)
  "name": ["Χιαστός (ACL) με μόσχευμα επιγονατιδικού τένοντα", "ACL reconstruction with patellar tendon graft"],
  "condition": "Γόνατο",                     // ένα από τα CONDITIONS στο rehab.mjs
  "days_per_week": 3,
  "duration_weeks": 36,                      // ως την τελευταία φάση
  "summary": ["2-3 προτάσεις: για ποιον είναι, τι ιδιαίτερο έχει.", "Same in English."],
  "phases": [
    {
      "week": 1,                             // εβδομάδα έναρξης της φάσης (1 = πρώτη εβδομάδα)
      "title": ["Φάση 1 · εβδ. 0-2: προστασία μοσχεύματος", "Phase 1 · wk 0-2: protect the graft"],
      "criteria": [
        "Φάση 1 (εβδ. 0-2): περιορισμοί (νάρθηκας, φόρτιση, εύρος). Επόμενη φάση όταν: κριτήρια.",
        "Phase 1 (wk 0-2): precautions (brace, weight bearing, range). Next phase when: criteria."
      ],
      "items": [
        // [name_en από exercises.txt ή rehab/exercises-*.txt, σετ, επαναλήψεις, διάλειμμα σε δευτ., σημείωση ή null]
        ["Quad Set", 3, "10 × 5″", 30, null],
        ["Straight Leg Raise", 3, "10", 30, ["μόνο αν το γόνατο μένει τεντωμένο", "only if the knee stays straight"]],
        ["Single-leg Stand", 3, ["30″ ανά πόδι", "30″ per leg"], 15, null]
      ]
    }
  ]
}
```

Νέες ασκήσεις που λείπουν από το ασκησιολόγιο: σε `rehab/exercises-<όνομα>.txt`, με τη μορφή του
`exercises.txt` (8 πεδία με `|`, κατηγορία `Αποκατάσταση`). Πρώτα ελέγξτε ότι δεν υπάρχει ήδη κάτι αντίστοιχο.
