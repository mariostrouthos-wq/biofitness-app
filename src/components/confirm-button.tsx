"use client";

import type { ComponentProps } from "react";

/** A submit button that asks the browser to confirm first; the form is sent only if the user agrees. */
export function ConfirmButton({ message, onClick, ...props }: ComponentProps<"button"> & { message: string }) {
  return (
    <button
      type="submit"
      {...props}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
        else onClick?.(e);
      }}
    />
  );
}
