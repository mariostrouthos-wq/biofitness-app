"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";

const LOOK = {
  primary: "bg-emerald-600 text-white hover:bg-emerald-700",
  ghost: "border border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800",
  danger: "border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950",
};

export const Spinner = () => (
  <span aria-hidden className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
);

/**
 * The app's button. While its form is being sent it shows a spinner and cannot be pressed again, so a slow
 * connection never records a payment or a check-in twice. With `confirm` it asks first.
 */
export function Button({ children, variant = "primary", confirm, onClick, disabled, className = "", ...props }: ComponentProps<"button"> & { variant?: keyof typeof LOOK; confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      {...props}
      disabled={disabled || pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
        else onClick?.(e);
      }}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-60 ${LOOK[variant]} ${className}`}
    >
      {pending && <Spinner />}
      {children}
    </button>
  );
}

/** A button that looks like a small link (table rows). Same protection against double presses. */
export function TextButton({ children, confirm, onClick, disabled, className = "", ...props }: ComponentProps<"button"> & { confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      {...props}
      disabled={disabled || pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
        else onClick?.(e);
      }}
      className={`disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}
