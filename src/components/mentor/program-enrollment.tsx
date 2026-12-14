"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { enrollMentorInProgramAction, requestMentorOrganisationChangeAction, saveMentorProgramOrganisationsAction } from "@/app/actions/mentor-programs";
import type { OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { MentorOrganisationFields } from "@/components/mentor/organisation-fields";
import { OrganisationChangeHistory } from "@/components/organisations/organisation-change-history";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { mentorEnrollmentGuidelines, type MentorProgramChoice, type MentorProgramOffer } from "@/lib/mentor/program-enrollment-shared";
import { movedOrganisationCount } from "@/lib/student/organisation-change";

function programAreas(programId: string) {
  return [
    { href: `/mentor/programs/${programId}/prep`, label: "Pre Month Prep" },
    { href: "/mentor/raised-prs", label: "My Raised PRs" },
    { href: `/mentor/programs/${programId}/pods`, label: "Assigned Pods" },
    { href: `/mentor/programs/${programId}/pull-requests`, label: "Assigned PRs" },
  ];
}

function MentorOrganisationChangeRequest({ programId, requested }: { programId: string; requested: boolean }) {
  const [state, action, pending] = useActionState(requestMentorOrganisationChangeAction, undefined as OrganisationFormState | undefined);
  if (requested || state?.saved) {
    return <p className="text-sm text-ink/70 dark:text-paper/70">Change requested. An administrator will update these after consulting you.</p>;
  }

  return (
    <form action={action}>
      <input type="hidden" name="programId" value={programId} />
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex h-10 items-center justify-center border border-ink/20 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/20 ${buttonCorners} ${focusRing}`}
      >
        {pending ? "Requesting…" : "Request Change"}
      </button>
      <FormError message={state?.formError} />
    </form>
  );
}

function FormError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="text-sm text-red-700 dark:text-red-400">
      {message}
    </p>
  );
}

export function MentorPrograms({ offers }: { offers: MentorProgramOffer[] }) {
  if (offers.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-medium">Programs open for you</h2>
      <ul className="flex flex-col gap-4">
        {offers.map((offer) => (
          <li key={offer.id}>
            <EnrollCard offer={offer} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function EnrollCard({ offer }: { offer: MentorProgramOffer }) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [state, action, pending] = useActionState(enrollMentorInProgramAction, undefined as OrganisationFormState | undefined);
  const needsOrganisations = offer.organisationCount > 0;
  const ready = !needsOrganisations || offer.options.length >= offer.organisationCount;

  return (
    <article className="border border-ink/20 p-4 sm:p-6 dark:border-paper/20">
      <h3 className="text-xl font-semibold">{offer.name}</h3>
      <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">{offer.spanLabel}</p>
      <p className="mt-4 text-sm font-medium">I want to enroll in this program</p>
      <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm text-ink/80 dark:text-paper/80">
        {mentorEnrollmentGuidelines.map((guideline) => (
          <li key={guideline}>{guideline}</li>
        ))}
      </ul>
      <form action={action} className="mt-5 flex flex-col items-start gap-4">
        <input type="hidden" name="programId" value={offer.id} />
        {needsOrganisations ? (
          ready ? (
            <MentorOrganisationFields options={offer.options} selectedIds={[]} count={offer.organisationCount} />
          ) : (
            <p className="text-sm text-ink/70 dark:text-paper/70">
              This program needs {offer.organisationCount} linked organisations before you can enroll.
            </p>
          )
        ) : null}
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
        <FormError message={state?.formError} />
        <SubmitButton pending={pending} disabled={!acknowledged || !ready} pendingLabel="Enrolling…">
          Enroll
        </SubmitButton>
      </form>
    </article>
  );
}

export function MyPrograms({ programs }: { programs: MentorProgramChoice[] }) {
  if (programs.length === 0) {
    return <p className="text-sm text-ink/70 dark:text-paper/70">You have not enrolled in a program.</p>;
  }

  return (
    <div className="grid gap-4">
      {programs.map((program) => (
        <ProgramCard key={program.id} program={program} />
      ))}
    </div>
  );
}

function ProgramCard({ program }: { program: MentorProgramChoice }) {
  const [state, action, pending] = useActionState(saveMentorProgramOrganisationsAction, undefined as OrganisationFormState | undefined);
  const ready = program.options.length >= program.organisationCount;

  return (
    <article className="border border-ink/20 p-4 dark:border-paper/20">
      <h2 className="text-lg font-medium">{program.name}</h2>
      <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">{program.spanLabel}</p>
      <p className="mt-3 text-sm">Enrolled</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {programAreas(program.id).map((area) => (
          <li key={area.href}>
            <Link
              href={area.href}
              className={`block border border-ink/20 px-4 py-3 text-sm font-medium dark:border-paper/20 ${focusRing}`}
            >
              {area.label}
            </Link>
          </li>
        ))}
      </ul>
      {program.choosesOrganisations ? (
        program.organisationsUnlocked ? (
          <form action={action} className="mt-4 flex flex-col gap-4">
            <input type="hidden" name="programId" value={program.id} />
            <h3 className="text-sm font-medium">Organisation management</h3>
            <p className="text-sm text-ink/70 dark:text-paper/70">
              Choose {program.organisationCount} different organisations linked to this program.
            </p>
            {ready ? (
              <MentorOrganisationFields
                key={program.selectedIds.join(",")}
                options={program.options}
                selectedIds={program.selectedIds}
                count={program.organisationCount}
              />
            ) : (
              <p className="text-sm text-ink/70 dark:text-paper/70">
                This program needs {program.organisationCount} linked organisations before you can choose.
              </p>
            )}
            {state?.saved ? <p className="text-sm text-ink/70 dark:text-paper/70">Saved.</p> : null}
            <FormError message={state?.formError} />
            <div>
              <SubmitButton pending={pending} pendingLabel="Saving…" disabled={!ready}>
                Save organisations
              </SubmitButton>
            </div>
          </form>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            <h3 className="text-sm font-medium">Organisation management</h3>
            <p className="text-sm font-medium">Organisation locked</p>
            {program.selectedIds.length === program.organisationCount ? (
              <MentorOrganisationChangeRequest programId={program.id} requested={program.organisationChangeRequested} />
            ) : null}
            {program.selectedIds.length === 0 ? (
              <p className="text-sm text-ink/70 dark:text-paper/70">No organisation chosen yet.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-3">
                {program.selectedIds.map((id, index) => (
                  <li key={`${id}-${index}`}>
                    <p className="text-sm text-ink/70 dark:text-paper/70">Organisation {index + 1}</p>
                    <p className="mt-1 text-sm">{program.options.find((option) => option.id === id)?.name ?? "Chosen organisation"}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      ) : null}
      {movedOrganisationCount(program.organisationChanges) > 0 ? (
        <div className="mt-4 border-2 border-ink p-4 dark:border-paper">
          <p className="text-sm font-medium">Other organisation</p>
          <div className="mt-3">
            <OrganisationChangeHistory
              changes={program.organisationChanges.filter((change) => change.pullRequests.length > 0)}
              labelId={`mentor-org-changes-${program.id}`}
              subject="mentor"
            />
          </div>
        </div>
      ) : null}
    </article>
  );
}
