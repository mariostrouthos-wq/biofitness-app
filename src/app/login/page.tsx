import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { sendCode, signIn, verifyCode } from "./actions";
import { Button, ErrorNote, Field } from "@/components/ui";
import { LangSwitch } from "@/components/lang-switch";
import { HashSession } from "./hash-session";
import { getI18n } from "@/lib/i18n/server";
import { DEFAULT_GYM, chosenGym, gymByCode } from "@/lib/gym";
import { gymShareMeta } from "@/lib/public-gym";
import { GymBrand } from "@/components/gym-brand";
import { GymTheme } from "@/components/gym-theme";

export async function generateMetadata({ searchParams }: PageProps<"/login">): Promise<Metadata> {
  return gymShareMeta((await searchParams).gym ?? DEFAULT_GYM.code, "join");
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <HashSession />
      <Suspense fallback={null}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const box = "space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900";

async function LoginForm({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error, code, staff, gym: gymParam } = await searchParams;
  const { t } = await getI18n();
  const email = (await cookies()).get("otp_email")?.value;
  // The gym: from a link or QR code (?gym=xfitness), else the one picked before, else BioFitness.
  const fromLink = typeof gymParam === "string" ? await gymByCode(gymParam) : null;
  const gym = fromLink ?? (await chosenGym()) ?? DEFAULT_GYM;
  const err = <ErrorNote message={typeof error === "string" ? error : null} />;
  const title = <h1 className="text-center"><GymTheme gym={gym} /><GymBrand gym={gym} size="lg" /></h1>;

  let body;
  if (staff) {
    body = (
      <form action={signIn} className={box}>
        {title}
        <p className="text-center text-sm text-zinc-500">{t("Σύνδεση προσωπικού")}</p>
        {err}
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label={t("Κωδικός")} name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" className="w-full">{t("Σύνδεση")}</Button>
        <p className="text-center text-sm"><Link href="/login" className="text-zinc-500 underline">{t("Είμαι μέλος")}</Link></p>
      </form>
    );
  } else if (code && email) {
    body = (
      <form action={verifyCode} className={box}>
        {title}
        {err}
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("Στείλαμε κωδικό στο {email}. Γράψτε τον εδώ ή πατήστε τον σύνδεσμο στο email.", { email })}</p>
        <Field label={t("Κωδικός από το email")} name="token" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,12}" required autoFocus />
        <Button type="submit" className="w-full">{t("Είσοδος")}</Button>
        <p className="text-center text-sm"><Link href="/login" className="text-zinc-500 underline">{t("Άλλο email ή νέος κωδικός")}</Link></p>
      </form>
    );
  } else {
    body = (
      <form action={sendCode} className={box}>
        {title}
        <p className="text-center text-sm text-zinc-500">{t("Γράψτε το email που έχετε δώσει στο γυμναστήριο. Θα σας στείλουμε κωδικό εισόδου.")}</p>
        {err}
        <input type="hidden" name="gym" value={gym.code} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={email ?? ""} />
        <Button type="submit" className="w-full">{t("Στείλε μου κωδικό")}</Button>
        <p className="text-center text-sm"><Link href="/join" className="text-zinc-500 underline">{t("Άλλο γυμναστήριο;")}</Link></p>
        <p className="text-center text-sm"><Link href="/login?staff=1" className="text-zinc-500 underline">{t("Σύνδεση προσωπικού με κωδικό πρόσβασης")}</Link></p>
      </form>
    );
  }

  return (
    <div className="w-full max-w-sm">
      {body}
      <div className="mt-4 flex justify-center"><LangSwitch /></div>
    </div>
  );
}
