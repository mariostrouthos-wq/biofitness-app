import { requireStaff } from "@/lib/auth";
import { createMember } from "../actions";
import { MemberForm } from "../member-form";
import { Card, ErrorNote, PageTitle } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";

export default async function NewMemberPage({ searchParams }: PageProps<"/members/new">) {
  const { t } = await getI18n();
  const { supabase } = await requireStaff();
  const { error, name } = await searchParams;
  const [{ data: trainers }, { data: locations }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email").in("role", ["admin", "trainer"]),
    supabase.from("locations").select("id, name").eq("active", true).order("name"),
  ]);
  return (
    <>
      <PageTitle>{t("Νέο μέλος")}</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      <Card><MemberForm action={createMember} trainers={trainers ?? []} locations={locations ?? []} initialName={typeof name === "string" ? name.slice(0, 120) : undefined} /></Card>
    </>
  );
}
