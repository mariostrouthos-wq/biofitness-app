import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Icon } from "@/components/icons";
import { Card, LinkButton, PageTitle } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { searchMembers } from "@/lib/member-search";
import { today } from "@/lib/format";
import { ViberLink, WhatsAppLink } from "@/components/whatsapp";

export default async function MembersPage({ searchParams }: PageProps<"/members">) {
  const { t, date, euro } = await getI18n();
  const { supabase, profile } = await requireStaff();
  const { q, status, mine, sort } = await searchParams;
  const onlyMine = mine === "1";
  const order = sort === "expiry" || sort === "balance" || sort === "newest" ? sort : "name";
  const search = typeof q === "string" ? q.trim() : "";
  const showInactive = status === "all";

  let query = supabase
    .from("members")
    .select("id, full_name, phone, email, status, created_at, memberships(ends_on)")
    .order(order === "newest" ? "created_at" : "full_name", { ascending: order !== "newest" })
    .limit(order === "name" || order === "newest" ? 200 : 3000);
  // Accents, capitals and Greek/Latin letters don't matter in the search.
  if (search) query = query.in("id", (await searchMembers(supabase, search, 50)).map((m) => m.id));
  if (!showInactive) query = query.eq("status", "active");
  if (onlyMine) query = query.eq("trainer_id", profile.id);
  const { data: found } = await query;
  const allIds = found?.map((m) => m.id) ?? [];
  const balanceOf = new Map<string, number>();
  for (let i = 0; i < allIds.length; i += 300) {
    const { data: balances } = await supabase.from("member_balances").select("member_id, balance").in("member_id", allIds.slice(i, i + 300));
    for (const b of balances ?? []) balanceOf.set(b.member_id as string, Number(b.balance));
  }
  const endsOf = (m: NonNullable<typeof found>[number]) =>
    (m.memberships as { ends_on: string | null }[]).map((x) => x.ends_on).filter(Boolean).sort().pop() ?? null;
  const now = today();
  const members = [...(found ?? [])]
    .sort((a, b) =>
      order === "balance" ? (balanceOf.get(b.id) ?? 0) - (balanceOf.get(a.id) ?? 0)
      : order === "expiry" ? (endsOf(a) ?? "9999").localeCompare(endsOf(b) ?? "9999")
      : 0,
    )
    .slice(0, 200);

  return (
    <>
      <PageTitle
        action={
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <LinkButton href="/members/new">{t("+ Νέο μέλος")}</LinkButton>
            <details className="group relative">
              <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium [&::-webkit-details-marker]:hidden dark:border-zinc-700 dark:bg-zinc-900">
                <Icon name="menu" className="h-4 w-4" />{t("Περισσότερα")}
              </summary>
              <ul className="absolute left-0 z-20 max-sm:right-0 max-sm:left-auto mt-2 w-64 rounded-xl border border-zinc-200 bg-white p-1.5 text-sm shadow-xl sm:left-auto sm:right-0 dark:border-zinc-700 dark:bg-zinc-900">
                {([["/members/at-risk", t("Μέλη σε κίνδυνο")], ["/members/fitnutriplans", "Fit&NutriPlans"], ["/members/health", t("Κάρτες υγείας")], ["/kiosk", t("Σάρωση εισόδου")], ["/members/import", t("Εισαγωγή από αρχείο")]] as const).map(([href, label]) => (
                  <li key={href}><Link href={href} className="flex min-h-10 items-center rounded-lg px-3 hover:bg-zinc-100 dark:hover:bg-zinc-800">{label}</Link></li>
                ))}
                <li><a href="/members/export" download className="flex min-h-10 items-center rounded-lg px-3 hover:bg-zinc-100 dark:hover:bg-zinc-800">{t("Εξαγωγή Excel")}</a></li>
              </ul>
            </details>
          </div>
        }
      >
        {t("Μέλη")}
      </PageTitle>
      <Card>
        <form className="mb-4 flex flex-wrap gap-2">
          <input name="q" defaultValue={search} placeholder={t("Αναζήτηση με όνομα, τηλέφωνο ή email")}
            className="min-w-64 flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="status" value="all" defaultChecked={showInactive} /> {t("Και ανενεργά")}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="mine" value="1" defaultChecked={onlyMine} /> {t("Οι πελάτες μου")}
          </label>
          <select name="sort" defaultValue={order} aria-label={t("Ταξινόμηση")} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950">
            <option value="name">{t("Ταξινόμηση: όνομα")}</option>
            <option value="expiry">{t("Ταξινόμηση: λήγουν πρώτα")}</option>
            <option value="balance">{t("Ταξινόμηση: χρωστούν περισσότερα")}</option>
            <option value="newest">{t("Ταξινόμηση: νεότερα μέλη")}</option>
          </select>
          <button className="min-h-10 rounded-lg border border-zinc-300 px-4 text-sm font-medium dark:border-zinc-700">{t("Αναζήτηση")}</button>
        </form>
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {members.map((m) => {
            const ends = endsOf(m);
            const open = (m.memberships as { ends_on: string | null }[]).some((x) => !x.ends_on);
            const ended = !open && (!ends || ends < now);
            const balance = balanceOf.get(m.id) ?? 0;
            return (
              <li key={m.id} className="flex items-center gap-2">
                <Link href={`/members/${m.id}`} className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-x-4 rounded-lg px-2 py-3 text-sm hover:bg-zinc-50 sm:grid-cols-[2fr_1fr_1fr_6rem] dark:hover:bg-zinc-800">
                  <span className="truncate font-medium">{m.full_name}{m.status === "inactive" && <span className="ml-2 rounded-full bg-zinc-200 px-2 text-xs font-normal text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300">{t("Ανενεργό")}</span>}</span>
                  <span className="hidden truncate text-zinc-500 sm:block">{m.phone ?? ""}</span>
                  <span className={`order-last text-xs sm:order-none sm:text-sm ${ended ? "text-red-600 dark:text-red-400" : "text-zinc-500"}`}>
                    {open ? t("Χωρίς λήξη") : ends ? (ended ? t("Έληξε στις {date}", { date: date(ends) }) : t("Έως {date}", { date: date(ends) })) : t("Χωρίς συνδρομή")}
                  </span>
                  <span className={`text-right tabular-nums ${balance > 0 ? "font-medium text-red-600 dark:text-red-400" : "text-zinc-400"}`}>{balance > 0 ? euro(balance) : "—"}</span>
                </Link>
                <span className="flex shrink-0 items-center">
                  <WhatsAppLink phone={m.phone} title={t("Μήνυμα στο WhatsApp")} />
                  <span className="hidden sm:inline"><ViberLink phone={m.phone} title={t("Μήνυμα στο Viber")} /></span>
                </span>
              </li>
            );
          })}
        </ul>
        {!members.length && <p className="px-2 py-6 text-center text-sm text-zinc-500">{search ? t("Κανένα μέλος δεν ταιριάζει") : t("Δεν υπάρχουν εγγραφές ακόμα.")}</p>}
      </Card>
    </>
  );
}
