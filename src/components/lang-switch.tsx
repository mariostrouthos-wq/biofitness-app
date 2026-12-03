import { setLang } from "@/lib/i18n/actions";
import { getLang } from "@/lib/i18n/server";
import { HtmlLang } from "./html-lang";

const options = [
  { lang: "el", label: "ΕΛ", title: "Ελληνικά" },
  { lang: "en", label: "EN", title: "English" },
] as const;

/** ΕΛ | EN toggle. Saves the choice in a cookie; the page re-renders in the new language. */
export async function LangSwitch() {
  const current = await getLang();
  return (
    <div className="flex overflow-hidden rounded-lg border border-zinc-300 text-xs dark:border-zinc-700">
      <HtmlLang lang={current} />
      {options.map((o) => (
        <form key={o.lang} action={setLang.bind(null, o.lang)}>
          <button
            type="submit"
            title={o.title}
            aria-pressed={current === o.lang}
            className={`px-2 py-1 font-medium ${current === o.lang ? "bg-emerald-600 text-white" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"}`}
          >
            {o.label}
          </button>
        </form>
      ))}
    </div>
  );
}
