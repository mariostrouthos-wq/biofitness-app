import { requireStaff } from "@/lib/auth";
import { createMember } from "../actions";
import { MemberForm } from "../member-form";
import { Card, ErrorNote, PageTitle } from "@/components/ui";

export default async function NewMemberPage({ searchParams }: PageProps<"/members/new">) {
  const { supabase } = await requireStaff();
  const { error } = await searchParams;
  const { data: trainers } = await supabase.from("profiles").select("id, full_name, email").in("role", ["admin", "trainer"]);
  return (
    <>
      <PageTitle>Νέο μέλος</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      <Card><MemberForm action={createMember} trainers={trainers ?? []} /></Card>
    </>
  );
}
