import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Button, Card, ErrorNote, Field, PageTitle, Table, Td } from "@/components/ui";
import { createProgram } from "./actions";

export default async function ProgramsPage({ searchParams }: PageProps<"/programs">) {
  const { supabase } = await requireStaff();
  const { error } = await searchParams;
  const { data: programs } = await supabase
    .from("programs")
    .select("id, name, description, program_days(count)")
    .eq("is_template", true)
    .order("name");

  return (
    <>
      <PageTitle>Πρότυπα προγραμμάτων</PageTitle>
      <ErrorNote message={typeof error === "string" ? error : null} />
      <div className="mb-4">
        <Card title="Νέο πρόγραμμα">
          <form action={createProgram} className="grid gap-3 sm:grid-cols-4 sm:items-end">
            <Field label="Όνομα" name="name" required placeholder="π.χ. Full body αρχάριοι" />
            <div className="sm:col-span-2"><Field label="Περιγραφή" name="description" /></div>
            <Button type="submit">Δημιουργία</Button>
          </form>
        </Card>
      </div>
      <Card>
        <p className="mb-3 text-sm text-zinc-500">Τα πρότυπα ανατίθενται σε μέλη από την καρτέλα του μέλους. Κάθε μέλος παίρνει δικό του αντίγραφο που μπορείτε να προσαρμόσετε.</p>
        <Table head={["Πρόγραμμα", "Ημέρες", "Περιγραφή"]} empty={!programs?.length}>
          {programs?.map((p) => (
            <tr key={p.id}>
              <Td><Link className="font-medium underline" href={`/programs/${p.id}`}>{p.name}</Link></Td>
              <Td>{(p.program_days as unknown as { count: number }[])[0]?.count ?? 0}</Td>
              <Td className="text-zinc-500">{p.description ?? ""}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
