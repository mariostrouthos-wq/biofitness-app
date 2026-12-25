"use client";

import { useEffect, useSyncExternalStore } from "react";
import { isLang, type Lang } from "@/lib/i18n/langs";

// These pages show when something has already gone wrong, so they carry their own few texts and ask the server for nothing.
type Texts = { missing: string; missingText: string; error: string; errorText: string; offline: string; offlineText: string; retry: string; home: string };
const TEXTS: Record<Lang, Texts> = {
  el: { missing: "Η σελίδα δεν βρέθηκε", missingText: "Ο σύνδεσμος μπορεί να είναι παλιός ή λάθος.", error: "Κάτι πήγε στραβά", errorText: "Δοκίμασε ξανά. Αν συνεχιστεί, πες το στο γυμναστήριο.", offline: "Δεν υπάρχει σύνδεση", offlineText: "Έλεγξε το ίντερνετ και δοκίμασε ξανά.", retry: "Δοκίμασε ξανά", home: "Αρχική" }, // i18n-ignore
  en: { missing: "Page not found", missingText: "The link may be old or wrong.", error: "Something went wrong", errorText: "Try again. If it keeps happening, tell your gym.", offline: "No connection", offlineText: "Check your internet and try again.", retry: "Try again", home: "Home" },
  de: { missing: "Seite nicht gefunden", missingText: "Der Link ist vielleicht alt oder falsch.", error: "Etwas ist schiefgelaufen", errorText: "Versuche es erneut. Wenn es wieder passiert, sag deinem Studio Bescheid.", offline: "Keine Verbindung", offlineText: "Prüfe dein Internet und versuche es erneut.", retry: "Erneut versuchen", home: "Startseite" },
  fr: { missing: "Page introuvable", missingText: "Le lien est peut-être ancien ou incorrect.", error: "Un problème est survenu", errorText: "Réessaie. Si cela continue, préviens ta salle.", offline: "Pas de connexion", offlineText: "Vérifie ta connexion et réessaie.", retry: "Réessayer", home: "Accueil" },
  es: { missing: "Página no encontrada", missingText: "Puede que el enlace sea antiguo o incorrecto.", error: "Algo ha ido mal", errorText: "Inténtalo de nuevo. Si continúa, avisa a tu gimnasio.", offline: "Sin conexión", offlineText: "Revisa tu conexión e inténtalo de nuevo.", retry: "Reintentar", home: "Inicio" },
  it: { missing: "Pagina non trovata", missingText: "Il link potrebbe essere vecchio o sbagliato.", error: "Qualcosa è andato storto", errorText: "Riprova. Se continua, avvisa la tua palestra.", offline: "Nessuna connessione", offlineText: "Controlla la connessione e riprova.", retry: "Riprova", home: "Home" },
  pt: { missing: "Página não encontrada", missingText: "O link pode ser antigo ou estar errado.", error: "Algo correu mal", errorText: "Tenta de novo. Se continuar, avisa o teu ginásio.", offline: "Sem ligação", offlineText: "Verifica a internet e tenta de novo.", retry: "Tentar de novo", home: "Início" },
  nl: { missing: "Pagina niet gevonden", missingText: "De link is misschien oud of onjuist.", error: "Er ging iets mis", errorText: "Probeer het opnieuw. Blijft het gebeuren, vertel het je sportschool.", offline: "Geen verbinding", offlineText: "Controleer je internet en probeer het opnieuw.", retry: "Opnieuw proberen", home: "Home" },
  pl: { missing: "Nie znaleziono strony", missingText: "Link może być stary lub błędny.", error: "Coś poszło nie tak", errorText: "Spróbuj ponownie. Jeśli to się powtarza, powiedz o tym w klubie.", offline: "Brak połączenia", offlineText: "Sprawdź internet i spróbuj ponownie.", retry: "Spróbuj ponownie", home: "Strona główna" },
  ru: { missing: "Страница не найдена", missingText: "Возможно, ссылка устарела или неверна.", error: "Что-то пошло не так", errorText: "Попробуй ещё раз. Если повторится, сообщи в свой зал.", offline: "Нет сети", offlineText: "Проверь интернет и попробуй ещё раз.", retry: "Повторить", home: "Главная" },
};

function readLang(): Lang {
  const chosen = document.cookie.match(/(?:^|; )lang=(\w+)/)?.[1];
  if (isLang(chosen)) return chosen;
  const phone = navigator.language.slice(0, 2).toLowerCase();
  return isLang(phone) ? phone : "en";
}
const online = (change: () => void) => {
  addEventListener("online", change);
  addEventListener("offline", change);
  return () => {
    removeEventListener("online", change);
    removeEventListener("offline", change);
  };
};

function Trouble({ kind, retry }: { kind: "missing" | "error"; retry?: () => void }) {
  const lang = useSyncExternalStore(() => () => {}, readLang, () => "en" as const);
  const connected = useSyncExternalStore(online, () => navigator.onLine, () => true);
  const t = TEXTS[lang];
  const what = kind === "error" && !connected ? "offline" : kind;
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-sm flex-col items-center justify-center gap-3 px-6 py-10 text-center" role={kind === "error" ? "alert" : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden className="h-14 w-14 fill-none stroke-emerald-600 stroke-[1.5] [stroke-linecap:round] [stroke-linejoin:round]">
        {what === "missing" ? <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 4.5 4.5M9 9l4 4m0-4-4 4" /> : what === "offline" ? <path d="M3 3l18 18M5 12.5a10 10 0 0 1 4-2.3m5.5.2a10 10 0 0 1 4.5 2.1M8.5 16a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 4-2.6m5-1.1A15 15 0 0 1 22 8.8M12 19.5h.01" /> : <path d="M12 8v5m0 3.5h.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />}
      </svg>
      <h1 className="text-xl font-semibold">{t[what]}</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{t[`${what}Text`]}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {retry && <button type="button" onClick={retry} className="min-h-12 rounded-xl bg-emerald-600 px-5 font-semibold text-white hover:bg-emerald-700">{t.retry}</button>}
        {/* A full page load on purpose: after an error the app starts clean. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className={`inline-flex min-h-12 items-center rounded-xl px-5 font-semibold ${retry ? "border border-zinc-300 dark:border-zinc-700" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}>{t.home}</a>
      </div>
    </div>
  );
}

export const MissingPage = () => <Trouble kind="missing" />;

export function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return <Trouble kind="error" retry={retry} />;
}
