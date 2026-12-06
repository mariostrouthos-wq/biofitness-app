"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** A submit button that shows it is working (and cannot be pressed twice) while the form's action runs. */
export function SubmitButton({ children, pending }: { children: ReactNode; pending: ReactNode }) {
  const { pending: busy } = useFormStatus();
  return (
    <button disabled={busy} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
      {busy ? pending : children}
    </button>
  );
}
