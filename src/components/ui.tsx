import { Icon } from "@/components/icons";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { getI18n } from "@/lib/i18n/server";

export { Button, TextButton } from "./button";

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">{children}</h1>
      {action}
    </div>
  );
}

export function Card({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      {title && <h2 className="mb-3 font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

/** A card with a form for something new: closed until it is pressed, so the page opens on what is already there. */
export function AddCard({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group min-w-0 rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold text-emerald-700 dark:text-emerald-400 [&::-webkit-details-marker]:hidden">
        <Icon name="plus" className="h-5 w-5 transition group-open:rotate-45" />{title}
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}

export function Field({ label, ...props }: { label: string } & ComponentProps<"input">) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm">
      <span className="text-zinc-600 dark:text-zinc-400">{label}</span>
      <input
        {...props}
        className="w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
      />
    </label>
  );
}

export function Select({
  label,
  children,
  ...props
}: { label: string; children: ReactNode } & ComponentProps<"select">) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm">
      <span className="text-zinc-600 dark:text-zinc-400">{label}</span>
      <select
        {...props}
        className="w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
      >
        {children}
      </select>
    </label>
  );
}

export function TextArea({ label, ...props }: { label: string } & ComponentProps<"textarea">) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm">
      <span className="text-zinc-600 dark:text-zinc-400">{label}</span>
      <textarea
        {...props}
        className="w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
      />
    </label>
  );
}

export function LinkButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
      {children}
    </Link>
  );
}

export async function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: boolean }) {
  const { t } = await getI18n();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
          <tr>{head.map((h) => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">{children}</tbody>
      </table>
      {empty && <p className="px-2 py-4 text-sm text-zinc-500">{t("Δεν υπάρχουν εγγραφές ακόμα.")}</p>}
    </div>
  );
}

/** A short green "done" line after an action. */
export function OkNote({ children }: { children: ReactNode }) {
  return <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{children}</p>;
}

export function Td({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <td className={`px-2 py-2 ${className}`}>{children}</td>;
}

/** Shows an error message; messages from server actions are written in Greek and translated here. */
export async function ErrorNote({ message }: { message?: string | null }) {
  if (!message) return null;
  const { t } = await getI18n();
  return <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{t(message)}</p>;
}
