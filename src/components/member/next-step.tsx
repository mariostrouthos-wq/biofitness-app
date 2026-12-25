import Link from "next/link";

/** An empty member page: what will be here, and what the member can do now. The first link is the main one. */
export function NextStep({ title, text, links }: { title: string; text: string; links: { href: string; label: string }[] }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-zinc-800">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{text}</p>
      <div className="mt-4 grid gap-2">
        {links.map((l, i) => (
          <Link key={l.href} href={l.href} className={`flex min-h-12 items-center justify-center rounded-xl px-4 text-center font-semibold ${i === 0 ? "bg-emerald-600 text-white hover:bg-emerald-700" : "border border-zinc-300 dark:border-zinc-700"}`}>{l.label}</Link>
        ))}
      </div>
    </section>
  );
}
