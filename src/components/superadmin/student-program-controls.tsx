"use client";

import { useActionState } from "react";

import {
  grantSprintProgressAction,
  setReselectionOpenAction,
  setStudentOrganisationsAction,
  setStudentOrganisationsUnlockedAction,
  setSubmissionMergedAction,
} from "@/app/actions/student-programs";
import type { OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { OrganisationChangeHistory } from "@/components/organisations/organisation-change-history";
import { focusRing } from "@/components/ui/styles";
import type { StudentProgramControl } from "@/lib/superadmin/student-programs";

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

function SelectField({ name, label, defaultValue, options }: { name: string; label: string; defaultValue: string; options: { id: string; name: string }[] }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <select name={name} defaultValue={defaultValue} className={`h-11 border border-ink/20 bg-transparent px-3 dark:border-paper/25 ${focusRing}`}>
        <option value="">Choose</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function StudentProgramControls({ studentUserId, programs }: { studentUserId: string; programs: StudentProgramControl[] }) {
  if (programs.length === 0) {
    return <p className="text-sm text-ink/70 dark:text-paper/70">This student has not enrolled in a program.</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      {programs.map((program) => (
        <ProgramControls key={program.enrollmentId} studentUserId={studentUserId} program={program} />
      ))}
    </div>
  );
}

function ProgramControls({ studentUserId, program }: { studentUserId: string; program: StudentProgramControl }) {
  const [organisationState, organisationAction, organisationPending] = useActionState(setStudentOrganisationsAction, undefined as OrganisationFormState | undefined);
  const [lockState, lockAction, lockPending] = useActionState(setStudentOrganisationsUnlockedAction, undefined as OrganisationFormState | undefined);
  const [studentWindow, studentWindowAction, studentWindowPending] = useActionState(setReselectionOpenAction, undefined as OrganisationFormState | undefined);
  const [programWindow, programWindowAction, programWindowPending] = useActionState(setReselectionOpenAction, undefined as OrganisationFormState | undefined);
  const laterMonths = program.months.filter((month) => month.monthNumber > 1);

  return (
    <section className="flex flex-col gap-6 border border-ink/20 p-5 dark:border-paper/20">
      <h2 className="text-lg font-medium">{program.programName}</h2>
      <form action={lockAction} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="studentUserId" value={studentUserId} />
        <input type="hidden" name="programId" value={program.programId} />
        <input type="hidden" name="unlocked" value={program.organisationsUnlocked ? "false" : "true"} />
        <SubmitButton pending={lockPending} pendingLabel="Saving…">
          {program.organisationsUnlocked ? "Lock" : "Unlock"}
        </SubmitButton>
        <p className="text-sm text-ink/70 dark:text-paper/70">
          {program.organisationChangeRequested
            ? "Change requested. Update the primary and secondary organisations from the approved list."
            : program.organisationsUnlocked
              ? "Unlocked. Only an administrator can change these from the approved organisations."
              : "Locked. The student cannot change these."}
        </p>
        <FormError message={lockState?.formError} />
      </form>
      {program.organisationsUnlocked || program.organisationChangeRequested ? (
        <form action={organisationAction} className="flex flex-col gap-3">
          <input type="hidden" name="studentUserId" value={studentUserId} />
          <input type="hidden" name="programId" value={program.programId} />
          <SelectField name="primaryOrganisationId" label="Primary organisation" defaultValue={program.primaryId ?? ""} options={program.organisations} />
          <SelectField name="secondaryOrganisationId" label="Secondary organisation" defaultValue={program.secondaryId ?? ""} options={program.organisations} />
          <FormError message={organisationState?.formError} />
          <p className="text-sm text-ink/70 dark:text-paper/70">
            Pull requests from an organisation you replace stay under Other organisation.
          </p>
          <div>
            <SubmitButton pending={organisationPending} pendingLabel="Saving…">
              Save organisations
            </SubmitButton>
          </div>
        </form>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <p className="text-sm">
            <span className="font-medium">Primary organisation</span>
            <span className="mt-1 block">{program.organisations.find((organisation) => organisation.id === program.primaryId)?.name ?? "Not chosen"}</span>
          </p>
          <p className="text-sm">
            <span className="font-medium">Secondary organisation</span>
            <span className="mt-1 block">{program.organisations.find((organisation) => organisation.id === program.secondaryId)?.name ?? "Not chosen"}</span>
          </p>
        </div>
      )}
      <OrganisationChangeHistory changes={program.organisationChanges} labelId={`control-org-changes-${program.enrollmentId}`} />
      <div className="flex flex-wrap gap-6">
        <form action={studentWindowAction}>
          <input type="hidden" name="studentUserId" value={studentUserId} />
          <input type="hidden" name="programId" value={program.programId} />
          <input type="hidden" name="scope" value="student" />
          <input type="hidden" name="open" value={program.enrollmentReselectionOpen ? "false" : "true"} />
          <SubmitButton pending={studentWindowPending} pendingLabel="Saving…">
            {program.enrollmentReselectionOpen ? "Close reselection for this student" : "Open reselection for this student"}
          </SubmitButton>
          <FormError message={studentWindow?.formError} />
        </form>
        <form action={programWindowAction}>
          <input type="hidden" name="studentUserId" value={studentUserId} />
          <input type="hidden" name="programId" value={program.programId} />
          <input type="hidden" name="scope" value="program" />
          <input type="hidden" name="open" value={program.programReselectionOpen ? "false" : "true"} />
          <SubmitButton pending={programWindowPending} pendingLabel="Saving…">
            {program.programReselectionOpen ? "Close reselection for the program" : "Open reselection for the program"}
          </SubmitButton>
          <FormError message={programWindow?.formError} />
        </form>
      </div>
      {laterMonths.length > 0 ? <SprintGrants studentUserId={studentUserId} programId={program.programId} months={laterMonths} /> : null}
      <SubmissionMarks studentUserId={studentUserId} programId={program.programId} submissions={program.submissions} />
    </section>
  );
}

function SprintGrants({ studentUserId, programId, months }: { studentUserId: string; programId: string; months: { id: string; sprintName: string }[] }) {
  const [state, action, pending] = useActionState(grantSprintProgressAction, undefined as OrganisationFormState | undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="studentUserId" value={studentUserId} />
      <input type="hidden" name="programId" value={programId} />
      <SelectField name="monthId" label="Approve the next sprint" defaultValue="" options={months.map((month) => ({ id: month.id, name: month.sprintName }))} />
      <FormError message={state?.formError} />
      <div>
        <SubmitButton pending={pending} pendingLabel="Saving…">
          Approve sprint
        </SubmitButton>
      </div>
    </form>
  );
}

function SubmissionMarks({
  studentUserId,
  programId,
  submissions,
}: {
  studentUserId: string;
  programId: string;
  submissions: StudentProgramControl["submissions"];
}) {
  if (submissions.length === 0) {
    return <p className="text-sm text-ink/70 dark:text-paper/70">No pull requests yet.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {submissions.map((submission) => (
        <li key={submission.id}>
          <MarkForm studentUserId={studentUserId} programId={programId} submission={submission} />
        </li>
      ))}
    </ul>
  );
}

function MarkForm({
  studentUserId,
  programId,
  submission,
}: {
  studentUserId: string;
  programId: string;
  submission: StudentProgramControl["submissions"][number];
}) {
  const [state, action, pending] = useActionState(setSubmissionMergedAction, undefined as OrganisationFormState | undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3 text-sm">
      <input type="hidden" name="studentUserId" value={studentUserId} />
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="submissionId" value={submission.id} />
      <input type="hidden" name="merged" value={submission.merged ? "false" : "true"} />
      <span>
        {submission.repository}
        <span className="text-ink/70 dark:text-paper/70"> · {submission.merged ? "Merged" : "Raised"}</span>
      </span>
      <SubmitButton pending={pending} pendingLabel="Saving…">
        {submission.merged ? "Clear merged" : "Mark merged"}
      </SubmitButton>
      <FormError message={state?.formError} />
    </form>
  );
}
