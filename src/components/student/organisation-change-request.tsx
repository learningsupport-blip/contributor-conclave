"use client";

import { useActionState } from "react";

import { requestOrganisationChangeAction, type EnrollmentFormState } from "@/app/actions/program-enrollment";
import { buttonCorners, focusRing } from "@/components/ui/styles";

export function OrganisationChangeRequest({ programId, requested }: { programId: string; requested: boolean }) {
  const [state, action, pending] = useActionState(requestOrganisationChangeAction, undefined as EnrollmentFormState | undefined);
  if (requested || state?.requested) {
    return (
      <p className="text-sm text-ink/70 sm:col-span-2 dark:text-paper/70">
        Change requested. An administrator will update these after consulting you.
      </p>
    );
  }

  return (
    <form action={action} className="sm:col-span-2">
      <input type="hidden" name="programId" value={programId} />
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex h-10 items-center justify-center border border-ink/20 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/20 ${buttonCorners} ${focusRing}`}
      >
        {pending ? "Requesting…" : "Request Change"}
      </button>
      {state?.formError ? (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
    </form>
  );
}
