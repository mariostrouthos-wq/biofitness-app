import { getLang } from "@/lib/i18n/server";
import { LANGS, LANG_NAMES, type Lang } from "@/lib/i18n/core";
import { HtmlLang } from "./html-lang";
import { LangSelect } from "./lang-select";

/**
 * Language picker. The member app has Greek, English and the main European languages; the CRM (staff)
 * passes `only` = Greek and English. Saves the choice in a cookie.
 */
export async function LangSwitch({ only }: { only?: readonly Lang[] } = {}) {
  const current = await getLang();
  return (
    <>
      <HtmlLang lang={current} />
      <LangSelect current={current} options={(only ?? LANGS).map((l) => ({ lang: l, name: LANG_NAMES[l] }))} />
    </>
  );
}
