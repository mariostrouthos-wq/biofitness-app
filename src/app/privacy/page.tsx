import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy policy · BioFitness" };

// Public page (no sign-in), linked from the Meta app settings for WhatsApp.
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
      <h1 className="text-2xl font-semibold text-emerald-600">BioFitness: Privacy policy</h1>
      <p className="text-zinc-500">Last updated: 25 December 2026</p>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Who we are</h2>
        <p>
          BioFitness is a gym run by BIOAPHRODITE LTD, Agios Athanasios Avenue 29, Limassol, Cyprus. This policy covers the
          BioFitness app (biofitness-app.vercel.app) and the messages we send to members by email and WhatsApp.
          Contact: info@biozeusfitness.com.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">What we keep</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Member details: name, phone number, email, date of birth, membership and payment history.</li>
          <li>Training data that members or our trainers enter: programs, workouts and progress.</li>
          <li>WhatsApp messages that members send to our WhatsApp number, so our staff can answer them.</li>
          <li>If a member connects the Fit&amp;NutriPlans app: when they agreed, the workouts of the coach&apos;s program they log there, and which days they opened it. Which exercise hurt is received only if the member allows it separately.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Why we use it</h2>
        <p>
          To run memberships, take payments, prepare training programs, and send members service messages such as
          membership expiry reminders, balance reminders and birthday wishes. We never sell personal data and we do not use
          it for advertising by third parties.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Who processes it for us</h2>
        <p>
          Supabase (database, EU region), Vercel (app hosting), Resend (email) and Meta Platforms (WhatsApp Business
          Platform). They process the data only to provide their service to us.
        </p>
        <p>
          Map pictures come from OpenStreetMap: when a page with a map opens, your device asks its servers for them and they
          see your IP address. &quot;Near me&quot; uses your location only on your device, after you allow it. We do not
          receive or keep it.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Your choices</h2>
        <p>
          You can ask us at any time to see, correct or delete your data, or to stop WhatsApp or email messages: reply
          &quot;STOP&quot; on WhatsApp, email info@biozeusfitness.com, or tell us at the reception. We keep membership and
          payment records for as long as the law requires.
        </p>
      </section>

      <hr className="border-zinc-200 dark:border-zinc-800" />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Πολιτική απορρήτου (Ελληνικά)</h2>
        <p>
          Οι εικόνες του χάρτη έρχονται από το OpenStreetMap: όταν ανοίγει σελίδα με χάρτη, η συσκευή σας τις ζητά από τους
          διακομιστές του, που βλέπουν τη διεύθυνση IP σας. Το «Κοντά μου» χρησιμοποιεί την τοποθεσία σας μόνο μέσα στη
          συσκευή σας, αφού το επιτρέψετε. Δεν τη λαμβάνουμε και δεν την κρατάμε.
        </p>
        <p>
          Το BioFitness (BIOAPHRODITE LTD, Λεωφ. Αγίου Αθανασίου 29, Λεμεσός) κρατά τα στοιχεία των μελών του (όνομα,
          τηλέφωνο, email, ημερομηνία γέννησης, συνδρομές, πληρωμές, προπονήσεις) και τα μηνύματα WhatsApp που μας στέλνουν,
          μόνο για τη λειτουργία του γυμναστηρίου και για ενημερωτικά μηνύματα προς τα μέλη (λήξη συνδρομής, υπόλοιπο,
          γενέθλια). Αν ένα μέλος συνδέσει την εφαρμογή Fit&amp;NutriPlans, αφού συμφωνήσει, βλέπουμε τις προπονήσεις
          του προγράμματός του που καταγράφει εκεί και ποιες μέρες την άνοιξε. Το σε ποια άσκηση πόνεσε το βλέπουμε μόνο με
          ξεχωριστή άδειά του. Δεν πουλάμε ούτε δίνουμε τα στοιχεία σε τρίτους για διαφήμιση. Μπορείτε να ζητήσετε να δείτε, να
          διορθώσετε ή να διαγράψετε τα στοιχεία σας, ή να σταματήσετε τα μηνύματα, απαντώντας «STOP» στο WhatsApp ή στο
          info@biozeusfitness.com.
        </p>
      </section>
    </main>
  );
}
