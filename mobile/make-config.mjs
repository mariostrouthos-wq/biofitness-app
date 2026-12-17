// Φτιάχνει το capacitor.config.json από τις μεταβλητές του Codemagic (ή τις προεπιλογές).
// Builds capacitor.config.json from environment variables (Codemagic) or the defaults below.
//   APP_NAME   όνομα στο κινητό / name under the icon            (default: BioZeus)
//   APP_ID     bundle id / application id (ΔΕΝ αλλάζει μετά την πρώτη υποβολή) (default: com.biozeusfitness.app)
//   APP_URL    η διεύθυνση της εφαρμογής / the web app            (default: https://biofitness-app.vercel.app)
//   GYM_CODE   μόνο για εφαρμογή ενός γυμναστηρίου (επί πληρωμή): ανοίγει κατευθείαν αυτό το γυμναστήριο
//              only for a single-gym branded app: skips the gym-code screen
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const name = process.env.APP_NAME || "BioZeus";
const id = process.env.APP_ID || "com.biozeusfitness.app";
const url = (process.env.APP_URL || "https://biofitness-app.vercel.app").replace(/\/$/, "");
const gym = (process.env.GYM_CODE || "").trim().toLowerCase();
const host = new URL(url).host;
// The shared app starts at the gym-code screen; a gym's own app goes straight to its sign-in page.
const start = gym ? `${url}/login?gym=${encodeURIComponent(gym)}` : `${url}/me`;

const config = {
  appId: id,
  appName: name,
  webDir: "www",
  backgroundColor: "#ffffff",
  server: {
    url: start,
    allowNavigation: [host],
    // Χωρίς ίντερνετ: τοπική σελίδα με «Δοκίμασε ξανά» / offline page with a retry button
    errorPath: "offline.html",
  },
  // Ο server αναγνωρίζει την εφαρμογή από αυτό (πρώτα ρωτά το γυμναστήριο) / the server shows the gym-code screen for it
  // Ειδοποιήσεις: φαίνονται και όταν η εφαρμογή είναι ανοιχτή / notifications also show while the app is open
  plugins: { PushNotifications: { presentationOptions: ["badge", "sound", "banner", "list"] } },
  appendUserAgent: `GymApp/1.0${gym ? ` Gym/${gym}` : ""}`,
  ios: { contentInset: "never", backgroundColor: "#ffffff" },
  android: { backgroundColor: "#ffffff" },
};
writeFileSync(join(here, "capacitor.config.json"), JSON.stringify(config, null, 2) + "\n");
writeFileSync(join(here, "www", "app.json"), JSON.stringify({ name, start }) + "\n");
console.log(`capacitor.config.json: ${name} (${id}) → ${start}`);
