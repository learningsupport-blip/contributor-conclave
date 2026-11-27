"use client";

import { useActionState, useState } from "react";

import { saveOrganisationReselectionAction, type EnrollmentFormState } from "@/app/actions/program-enrollment";
import { SubmitButton } from "@/components/auth/submit-button";
import { focusRing } from "@/components/ui/styles";
import type { OrganisationStanding } from "@/lib/student/programs";

export function OrganisationReselection({ programId, organisations }: { programId: string; organisations: OrganisationStanding[] }) {
  const current = organisations.find((organisation) => organisation.role === "PRIMARY")?.id ?? "";
  const [primary, setPrimary] = useState(current);
  const [state, action, pending] = useActionState(saveOrganisationReselectionAction, undefined as EnrollmentFormState | undefined);

  if (organisations.length !== 2) {
    return null;
  }

  return (
    <section className="border border-ink/20 p-5 dark:border-paper/20">
      <h2 className="text-lg font-medium">Choose your primary organisation again</h2>
      <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">
        You can keep the same two organisations and decide which one is primary. The merge rate is merged pull requests divided by raised pull requests.
      </p>
      <form action={action} className="mt-4 flex flex-col items-start gap-4">
        <input type="hidden" name="programId" value={programId} />
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">Primary organisation</legend>
          {organisations.map((organisation) => (
            <label key={organisation.id} className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name="primaryOrganisationId"
                value={organisation.id}
                checked={primary === organisation.id}
                onChange={() => setPrimary(organisation.id)}
                className={`mt-0.5 size-4 ${focusRing}`}
              />
              <span>
                {organisation.name}
                <span className="block text-ink/70 dark:text-paper/70">
                  {organisation.raised} raised · {organisation.merged} merged · {organisation.mergeRate}%
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        {state?.formError ? (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {state.formError}
          </p>
        ) : null}
        <SubmitButton pending={pending} disabled={primary === ""} pendingLabel="Saving…">
          Save primary organisation
        </SubmitButton>
      </form>
    </section>
  );
}
