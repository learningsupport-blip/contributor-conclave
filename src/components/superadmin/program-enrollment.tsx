"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState, type ReactNode } from "react";

import { setMentorOrganisationCountAction, setStudentOrganisationCountAction } from "@/app/actions/programs";
import {
  enrollMentorOnProgramAction,
  enrollStudentOnProgramAction,
  removeMentorFromProgramAction,
  removeStudentFromProgramAction,
  setEnrolledMentorOrganisationsAction,
  setEnrolledMentorOrganisationsUnlockedAction,
  setEnrolledStudentOrganisationsAction,
  setStudentOrganisationsUnlockedAction,
} from "@/app/actions/program-membership";
import type { OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { OrganisationChangeHistory } from "@/components/organisations/organisation-change-history";
import { MentorOrganisationFields } from "@/components/mentor/organisation-fields";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
import { enrollmentListScrolls, matchingRoster } from "@/lib/superadmin/enrollment-roster";
import type { OrganisationChangeView } from "@/lib/student/organisation-change";

type EnrollmentPerson = {
  userId: string;
  name: string;
  email: string;
};

type EnrolledMentor = EnrollmentPerson & {
  organisationsUnlocked: boolean;
  organisationChangeRequested: boolean;
  selectedIds: string[];
  organisationNames: string[];
  organisationChanges: OrganisationChangeView[];
  pods: { name: string; sprintName: string; weekNumber: number }[];
};

type EnrolledStudent = EnrollmentPerson & {
  organisationsUnlocked: boolean;
  organisationChangeRequested: boolean;
  primaryId: string | null;
  primaryName: string | null;
  secondaryId: string | null;
  secondaryName: string | null;
  organisationChanges: OrganisationChangeView[];
};

const quietButton = `inline-flex h-10 items-center justify-center border border-ink/20 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/20 ${buttonCorners} ${focusRing}`;
const solidButton = `inline-flex h-10 items-center justify-center bg-zinc-950 px-4 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 ${buttonCorners} ${focusRing}`;
const dialogClass =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 sm:p-8 dark:border-paper/15 dark:bg-ink dark:text-paper";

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

function PersonColumn<T extends EnrollmentPerson & { primaryName?: string | null; secondaryName?: string | null }>({
  title,
  people,
  empty,
  renderPerson,
  exportHref,
}: {
  title: string;
  people: T[];
  empty: string;
  renderPerson: (person: T) => ReactNode;
  exportHref?: string;
}) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const shown = matchingRoster(people, query);
  const scrolls = enrollmentListScrolls(people.length);

  return (
    <section className="flex min-h-72 min-w-0 flex-col gap-3 border border-ink/15 p-4 dark:border-paper/15">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-medium">{title}</h3>
        <div className="flex items-center gap-3">
          {exportHref ? (
            <a href={exportHref} className={quietButton}>
              Export Data
            </a>
          ) : null}
          <p className="text-sm text-ink/70 dark:text-paper/70">{people.length}</p>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={searchId} className="text-sm font-medium">
          Search
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name or email"
          autoComplete="off"
          className={controlClass}
        />
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-ink/70 dark:text-paper/70">{people.length === 0 ? empty : "No matches."}</p>
      ) : (
        <ul className={`flex flex-col gap-3 ${scrolls ? "max-h-[32rem] overflow-y-auto pr-1" : ""}`}>{shown.map((person) => renderPerson(person))}</ul>
      )}
    </section>
  );
}

function ClosedColumn({ title, message }: { title: string; message: string }) {
  return (
    <section className="flex min-h-72 flex-col gap-3 border border-ink/15 p-4 dark:border-paper/15">
      <h3 className="text-base font-medium">{title}</h3>
      <p className="text-sm text-ink/70 dark:text-paper/70">{message}</p>
    </section>
  );
}

