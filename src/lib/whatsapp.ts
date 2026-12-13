// WhatsApp "click to chat" links (https://wa.me/...). They open WhatsApp on the
// phone or computer with the member's chat and the message already typed; the
// staff member just presses Send. Free, no WhatsApp Business account needed.

/** Phone number as WhatsApp wants it: country code + number, digits only. Cyprus (+357) when no code is given. */
export function waNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let s = phone.replace(/[^\d+]/g, "");
  if (s.startsWith("+")) s = s.slice(1);
  else if (s.startsWith("00")) s = s.slice(2);
  else if (/^[29]\d{7}$/.test(s)) s = "357" + s; // Cyprus number without the country code
  s = s.replace(/\D/g, "");
  return s.length >= 8 && s.length <= 15 ? s : null;
}

/** wa.me link for a phone number, with an optional message already typed in. */
export function waLink(phone: string | null | undefined, text?: string | null): string | null {
  const n = waNumber(phone);
  if (!n) return null;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export const firstName = (fullName: string | null | undefined) => (fullName ?? "").trim().split(/\s+/)[0] ?? "";

export type WaLang = "el" | "en";

export type WaVars = {
  name: string;
  package?: string | null;
  endDate?: string | null;
  balance?: string | null;
  /** The member's online pay link (/pay/<token>) */
  payLink?: string | null;
  appUrl: string;
  email?: string | null;
  /** The gym's name (BioFitness if not given). */
  gym?: string;
};

export const WA_TEMPLATES = ["free", "expiring", "expired", "balance", "program", "invite", "missed", "birthday"] as const;
export type WaTemplate = (typeof WA_TEMPLATES)[number];

/** Ready-made messages to members, in Greek or English. */
export function waMessage(kind: WaTemplate, lang: WaLang, v: WaVars): string {
  const n = v.name;
  const g = v.gym ?? "BioFitness";
  const el: Record<WaTemplate, string> = {
    free: `Γεια σου ${n}! `,
    expiring: `Γεια σου ${n}! Η συνδρομή σου${v.package ? ` «${v.package}»` : ""} λήγει στις ${v.endDate ?? "—"}. Θέλεις να την ανανεώσουμε; 💪 ${g}`,
    expired: `Γεια σου ${n}! Η συνδρομή σου έληξε${v.endDate ? ` στις ${v.endDate}` : ""}. Σε περιμένουμε πίσω, πες μας πότε να την ανανεώσουμε! 💪 ${g}`,
    balance: `Γεια σου ${n}! Μια φιλική υπενθύμιση ότι υπάρχει υπόλοιπο ${v.balance ?? ""} στον λογαριασμό σου στο ${g}. Μπορείς να το τακτοποιήσεις στην επόμενη επίσκεψή σου${v.payLink ? ` ή online με κάρτα εδώ: ${v.payLink}` : ""}. Ευχαριστούμε!`,
    program: `Γεια σου ${n}! Το νέο σου πρόγραμμα προπόνησης είναι έτοιμο στην εφαρμογή: ${v.appUrl}/me 💪`,
    invite: `Γεια σου ${n}! Σου ετοιμάσαμε λογαριασμό στην εφαρμογή του ${g} για τα προγράμματα και τις προπονήσεις σου. Μπες εδώ: ${v.appUrl}/login${v.email ? ` και γράψε το email σου (${v.email}). Θα σου έρθει κωδικός εισόδου.` : ""}`,
    missed: `Γεια σου ${n}! Μας έλειψες στο ${g} 🙂 Όλα καλά; Πες μας πότε να σε περιμένουμε!`,
    birthday: `Χρόνια πολλά ${n}! 🎉 Όλη η ομάδα του ${g} σου εύχεται υγεία και δύναμη!`,
  };
  const en: Record<WaTemplate, string> = {
    free: `Hi ${n}! `,
    expiring: `Hi ${n}! Your membership${v.package ? ` "${v.package}"` : ""} ends on ${v.endDate ?? "—"}. Shall we renew it? 💪 ${g}`,
    expired: `Hi ${n}! Your membership ended${v.endDate ? ` on ${v.endDate}` : ""}. We'd love to see you back, just tell us when to renew it! 💪 ${g}`,
    balance: `Hi ${n}! A friendly reminder that there is a balance of ${v.balance ?? ""} on your ${g} account. You can settle it on your next visit${v.payLink ? ` or online by card here: ${v.payLink}` : ""}. Thank you!`,
    program: `Hi ${n}! Your new training program is ready in the app: ${v.appUrl}/me 💪`,
    invite: `Hi ${n}! We've set up your account in the ${g} app for your programs and workouts. Sign in here: ${v.appUrl}/login${v.email ? ` and enter your email (${v.email}). You'll get a sign-in code.` : ""}`,
    missed: `Hi ${n}! We've missed you at ${g} 🙂 Is everything OK? Let us know when to expect you!`,
    birthday: `Happy birthday ${n}! 🎉 Everyone at ${g} wishes you health and strength!`,
  };
  return (lang === "en" ? en : el)[kind];
}

/** DD/MM/YYYY, the way people write dates in messages. */
export const waDate = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : null);

