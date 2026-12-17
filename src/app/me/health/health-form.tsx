"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { FormSnapshot } from "@/lib/health-form";
import { signHealthDeclaration } from "./actions";
import { SignaturePad } from "./signature-pad";

export type HealthLabels = {
  yes: string; no: string; medications: string; medicationsHint: string; clearance: string; guardian: string; guardianName: string; details: string; detailsHint: string; emergency: string; emergencyName: string; emergencyPhone: string;
  declare: string; name: string; sign: string; signHint: string; clear: string; submit: string; sending: string; riskNote: string;
};

const box = "rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-zinc-900/5 p-4 dark:ring-zinc-800 dark:bg-zinc-900";
const input = "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

/** The health declaration the member fills in and signs. */
export function HealthForm({ form, fullName, L }: { form: FormSnapshot; fullName: string; L: HealthLabels }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [declarations, setDeclarations] = useState<Record<string, boolean>>({});
  const [details, setDetails] = useState("");
  const [medications, setMedications] = useState("");
  const [doctorClearance, setDoctorClearance] = useState<boolean | null>(null);
  const [guardian, setGuardian] = useState(false);
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [signerName, setSignerName] = useState(fullName);
  const [signature, setSignature] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const risk = Object.values(answers).some(Boolean);

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await signHealthDeclaration({ answers, details, medications, doctorClearance, guardian, emergencyName, emergencyPhone, declarations, signerName, signature });
      if (res.error) setError(res.error);
      else router.replace("/me/health?signed=1");
    });

  return (
    <div className="space-y-4">
      {form.sections.map((sec) => (
        <section key={sec.id} className={`${box} space-y-4`}>
          <h2 className="font-semibold">{sec.title}</h2>
          {form.questions.filter((q) => q.section === sec.id).map((q) => (
            <div key={q.id}>
              <p className="text-sm">{form.questions.indexOf(q) + 1}. {q.text}</p>
              <YesNo value={answers[q.id]} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} L={L} />
              {q.id === "medication" && answers.medication && (
                <textarea value={medications} onChange={(e) => setMedications(e.target.value)} rows={2} maxLength={2000} placeholder={L.medicationsHint} aria-label={L.medications} className={`${input} mt-2`} />
              )}
            </div>
          ))}
        </section>
      ))}

      {risk && (
        <div className={`${box} space-y-2 border-amber-300 dark:border-amber-800`}>
          <p className="text-sm text-amber-800 dark:text-amber-200">⚠️ {L.riskNote}</p>
          <label className="block text-sm font-medium">{L.details}</label>
          <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} maxLength={4000} placeholder={L.detailsHint} className={input} />
          <p className="pt-2 text-sm font-medium">{L.clearance}</p>
          <YesNo value={doctorClearance ?? undefined} onChange={setDoctorClearance} L={L} />
        </div>
      )}

      <div className={`${box} space-y-2`}>
        <p className="text-sm font-medium">{L.emergency}</p>
        <input value={emergencyName} onChange={(e) => setEmergencyName(e.target.value)} maxLength={200} placeholder={L.emergencyName} className={input} />
        <input value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} maxLength={60} placeholder={L.emergencyPhone} inputMode="tel" className={input} />
      </div>

      <div className={`${box} space-y-3`}>
        <p className="text-sm font-medium">{L.declare}</p>
        {form.declarations.map((d) => (
          <label key={d.id} className="flex gap-3 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={!!declarations[d.id]} onChange={(e) => setDeclarations((x) => ({ ...x, [d.id]: e.target.checked }))} />
            <span>{d.text}</span>
          </label>
        ))}
      </div>

      <div className={`${box} space-y-3`}>
        <label className="flex gap-3 text-sm">
          <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={guardian} onChange={(e) => { setGuardian(e.target.checked); setSignerName(e.target.checked ? "" : fullName); }} />
          <span>{L.guardian}</span>
        </label>
        <div>
          <label className="mb-1 block text-sm font-medium">{guardian ? L.guardianName : L.name}</label>
          <input value={signerName} onChange={(e) => setSignerName(e.target.value)} maxLength={200} className={input} />
        </div>
        <div>
          <p className="mb-1 text-sm font-medium">{L.sign}</p>
          <SignaturePad onChange={setSignature} clearLabel={L.clear} hint={L.signHint} />
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <button type="button" onClick={submit} disabled={busy} className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-60">
        {busy ? L.sending : L.submit}
      </button>
    </div>
  );
}

function YesNo({ value, onChange, L }: { value: boolean | undefined; onChange: (v: boolean) => void; L: HealthLabels }) {
  return (
    <div className="mt-2 flex gap-2">
      {[true, false].map((v) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium ${value === v ? (v ? "border-amber-500 bg-amber-500 text-white" : "border-emerald-600 bg-emerald-600 text-white") : "border-zinc-300 dark:border-zinc-700"}`}
        >
          {v ? L.yes : L.no}
        </button>
      ))}
    </div>
  );
}
