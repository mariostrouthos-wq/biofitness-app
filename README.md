# BioFitness

CRM και προγράμματα προπόνησης για το BioFitness: διαχείριση μελών, συνδρομών, πληρωμών, μαθημάτων, ασκησιολογίου με βίντεο YouTube, προγραμμάτων και αυτόματων μηνυμάτων.

Τεχνολογία: Next.js (web), Supabase (βάση δεδομένων, σύνδεση χρηστών, αρχεία), και αργότερα Expo για iOS και Android.

## Τι υπάρχει σήμερα (βήμα 2: εφαρμογή διαχείρισης)

| Σελίδα | Τι κάνει |
| --- | --- |
| Αρχική | Σημερινά μαθήματα, check-in ημέρας, λήξεις 7 ημερών, οφειλές |
| Μέλη | Αναζήτηση, νέο μέλος, καρτέλα με συνδρομές, πληρωμές, check-in, μετρήσεις, προγράμματα |
| Μαθήματα | Εβδομαδιαίο πρόγραμμα, επαναλαμβανόμενα μαθήματα, κρατήσεις, παρουσίες, όριο θέσεων |
| Ασκησιολόγιο | Ασκήσεις με σύνδεσμο YouTube, μυϊκή ομάδα, οδηγίες |
| Προγράμματα | Πρότυπα ανά εβδομάδα/ημέρα με σετ, επαναλήψεις, διάλειμμα. Ανάθεση σε μέλος ως προσωπικό αντίγραφο |
| Πακέτα | Τιμοκατάλογος (χρόνου, συνεδριών, personal) |
| Μηνύματα | Κανόνες αυτόματων μηνυμάτων (γενέθλια, λήξεις, οφειλές, απουσία, μαζική αποστολή) μέσω email, SMS, WhatsApp, Viber, Telegram |

Ρόλοι: **admin** (όλα), **trainer** (όλα εκτός από ρυθμίσεις πακέτων/μηνυμάτων και διαγραφή πληρωμών), **client** (μόνο τα δικά του δεδομένα, για την εφαρμογή πελάτη). Οι κανόνες πρόσβασης ελέγχονται μέσα στη βάση (Row Level Security).

## Εγκατάσταση

1. Φτιάξτε project στο [supabase.com](https://supabase.com) (περιοχή EU, π.χ. Frankfurt).
2. Στο SQL editor τρέξτε με τη σειρά τα αρχεία του `supabase/migrations/`.
3. Αντιγράψτε το `.env.example` σε `.env.local` και βάλτε URL και anon key (Project Settings > API).
4. `npm install` και `npm run dev`, μετά ανοίξτε http://localhost:3000.
5. Στο Supabase > Authentication > Users δημιουργήστε τον πρώτο χρήστη. **Ο πρώτος χρήστης γίνεται αυτόματα admin.** Όσοι ακολουθούν είναι client· κάντε τους trainer από τον πίνακα `profiles`.

Όταν ένας πελάτης φτιάξει λογαριασμό με το ίδιο email που έχει η καρτέλα μέλους, συνδέεται αυτόματα με αυτήν.

## Online

- Η εφαρμογή ανεβαίνει αυτόματα στο Vercel σε κάθε αλλαγή του `main` (https://biofitness-app.vercel.app).
- Στο Vercel > Settings > Environment Variables ορίζονται τα `NEXT_PUBLIC_SUPABASE_URL` και `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Στο Supabase > Authentication > URL Configuration, το Site URL είναι η διεύθυνση του Vercel.

## Αυτόματα μηνύματα

- Η βάση βάζει κάθε ώρα στην ουρά τα μηνύματα της ημέρας (`enqueue_due_messages`). Κάθε μήνυμα στέλνεται μία φορά.
- Η function `supabase/functions/send-messages` στέλνει την ουρά. Ανέβασμα: `supabase functions deploy send-messages --no-verify-jwt`.
- Τα κανάλια ενεργοποιούνται όταν οριστούν τα secrets τους (`supabase secrets set ...`), δείτε την αρχή του αρχείου της function. Χωρίς secrets, τα μηνύματα του καναλιού σημειώνονται «Παραλείφθηκε».
- Το `supabase/cron.sql` ρυθμίζει το χρονοπρόγραμμα (pg_cron).

Σημειώσεις ανά κανάλι: το WhatsApp θέλει εγκεκριμένο πρότυπο από τη Meta, το Viber θέλει bot στο οποίο ο πελάτης έχει κάνει subscribe, και στο Telegram ο πελάτης πρέπει να έχει πατήσει Start στο bot.

## Έλεγχοι

```bash
npm run lint
npm run build
# Έλεγχοι SQL σε απλή Postgres (χωρίς Supabase):
PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/run.sh
```