function EnrolledMentorRow({
  person,
  programId,
  organisationCount,
  organisations,
}: {
  person: EnrolledMentor;
  programId: string;
  organisationCount: number;
  organisations: { id: string; name: string }[];
}) {
  const [lockState, lockAction, lockPending] = useActionState(setEnrolledMentorOrganisationsUnlockedAction, undefined);
  const [organisationState, organisationAction, organisationPending] = useActionState(setEnrolledMentorOrganisationsAction, undefined);
  const chooses = organisationCount > 0;
  const canChange = chooses && (person.organisationsUnlocked || person.organisationChangeRequested);
  const ready = organisations.length >= organisationCount;

  return (
    <li className="flex flex-col gap-3 border border-ink/10 px-3 py-3 dark:border-paper/10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">{person.name}</p>
          <p className="text-sm text-ink/70 dark:text-paper/70">{person.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {chooses ? (
            <form action={lockAction}>
              <input type="hidden" name="programId" value={programId} />
              <input type="hidden" name="userId" value={person.userId} />
              <input type="hidden" name="unlocked" value={person.organisationsUnlocked ? "false" : "true"} />
              <button type="submit" disabled={lockPending} className={quietButton}>
                {lockPending ? "Please wait…" : person.organisationsUnlocked ? "Lock" : "Unlock"}
              </button>
            </form>
          ) : null}
          <RemoveMentorButton person={person} programId={programId} />
        </div>
      </div>
      {chooses ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {Array.from({ length: organisationCount }, (_, index) => (
              <p key={index} className="text-sm">
                <span className="font-medium">Organisation {index + 1}</span>
                <span className="mt-1 block">{person.organisationNames[index] ?? "Not chosen"}</span>
              </p>
            ))}
          </div>
          <p className="text-sm text-ink/70 dark:text-paper/70">
            {person.organisationChangeRequested
              ? "Change requested. Update the organisations from the approved list."
              : person.organisationsUnlocked
                ? "Unlocked. This mentor can change these organisations."
                : "Locked. The mentor cannot change these."}
          </p>
          {canChange ? (
            ready ? (
              <form action={organisationAction} className="flex flex-col items-start gap-3">
                <input type="hidden" name="programId" value={programId} />
                <input type="hidden" name="userId" value={person.userId} />
                <MentorOrganisationFields
                  key={person.selectedIds.join(",")}
                  options={organisations}
                  selectedIds={person.selectedIds}
                  count={organisationCount}
                />
                {organisationState?.formError ? (
                  <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                    {organisationState.formError}
                  </p>
                ) : null}
                <p className="text-sm text-ink/70 dark:text-paper/70">
                  Pull requests from an organisation you replace stay under Other organisation.
                </p>
                <SubmitButton pending={organisationPending} pendingLabel="Saving…">
                  Save
                </SubmitButton>
              </form>
            ) : (
              <p className="text-sm text-ink/70 dark:text-paper/70">
                Link at least {organisationCount} approved organisations before assigning them.
              </p>
            )
          ) : null}
          <OrganisationChangeHistory
            changes={person.organisationChanges}
            labelId={`mentor-enrollment-org-changes-${person.userId}`}
            subject="mentor"
          />
        </>
      ) : null}
      {lockState?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {lockState.formError}
        </p>
      ) : null}
    </li>
  );
}

function RemoveMentorButton({ person, programId }: { person: EnrolledMentor; programId: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [state, formAction, pending] = useActionState(removeMentorFromProgramAction, undefined);

  return (
    <>
      <button type="button" className={quietButton} onClick={() => dialogRef.current?.showModal()}>
        Remove from program
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId} className={dialogClass}>
        <h2 id={titleId} className="text-xl font-semibold">
          Remove mentor
        </h2>
        {person.pods.length > 0 ? (
          <div className="mt-4 flex flex-col gap-3 text-sm">
            <p>{person.name} is linked to these pods. Confirming removes them from the program and from each pod.</p>
            <ul className="flex flex-col gap-2">
              {person.pods.map((pod) => (
                <li key={`${pod.sprintName}-${pod.weekNumber}-${pod.name}`} className="border border-ink/15 px-3 py-2 dark:border-paper/20">
                  {pod.name} · {pod.sprintName} · Week {pod.weekNumber}
                </li>
              ))}
            </ul>
            <p className="text-ink/70 dark:text-paper/70">Students in those pods keep this mentor as the previous pod mentor.</p>
          </div>
        ) : (
          <p className="mt-4 text-sm">{person.name} is not linked to a pod. Confirming removes them from this program.</p>
        )}
        <form action={formAction} className="mt-6 flex flex-wrap gap-3">
          <input type="hidden" name="programId" value={programId} />
          <input type="hidden" name="userId" value={person.userId} />
          <SubmitButton pending={pending} pendingLabel="Removing…">
            Confirm remove
          </SubmitButton>
          <button type="button" className={quietButton} onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
        </form>
        {state?.formError ? (
          <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">
            {state.formError}
          </p>
        ) : null}
      </dialog>
    </>
  );
}

