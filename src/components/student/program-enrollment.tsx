"use client";

import { useActionState, useState } from "react";

import { enrollInProgramAction, type EnrollmentFormState } from "@/app/actions/program-enrollment";
import { SubmitButton } from "@/components/auth/submit-button";
import { focusRing } from "@/components/ui/styles";
import { enrollmentGuidelines, type ProgramOffer } from "@/lib/student/program-enrollment-shared";

export function ProgramEnrollment({ offers }: { offers: ProgramOffer[] }) {
  if (offers.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-medium">Programs open for you</h2>
      <ul className="flex flex-col gap-4">
        {offers.map((offer) => (
          <li key={offer.id}>
            <EnrollmentCard offer={offer} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function EnrollmentCard({ offer }: { offer: ProgramOffer }) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [state, action, pending] = useActionState(enrollInProgramAction, undefined as EnrollmentFormState | undefined);

  return (
    <article className="border border-ink/20 p-4 sm:p-6 dark:border-paper/20">
      <h3 className="text-xl font-semibold">{offer.name}</h3>
      <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">{offer.spanLabel}</p>
      {offer.active ? null : <p className="mt-3 text-sm font-medium">Inactive</p>}
      {offer.active ? <p className="mt-4 text-sm font-medium">I want to enroll in this program</p> : null}
      {offer.active ? (
        <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm text-ink/80 dark:text-paper/80">
          {enrollmentGuidelines.map((guideline) => (
            <li key={guideline}>{guideline}</li>
          ))}
        </ul>
      ) : null}
      {offer.active ? (
      <form action={action} className="mt-5 flex flex-col items-start gap-4">
        <input type="hidden" name="programId" value={offer.id} />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="acknowledged"
            value="yes"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
            className={`size-4 ${focusRing}`}
          />
          I acknowledge
        </label>
        {state?.formError ? (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {state.formError}
          </p>
        ) : null}
        <SubmitButton pending={pending} disabled={!acknowledged} pendingLabel="Enrolling…">
          Enroll
        </SubmitButton>
      </form>
      ) : null}
    </article>
  );
}
