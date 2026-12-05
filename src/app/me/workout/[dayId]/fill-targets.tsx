"use client";

/** Fills the empty boxes of one exercise with their grey targets, for a member who did exactly what was planned. */
export function FillTargets({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        const box = e.currentTarget.closest("section");
        box?.querySelectorAll<HTMLInputElement>("input[inputmode]").forEach((x) => {
          if (!x.value && x.placeholder) x.value = x.placeholder;
        });
      }}
      className="mt-1 text-xs font-medium text-emerald-700 underline dark:text-emerald-400"
    >
      {label}
    </button>
  );
}
