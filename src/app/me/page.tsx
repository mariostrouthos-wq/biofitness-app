import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { signOut } from "@/app/login/actions";

// Placeholder until the client app (step 3) is built.
export default function MePage() {
  return (
    <Suspense fallback={null}>
      <Me />
    </Suspense>
  );
}

async function Me() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "client") redirect("/");
  return (
    <main className="mx-auto max-w-md p-6 text-center">
      <h1 className="mb-2 text-2xl font-semibold">Καλώς ήρθατε στο BioFitness</h1>
      <p className="mb-6 text-zinc-600">Η εφαρμογή πελατών έρχεται σύντομα.</p>
      <form action={signOut}><button className="underline">Έξοδος</button></form>
    </main>
  );
}