function MembershipRow({
  person,
  action,
  programId,
  label,
  quiet = false,
}: {
  person: EnrollmentPerson;
  action: (state: OrganisationFormState | undefined, formData: FormData) => Promise<OrganisationFormState>;
  programId: string;
  label: string;
  quiet?: boolean;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border border-ink/10 px-3 py-3 dark:border-paper/10">
      <div>
        <p className="font-medium">{person.name}</p>
        <p className="text-sm text-ink/70 dark:text-paper/70">{person.email}</p>
      </div>
      <MembershipButton action={action} programId={programId} userId={person.userId} label={label} quiet={quiet} />
    </li>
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
            <p className="text-sm text-ink/70 dark:text-paper/70">
              Pull requests from an organisation you replace stay under Other organisation.
            </p>
            <SubmitButton pending={organisationPending} pendingLabel="Saving…">
              Save
            </SubmitButton>
          </form>
        )
      ) : null}
      <OrganisationChangeHistory changes={student.organisationChanges} labelId={`enrollment-org-changes-${student.userId}`} />
    </li>
  );
}

function MentorRequirement({ programId, count }: { programId: string; count: number }) {
  const serverCount = count === 1 || count === 2 || count === 3 ? count : 0;
  const [confirmed, setConfirmed] = useState<number | null>(null);
  if (confirmed !== null && serverCount === confirmed) {
    setConfirmed(null);
  }
  const spoken = confirmed ?? serverCount;
  const saved = confirmed ?? (serverCount > 0 ? serverCount : 3);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(saved));
  const [state, action, pending] = useActionState(async (previous: OrganisationFormState | undefined, formData: FormData) => {
    const result = await setMentorOrganisationCountAction(previous, formData);
    if (result.saved) {
      const next = Number(formData.get("count"));
      if (next === 1 || next === 2 || next === 3) {
        setConfirmed(next);
        setDraft(String(next));
      }
      setEditing(false);
    }
    return result;
  }, undefined);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink/70 dark:text-paper/70">
          {spoken > 0
            ? `Each mentor chooses ${spoken} organisations from the ones linked to this program.`
            : "Mentors are not asked to choose organisations yet."}
        </p>
        <button
          type="button"
          className={quietButton}
          onClick={() => {
            setEditing(false);
            setDraft(String(saved));
            setOpen((current) => !current);
          }}
        >
          Program Requirement
        </button>
      </div>
      {open ? (
        <form action={action} className="flex flex-col items-start gap-3 border border-ink/15 p-3 dark:border-paper/15">
          <input type="hidden" name="programId" value={programId} />
          <label className="flex flex-col gap-1 text-sm">
            Organisations a mentor chooses
            <select
              name="count"
              value={editing ? draft : String(saved)}
              disabled={!editing || pending}
              onChange={(event) => setDraft(event.target.value)}
              className={`h-11 border border-ink/20 bg-transparent px-3 disabled:opacity-70 dark:border-paper/25 ${focusRing}`}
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
          {editing ? (
            <SubmitButton pending={pending} pendingLabel="Saving…">
              Save
            </SubmitButton>
          ) : (
            <button
              type="button"
              className={quietButton}
              onClick={() => {
                setDraft(String(saved));
                setEditing(true);
              }}
            >
              Edit
            </button>
          )}
        </form>
      ) : null}
    </div>
  );
}

