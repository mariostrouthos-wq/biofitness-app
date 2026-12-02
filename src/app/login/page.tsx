import { Suspense } from "react";
import { signIn } from "./actions";
import { Button, ErrorNote, Field } from "@/components/ui";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form action={signIn} className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-center text-2xl font-semibold">BioFitness</h1>
        <Suspense fallback={null}>
          <LoginError searchParams={searchParams} />
        </Suspense>
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Κωδικός" name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" className="w-full">Σύνδεση</Button>
      </form>
    </main>
  );
}

async function LoginError({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error } = await searchParams;
  return <ErrorNote message={typeof error === "string" ? error : null} />;
}
