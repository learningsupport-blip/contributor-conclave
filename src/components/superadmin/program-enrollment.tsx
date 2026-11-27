"use client";

import { useActionState, useState } from "react";

import { setMentorOrganisationCountAction, setStudentOrganisationCountAction } from "@/app/actions/programs";
import {
  enrollMentorOnProgramAction,
  enrollStudentOnProgramAction,
  removeMentorFromProgramAction,
  removeStudentFromProgramAction,
  setEnrolledStudentOrganisationsAction,
  setStudentOrganisationsUnlockedAction,
} from "@/app/actions/program-membership";
import type { OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { buttonCorners, focusRing } from "@/components/ui/styles";

type EnrollmentPerson = {
  userId: string;
  name: string;
  email: string;
};

type EnrolledStudent = EnrollmentPerson & {
  organisationsUnlocked: boolean;
  organisationChangeRequested: boolean;
  primaryId: string | null;
  primaryName: string | null;
  secondaryId: string | null;
  secondaryName: string | null;
};

const quietButton = `inline-flex h-10 items-center justify-center border border-ink/20 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/20 ${buttonCorners} ${focusRing}`;
const solidButton = `inline-flex h-10 items-center justify-center bg-zinc-950 px-4 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 ${buttonCorners} ${focusRing}`;

function MembershipButton({
  action,
  programId,
  userId,
  label,
  quiet = false,
}: {
  action: (state: OrganisationFormState | undefined, formData: FormData) => Promise<OrganisationFormState>;
  programId: string;
  userId: string;
  label: string;
  quiet?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction}>
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="userId" value={userId} />
      <button type="submit" disabled={pending} className={quiet ? quietButton : solidButton}>
        {pending ? "Please wait…" : label}
      </button>
      {state?.formError ? (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
    </form>
  );
}

function PeopleList({
  programId,
  people,
  empty,
  action,
  label,
  quiet = false,
}: {
  programId: string;
  people: EnrollmentPerson[];
  empty: string;
  action: (state: OrganisationFormState | undefined, formData: FormData) => Promise<OrganisationFormState>;
  label: string;
  quiet?: boolean;
}) {
  if (people.length === 0) {
    return <p className="text-sm text-ink/70 dark:text-paper/70">{empty}</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {people.map((person) => (
        <li key={person.userId} className="flex flex-wrap items-center justify-between gap-3 border border-ink/10 px-3 py-3 dark:border-paper/10">
          <div>
            <p className="font-medium">{person.name}</p>
            <p className="text-sm text-ink/70 dark:text-paper/70">{person.email}</p>
          </div>
          <MembershipButton action={action} programId={programId} userId={person.userId} label={label} quiet={quiet} />
        </li>
      ))}
    </ul>
  );
}

function StudentRequirement({ programId, count }: { programId: string; count: number }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(async (previous: OrganisationFormState | undefined, formData: FormData) => {
    const result = await setStudentOrganisationCountAction(previous, formData);
    if (result.saved) {
      setOpen(false);
    }
    return result;
  }, undefined);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink/70 dark:text-paper/70">
          {count === 2
            ? "Each student chooses a Primary organisation and a Secondary organisation."
            : "Students are not asked to choose organisations yet."}
        </p>
        <button type="button" className={quietButton} onClick={() => setOpen((current) => !current)}>
          Program Requirement
        </button>
      </div>
      {open ? (
        <form action={action} className="flex flex-col items-start gap-3 border border-ink/15 p-3 dark:border-paper/15">
          <input type="hidden" name="programId" value={programId} />
          <label className="flex flex-col gap-1 text-sm">
            Total no of organisations
            <select name="count" defaultValue="2" className={`h-11 border border-ink/20 bg-transparent px-3 dark:border-paper/25 ${focusRing}`}>
              <option value="2">2</option>
            </select>
          </label>
          <p className="text-sm text-ink/70 dark:text-paper/70">
            These are shown as Primary organisation and Secondary organisation. Students choose them from the approved organisations linked to this program.
          </p>
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          <SubmitButton pending={pending} pendingLabel="Saving…">
            Save
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}

function OrganisationSelect({
  name,
  label,
  defaultValue,
  organisations,
}: {
  name: string;
  label: string;
  defaultValue: string;
  organisations: { id: string; name: string }[];
}) {
  return (
    <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
      {label}
      <select name={name} defaultValue={defaultValue} className={`h-11 border border-ink/20 bg-transparent px-3 dark:border-paper/25 ${focusRing}`}>
        <option value="">Choose</option>
        {organisations.map((organisation) => (
          <option key={organisation.id} value={organisation.id}>
            {organisation.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function EnrolledStudentRow({
  programId,
  student,
  organisations,
}: {
  programId: string;
  student: EnrolledStudent;
  organisations: { id: string; name: string }[];
}) {
  const [lockState, lockAction, lockPending] = useActionState(setStudentOrganisationsUnlockedAction, undefined);
  const [organisationState, organisationAction, organisationPending] = useActionState(setEnrolledStudentOrganisationsAction, undefined);
  const canChange = student.organisationsUnlocked || student.organisationChangeRequested;

  return (
    <li className="flex flex-col gap-3 border border-ink/10 px-3 py-3 dark:border-paper/10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">{student.name}</p>
          <p className="text-sm text-ink/70 dark:text-paper/70">{student.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form action={lockAction}>
            <input type="hidden" name="programId" value={programId} />
            <input type="hidden" name="userId" value={student.userId} />
            <input type="hidden" name="unlocked" value={student.organisationsUnlocked ? "false" : "true"} />
            <button type="submit" disabled={lockPending} className={quietButton}>
              {lockPending ? "Please wait…" : student.organisationsUnlocked ? "Lock" : "Unlock"}
            </button>
          </form>
          <MembershipButton action={removeStudentFromProgramAction} programId={programId} userId={student.userId} label="Remove from program" quiet />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <p className="text-sm">
          <span className="font-medium">Primary organisation</span>
          <span className="mt-1 block">{student.primaryName ?? "Not chosen"}</span>
        </p>
        <p className="text-sm">
          <span className="font-medium">Secondary organisation</span>
          <span className="mt-1 block">{student.secondaryName ?? "Not chosen"}</span>
        </p>
      </div>
      <p className="text-sm text-ink/70 dark:text-paper/70">
        {student.organisationChangeRequested
          ? "Change requested. Update the primary and secondary organisations from the approved list."
          : student.organisationsUnlocked
            ? "Unlocked. Only an administrator can change these from the approved organisations."
            : "Locked. The student cannot change these."}
      </p>
      {lockState?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {lockState.formError}
        </p>
      ) : null}
      {canChange ? (
        organisations.length < 2 ? (
          <p className="text-sm text-ink/70 dark:text-paper/70">Link at least two approved organisations before assigning them.</p>
        ) : (
          <form action={organisationAction} className="flex flex-col items-start gap-3">
            <input type="hidden" name="programId" value={programId} />
            <input type="hidden" name="userId" value={student.userId} />
            <div className="flex w-full flex-col gap-3 sm:flex-row">
              <OrganisationSelect name="primaryOrganisationId" label="Primary organisation" defaultValue={student.primaryId ?? ""} organisations={organisations} />
              <OrganisationSelect name="secondaryOrganisationId" label="Secondary organisation" defaultValue={student.secondaryId ?? ""} organisations={organisations} />
            </div>
            {organisationState?.formError ? (
              <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                {organisationState.formError}
              </p>
            ) : null}
            <SubmitButton pending={organisationPending} pendingLabel="Saving…">
              Save
            </SubmitButton>
          </form>
        )
      ) : null}
    </li>
  );
}

function MentorConfig({ programId, count }: { programId: string; count: number }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(async (previous: OrganisationFormState | undefined, formData: FormData) => {
    const result = await setMentorOrganisationCountAction(previous, formData);
    if (result.saved) {
      setOpen(false);
    }
    return result;
  }, undefined);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink/70 dark:text-paper/70">
          {count > 0
            ? `Each mentor chooses ${count} organisations from the ones linked to this program.`
            : "Mentors are not asked to choose organisations yet."}
        </p>
        <button type="button" className={quietButton} onClick={() => setOpen((current) => !current)}>
          Config
        </button>
      </div>
      {open ? (
        <form action={action} className="flex flex-col items-start gap-3 border border-ink/15 p-3 dark:border-paper/15">
          <input type="hidden" name="programId" value={programId} />
          <label className="flex flex-col gap-1 text-sm">
            Organisations a mentor chooses
            <select
              name="count"
              defaultValue={count > 0 ? String(count) : "3"}
              className={`h-11 border border-ink/20 bg-transparent px-3 dark:border-paper/25 ${focusRing}`}
            >
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
            </select>
          </label>
          <p className="text-sm text-ink/70 dark:text-paper/70">Mentors choose from the organisations linked to this program.</p>
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          <SubmitButton pending={pending} pendingLabel="Saving…">
            Save
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}

export function ProgramEnrollmentBoard({
  programId,
  studentCount,
  mentorCount,
  mentorOrganisationCount,
  studentOrganisationCount,
  organisations,
  enrollmentClosed,
  students,
  mentors,
}: {
  programId: string;
  studentCount: number;
  mentorCount: number;
  mentorOrganisationCount: number;
  studentOrganisationCount: number;
  organisations: { id: string; name: string }[];
  enrollmentClosed: string | null;
  students: { enrolled: EnrolledStudent[]; available: EnrollmentPerson[] };
  mentors: { enrolled: EnrollmentPerson[]; available: EnrollmentPerson[] };
}) {
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 border border-ink/20 p-4 dark:border-paper/20">
        <h2 className="text-lg font-medium">
          Students <span className="text-sm font-normal text-ink/70 dark:text-paper/70">{studentCount} enrolled</span>
        </h2>
        <StudentRequirement programId={programId} count={studentOrganisationCount} />
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Enrolled</h3>
          {students.enrolled.length === 0 ? (
            <p className="text-sm text-ink/70 dark:text-paper/70">No students are enrolled.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {students.enrolled.map((student) => (
                <EnrolledStudentRow key={student.userId} programId={programId} student={student} organisations={organisations} />
              ))}
            </ul>
          )}
        </div>
        {enrollmentClosed ? (
          <p className="text-sm text-ink/70 dark:text-paper/70">{enrollmentClosed}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">Not enrolled</h3>
            <PeopleList
              programId={programId}
              people={students.available}
              empty="No other students can be enrolled."
              action={enrollStudentOnProgramAction}
              label="Enroll"
            />
          </div>
        )}
      </section>
      <section className="flex flex-col gap-4 border border-ink/20 p-4 dark:border-paper/20">
        <h2 className="text-lg font-medium">
          Mentors <span className="text-sm font-normal text-ink/70 dark:text-paper/70">{mentorCount} enrolled</span>
        </h2>
        <MentorConfig programId={programId} count={mentorOrganisationCount} />
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Enrolled</h3>
          <PeopleList
            programId={programId}
            people={mentors.enrolled}
            empty="No mentors are enrolled."
            action={removeMentorFromProgramAction}
            label="Remove from program"
            quiet
          />
        </div>
        {enrollmentClosed ? (
          <p className="text-sm text-ink/70 dark:text-paper/70">{enrollmentClosed}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">Not enrolled</h3>
            <PeopleList
              programId={programId}
              people={mentors.available}
              empty="No other mentors can be enrolled."
              action={enrollMentorOnProgramAction}
              label="Enroll"
            />
          </div>
        )}
      </section>
    </div>
  );
}
