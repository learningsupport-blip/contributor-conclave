"use client";

import { useActionState } from "react";

import { setMentorOrganisationsUnlockedAction, setMentorProgramOrganisationsAction } from "@/app/actions/mentor-programs";
import type { OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { MentorOrganisationFields } from "@/components/mentor/organisation-fields";
import { OrganisationChangeHistory } from "@/components/organisations/organisation-change-history";
import type { ManagedMentor } from "@/lib/superadmin/mentor-model";

export function MentorProgramControls({
  mentorUserId,
  programs,
}: {
  mentorUserId: string;
  programs: ManagedMentor["programs"];
}) {
  if (programs.length === 0) {
    return <p className="text-sm text-ink/70 dark:text-paper/70">This mentor has not enrolled in a program.</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      {programs.map((program) => (
        <ProgramChoices key={program.programId} mentorUserId={mentorUserId} program={program} />
      ))}
    </div>
  );
}

function ProgramChoices({
  mentorUserId,
  program,
}: {
  mentorUserId: string;
  program: ManagedMentor["programs"][number];
}) {
  const [state, action, pending] = useActionState(setMentorProgramOrganisationsAction, undefined as OrganisationFormState | undefined);
  const [lockState, lockAction, lockPending] = useActionState(setMentorOrganisationsUnlockedAction, undefined as OrganisationFormState | undefined);

  return (
    <section id={program.programId} className="flex flex-col gap-4 border border-ink/20 p-5 dark:border-paper/20">
      <h2 className="text-lg font-medium">{program.programName}</h2>
      {program.choosesOrganisations ? (
        <form action={lockAction} className="flex flex-col items-start gap-2">
          <input type="hidden" name="mentorUserId" value={mentorUserId} />
          <input type="hidden" name="programId" value={program.programId} />
          <input type="hidden" name="unlocked" value={program.organisationsUnlocked ? "false" : "true"} />
          <SubmitButton pending={lockPending} pendingLabel="Saving…">
            {program.organisationsUnlocked ? "Lock organisations" : "Unlock organisations"}
          </SubmitButton>
          <p className="text-sm text-ink/70 dark:text-paper/70">
            {program.organisationChangeRequested
              ? "Change requested. Update the organisations from the approved list."
              : program.organisationsUnlocked
                ? "This mentor can change organisations."
                : "Organisation locked."}
          </p>
          {lockState?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {lockState.formError}
            </p>
          ) : null}
        </form>
      ) : null}
      <div>
        <h3 className="text-sm font-medium">Organisations chosen</h3>
        {program.organisations.length === 0 ? (
          <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">No organisation chosen yet.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {program.organisations.map((organisation) => (
              <li key={organisation.id}>{organisation.name}</li>
            ))}
          </ul>
        )}
      </div>
      {program.choosesOrganisations && (program.organisationsUnlocked || program.organisationChangeRequested) ? (
        <form action={action} className="flex flex-col gap-3">
          <input type="hidden" name="mentorUserId" value={mentorUserId} />
          <input type="hidden" name="programId" value={program.programId} />
          <p className="text-sm text-ink/70 dark:text-paper/70">
            Override the {program.organisationCount} organisations this mentor chose for the program.
          </p>
          <MentorOrganisationFields
            key={program.selectedIds.join(",")}
            options={program.options}
            selectedIds={program.selectedIds}
            count={program.organisationCount}
          />
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          <p className="text-sm text-ink/70 dark:text-paper/70">
            Pull requests from an organisation you replace stay under Other organisation.
          </p>
          <div>
            <SubmitButton pending={pending} pendingLabel="Saving…">
              Save organisations
            </SubmitButton>
          </div>
        </form>
      ) : null}
      {program.choosesOrganisations ? (
        <OrganisationChangeHistory
          changes={program.organisationChanges}
          labelId={`mentor-program-org-changes-${program.programId}`}
          subject="mentor"
        />
      ) : null}
    </section>
  );
}
