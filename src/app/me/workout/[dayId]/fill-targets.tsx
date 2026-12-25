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
        // The bar at the bottom counts it and keeps it
        box?.dispatchEvent(new Event("input", { bubbles: true }));
      }}
      className="mt-1 min-h-10 text-sm font-medium text-emerald-700 underline dark:text-emerald-400"
    >
      {label}
    </button>
  );
}