export function ProgramEnrollmentBoard({
  programId,
  group,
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
  group: "students" | "mentors" | null;
  studentCount: number;
  mentorCount: number;
  mentorOrganisationCount: number;
  studentOrganisationCount: number;
  organisations: { id: string; name: string }[];
  enrollmentClosed: string | null;
  students: { enrolled: EnrolledStudent[]; available: EnrollmentPerson[] };
  mentors: { enrolled: EnrolledMentor[]; available: EnrollmentPerson[] };
}) {
  const studentsSection = (
      <section className="flex flex-col gap-4 border border-ink/20 p-4 dark:border-paper/20">
        <h2 className="text-lg font-medium">
          Students <span className="text-sm font-normal text-ink/70 dark:text-paper/70">{studentCount} enrolled</span>
        </h2>
        <StudentRequirement programId={programId} count={studentOrganisationCount} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <PersonColumn
            title="Enrolled"
            people={students.enrolled}
            empty="No students are enrolled."
            exportHref={`/superadmin/programs/${programId}/enrollment/export?scope=enrolled`}
            renderPerson={(student) => <EnrolledStudentRow key={student.userId} programId={programId} student={student} organisations={organisations} />}
          />
          {enrollmentClosed ? (
            <ClosedColumn title="Not enrolled" message={enrollmentClosed} />
          ) : (
            <PersonColumn
              title="Not enrolled"
              people={students.available}
              empty="No other students can be enrolled."
              exportHref={`/superadmin/programs/${programId}/enrollment/export?scope=available`}
              renderPerson={(person) => (
                <MembershipRow key={person.userId} person={person} programId={programId} action={enrollStudentOnProgramAction} label="Enroll" />
              )}
            />
          )}
        </div>
      </section>
  );
  const mentorsSection = (
      <section className="flex flex-col gap-4 border border-ink/20 p-4 dark:border-paper/20">
        <h2 className="text-lg font-medium">
          Mentors <span className="text-sm font-normal text-ink/70 dark:text-paper/70">{mentorCount} enrolled</span>
        </h2>
        <MentorRequirement programId={programId} count={mentorOrganisationCount} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <PersonColumn
            title="Enrolled"
            people={mentors.enrolled}
            empty="No mentors are enrolled."
            renderPerson={(person) => (
              <EnrolledMentorRow
                key={person.userId}
                person={person}
                programId={programId}
                organisationCount={mentorOrganisationCount}
                organisations={organisations}
              />
            )}
          />
          {enrollmentClosed ? (
            <ClosedColumn title="Not enrolled" message={enrollmentClosed} />
          ) : (
            <PersonColumn
              title="Not enrolled"
              people={mentors.available}
              empty="No other mentors can be enrolled."
              renderPerson={(person) => (
                <MembershipRow key={person.userId} person={person} programId={programId} action={enrollMentorOnProgramAction} label="Enroll" />
              )}
            />
          )}
        </div>
      </section>
  );

  if (group === "students" || group === "mentors") {
    return (
      <div className="flex flex-col gap-4">
        <Link href={`/superadmin/programs/${programId}/enrollment`} className={`w-fit text-sm underline underline-offset-4 ${focusRing}`}>
          Program Enrollment
        </Link>
        {group === "students" ? studentsSection : mentorsSection}
      </div>
    );
  }

  const cards = [
    { group: "students", title: "Students", count: studentCount },
    { group: "mentors", title: "Mentors", count: mentorCount },
  ] as const;

  return (
    <ul className="grid max-w-xl grid-cols-2 gap-4">
      {cards.map((card) => (
        <li key={card.group}>
          <Link
            href={`/superadmin/programs/${programId}/enrollment?group=${card.group}`}
            className={`flex aspect-square w-full flex-col justify-between border border-ink/15 p-5 hover:border-moss-700 dark:border-paper/15 dark:hover:border-moss-300 ${buttonCorners} ${focusRing}`}
          >
            <h2 className="text-2xl font-semibold">{card.title}</h2>
            <p className="text-sm text-ink/70 dark:text-paper/70">{card.count} enrolled</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
