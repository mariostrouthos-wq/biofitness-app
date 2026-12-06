import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";

const TABS = [
  { key: "programs", href: "/programs", label: "Προγράμματα" },
  { key: "exercises", href: "/exercises", label: "Ασκησιολόγιο" },
  { key: "settings", href: "/programs/settings", label: "Ρυθμίσεις" },
] as const;

/** The tabs of the «Προπονήσεις» menu section: programs, exercise library and program settings in one place. */
export async function TrainingTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  const { t } = await getI18n();
  return (
    <nav className="mb-5 flex gap-1 border-b border-zinc-200 text-sm print:hidden dark:border-zinc-800" aria-label={t("Προπονήσεις")}>
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          className={`-mb-px border-b-2 px-3 py-2 font-medium ${tab.key === active ? "border-emerald-600 text-emerald-700 dark:text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-white"}`}
        >
          {t(tab.label)}
        </Link>
      ))}
    </nav>
  );
}
