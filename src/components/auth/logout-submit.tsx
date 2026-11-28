"use client";

import { useFormStatus } from "react-dom";

export function LogoutSubmit({ className }: { className: string }) {
  const { pending } = useFormStatus();

  return (
    <button type="submit" className={`${className} disabled:opacity-60`} disabled={pending} aria-busy={pending}>
      {pending ? "Signing out…" : "Log out"}
    </button>
  );
}
