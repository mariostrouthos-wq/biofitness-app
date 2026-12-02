import { redirect } from "next/navigation";

/** Send the user back to `path` with an error message shown by <ErrorNote>. */
export function fail(path: string, message: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}error=${encodeURIComponent(message)}`);
}

/** Translate common Postgres errors into Greek messages for staff. */
export function dbMessage(err: { code?: string; message: string }) {
  switch (err.code) {
    case "23505":
      return "Υπάρχει ήδη εγγραφή με αυτά τα στοιχεία.";
    case "23514":
      return "Κάποια τιμή δεν είναι έγκυρη.";
    case "42501":
      return "Δεν έχετε δικαίωμα για αυτή την ενέργεια.";
    case "P0001":
      return err.message;
    default:
      return "Κάτι πήγε στραβά: " + err.message;
  }
}
