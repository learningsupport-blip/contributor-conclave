"use client";

import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";

import { duplicateWeekPodsAction, removeProgramPodAction, savePodSessionAction, saveWeekPodAction } from "@/app/actions/program-pods";
import { removeProgramSessionAction } from "@/app/actions/program-sessions";
import type { OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { TextField } from "@/components/ui/text-field";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import type { PodStudentChoice } from "@/lib/superadmin/program-pods";
import type { SessionMentorOption } from "@/lib/superadmin/program-sessions";
import type { ProgramPodRecord, ProgramSessionRecord } from "@/lib/superadmin/programs";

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

function LinkIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M10 13a5 5 0 0 0 7.07.07l2.12-2.12a5 5 0 0 0-7.07-7.07L10.5 5.5" />
      <path d="M14 11a5 5 0 0 0-7.07-.07L4.8 13.05a5 5 0 0 0 7.07 7.07L13.5 18.5" />
    </svg>
  );
}

function discussionHref(value: string | null): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function takenPodNames(pods: ProgramPodRecord[], podId?: string): Map<string, string> {
  const taken = new Map<string, string>();
  for (const pod of pods) {
    if (podId && pod.id === podId) {
      continue;
    }
    for (const enrollmentId of pod.enrollmentIds) {
      if (!taken.has(enrollmentId)) {
        taken.set(enrollmentId, pod.name);
      }
    }
  }
  return taken;
}

function StudentChoices({ students, taken, selectedIds }: { students: PodStudentChoice[]; taken: Map<string, string>; selectedIds: string[] }) {
  return (
    <fieldset className="flex max-h-60 flex-col gap-2 overflow-y-auto border border-ink/15 p-3 dark:border-paper/20">
      <legend className="px-1 text-sm font-medium">Students</legend>
      {students.length === 0 ? (
        <p className="text-sm text-ink/70 dark:text-paper/70">No enrolled student has chosen a primary and secondary organisation yet.</p>
      ) : (
        students.map((student) => {
          const assignedPod = taken.get(student.enrollmentId);
          return (
            <label key={student.enrollmentId} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                name="enrollmentIds"
                value={student.enrollmentId}
                defaultChecked={selectedIds.includes(student.enrollmentId)}
                disabled={Boolean(assignedPod)}
                className={`mt-0.5 size-4 ${focusRing}`}
              />
              <span>
                {student.name}
                <span className="block text-ink/70 dark:text-paper/70">
                  Primary {student.primaryName} · Secondary {student.secondaryName}
                  {assignedPod ? ` · Already in ${assignedPod}` : ""}
                </span>
              </span>
            </label>
          );
        })
      )}
    </fieldset>
  );
}

function AddPodForm({
  programId,
  monthId,
  weekNumber,
  mentors,
  students,
  weekPods,
  pod,
  framed = true,
  onSaved,
}: {
  programId: string;
  monthId: string;
  weekNumber: number;
  mentors: SessionMentorOption[];
  students: PodStudentChoice[];
  weekPods: ProgramPodRecord[];
  pod?: ProgramPodRecord;
  framed?: boolean;
  onSaved?: () => void;
}) {
  const baseId = useId();
  const [state, action, pending] = useActionState(saveWeekPodAction, undefined as OrganisationFormState | undefined);
  const mentorOptions = pod?.mentorId && !mentors.some((mentor) => mentor.id === pod.mentorId) ? [{ id: pod.mentorId, name: pod.mentorName }, ...mentors] : mentors;
  useEffect(() => {
    if (state?.saved) {
      onSaved?.();
    }
  }, [onSaved, state?.saved]);

  return (
    <form action={action} className={framed ? "flex flex-col gap-4 border border-dashed border-ink/30 p-4 dark:border-paper/30" : "flex flex-col gap-4"}>
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={monthId} />
      <input type="hidden" name="weekNumber" value={String(weekNumber)} />
      {pod ? <input type="hidden" name="podId" value={pod.id} /> : null}
      <TextField id={`${baseId}-name`} name="name" label="Pod name" required autoComplete="off" defaultValue={pod?.name ?? ""} errors={state?.fieldErrors?.name} />
      <TextField
        id={`${baseId}-discord`}
        name="discordUrl"
        type="url"
        label="Pod Discussion Channel Discord"
        required
        autoComplete="off"
        defaultValue={pod?.discordUrl ?? ""}
      />
      <label className="flex flex-col gap-1 text-sm" htmlFor={`${baseId}-mentor`}>
        Mentor
        <select id={`${baseId}-mentor`} name="mentorId" required className={`h-11 border border-ink/20 bg-transparent px-3 dark:border-paper/25 ${focusRing}`} defaultValue={pod?.mentorId ?? ""}>
          <option value="">Choose a mentor</option>
          {mentorOptions.map((mentor) => (
            <option key={mentor.id} value={mentor.id}>
              {mentor.name}
            </option>
          ))}
        </select>
      </label>
      {mentors.length === 0 ? <p className="text-sm text-ink/70 dark:text-paper/70">Approve a mentor and assign a linked organisation before adding a pod.</p> : null}
      <StudentChoices students={students} taken={takenPodNames(weekPods, pod?.id)} selectedIds={pod?.enrollmentIds ?? []} />
      <FormError message={state?.formError} />
      <div>
        <SubmitButton pending={pending} pendingLabel="Saving…">
          Save
        </SubmitButton>
      </div>
    </form>
  );
}

const dialogClass =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 dark:border-paper/15 dark:bg-ink dark:text-paper";

function SessionCreateFields({
  programId,
  monthId,
  podId,
  defaultStartsAt,
  onClose,
}: {
  programId: string;
  monthId: string;
  podId: string;
  defaultStartsAt: string;
  onClose: () => void;
}) {
  const baseId = useId();
  const [state, action, pending] = useActionState(savePodSessionAction, undefined as OrganisationFormState | undefined);
  useEffect(() => {
    if (state?.saved) {
      onClose();
    }
  }, [onClose, state?.saved]);
  return (
    <form action={action} className="mt-4 flex flex-col gap-4">
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={monthId} />
      <input type="hidden" name="podId" value={podId} />
      <TextField id={`${baseId}-name`} name="name" label="Session name" required autoComplete="off" errors={state?.fieldErrors?.name} />
      <TextField id={`${baseId}-time`} name="startsAt" type="datetime-local" label="Session time" required defaultValue={defaultStartsAt} errors={state?.fieldErrors?.startsAt} />
      <TextField id={`${baseId}-link`} name="meetingUrl" type="url" label="Meeting link" required autoComplete="off" errors={state?.fieldErrors?.meetingUrl} />
      <FormError message={state?.formError} />
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pending={pending} pendingLabel="Saving…">
          Save session
        </SubmitButton>
        <button type="button" onClick={onClose} className={`text-sm underline-offset-4 hover:underline ${focusRing}`}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function PodSessionForm({
  programId,
  monthId,
  podId,
  defaultStartsAt,
}: {
  programId: string;
  monthId: string;
  podId: string;
  defaultStartsAt: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [formKey, setFormKey] = useState(0);
  const close = useCallback(() => {
    dialogRef.current?.close();
  }, []);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFormKey((current) => current + 1);
          dialogRef.current?.showModal();
        }}
        className={`flex h-11 w-full items-center justify-center border border-dotted border-ink/40 px-4 text-sm font-medium dark:border-paper/40 ${buttonCorners} ${focusRing}`}
      >
        Create a session
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId} className={dialogClass}>
        <h3 id={titleId} className="text-lg font-medium">
          Create a session
        </h3>
        <SessionCreateFields
          key={formKey}
          programId={programId}
          monthId={monthId}
          podId={podId}
          defaultStartsAt={defaultStartsAt}
          onClose={close}
        />
      </dialog>
    </>
  );
}

function SessionRow({
  programId,
  monthId,
  podId,
  session,
  startEditing = false,
  onEditAgain,
}: {
  programId: string;
  monthId: string;
  podId: string;
  session: ProgramSessionRecord;
  startEditing?: boolean;
  onEditAgain: () => void;
}) {
  const baseId = useId();
  const [editing, setEditing] = useState(startEditing);
  const [state, action, pending] = useActionState(savePodSessionAction, undefined as OrganisationFormState | undefined);
  const showForm = editing && !state?.saved;
  if (showForm) {
    return (
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="programId" value={programId} />
        <input type="hidden" name="monthId" value={monthId} />
        <input type="hidden" name="podId" value={podId} />
        <input type="hidden" name="sessionId" value={session.id} />
        <input type="hidden" name="meetingUrl" value={session.meetingUrl} />
        <TextField id={`${baseId}-name`} name="name" label="Session name" required autoComplete="off" defaultValue={session.name} errors={state?.fieldErrors?.name} />
        <TextField id={`${baseId}-time`} name="startsAt" type="datetime-local" label="Session time" required defaultValue={session.startsAt} errors={state?.fieldErrors?.startsAt} />
        <FormError message={state?.formError} />
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pending={pending} pendingLabel="Saving…">
            Save session
          </SubmitButton>
          <button type="button" onClick={() => setEditing(false)} className={`text-sm underline-offset-4 hover:underline ${focusRing}`}>
            Cancel
          </button>
        </div>
      </form>
    );
  }
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-medium">{session.name}</p>
        <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">{session.startsAt.replace("T", " ")}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (state?.saved) {
              onEditAgain();
              return;
            }
            setEditing(true);
          }}
          className={`inline-flex h-10 items-center border border-ink px-4 text-sm font-medium dark:border-paper ${buttonCorners} ${focusRing}`}
        >
          Edit
        </button>
        <RemoveSession programId={programId} monthId={monthId} sessionId={session.id} />
      </div>
    </div>
  );
}

function SessionCard({
  programId,
  monthId,
  podId,
  session,
}: {
  programId: string;
  monthId: string;
  podId: string;
  session: ProgramSessionRecord;
}) {
  const [generation, setGeneration] = useState(0);
  const [startEditing, setStartEditing] = useState(false);
  return (
    <SessionRow
      key={generation}
      programId={programId}
      monthId={monthId}
      podId={podId}
      session={session}
      startEditing={startEditing}
      onEditAgain={() => {
        setStartEditing(true);
        setGeneration((current) => current + 1);
      }}
    />
  );
}

function DuplicatePreviousWeek({ programId, monthId, weekNumber }: { programId: string; monthId: string; weekNumber: number }) {
  const [state, action, pending] = useActionState(duplicateWeekPodsAction, undefined as OrganisationFormState | undefined);
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={monthId} />
      <input type="hidden" name="weekNumber" value={String(weekNumber)} />
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex h-11 items-center border border-ink px-4 text-sm font-medium disabled:opacity-60 dark:border-paper ${buttonCorners} ${focusRing}`}
      >
        {pending ? "Copying…" : `Duplicate from Week ${weekNumber - 1}`}
      </button>
      <FormError message={state?.formError} />
    </form>
  );
}

function RemovePod({ programId, monthId, podId }: { programId: string; monthId: string; podId: string }) {
  const [state, action, pending] = useActionState(removeProgramPodAction, undefined as OrganisationFormState | undefined);
  return (
    <form action={action}>
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={monthId} />
      <input type="hidden" name="podId" value={podId} />
      <button type="submit" disabled={pending} className={`text-sm underline-offset-4 hover:underline ${focusRing}`}>
        {pending ? "Removing…" : "Remove"}
      </button>
      <FormError message={state?.formError} />
    </form>
  );
}

function PodCard({
  programId,
  monthId,
  weekNumber,
  defaultStartsAt,
  mentors,
  students,
  weekPods,
  pod,
  sessions,
}: {
  programId: string;
  monthId: string;
  weekNumber: number;
  defaultStartsAt: string;
  mentors: SessionMentorOption[];
  students: PodStudentChoice[];
  weekPods: ProgramPodRecord[];
  pod: ProgramPodRecord;
  sessions: ProgramSessionRecord[];
}) {
  const [editing, setEditing] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const discord = discussionHref(pod.discordUrl);
  if (!editing) {
    return (
      <article className="flex h-full flex-col gap-3 border border-ink/20 px-4 py-3 dark:border-paper/20">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="font-medium">{pod.name}</p>
          {discord ? (
            <a href={discord} target="_blank" rel="noreferrer" className={`inline-flex w-fit items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline ${focusRing}`}>
              <LinkIcon />
              Communication
            </a>
          ) : null}
          <p className="text-sm text-ink/70 dark:text-paper/70">
            Mentor Name <span className="text-ink dark:text-paper">{pod.mentorName}</span>
          </p>
          {pod.previousMentorNames.length > 0 ? (
            <p className="text-sm text-ink/70 dark:text-paper/70">
              Previous pod mentor <span className="text-ink dark:text-paper">{pod.previousMentorNames.join(", ")}</span>
            </p>
          ) : null}
          <p className="text-sm text-ink/70 dark:text-paper/70">
            Students{" "}
            <span className="text-ink dark:text-paper">
              {students
                .filter((student) => pod.enrollmentIds.includes(student.enrollmentId))
                .map((student) => student.name)
                .join(", ") || "None"}
            </span>
          </p>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setFormKey((current) => current + 1);
              setEditing(true);
            }}
            className={`inline-flex h-10 items-center border border-ink px-4 text-sm font-medium dark:border-paper ${buttonCorners} ${focusRing}`}
          >
            Edit
          </button>
          <RemovePod programId={programId} monthId={monthId} podId={pod.id} />
        </div>
      </article>
    );
  }
  const podSessions = sessions.filter((session) => session.podId === pod.id).toSorted((left, right) => left.createdAt.localeCompare(right.createdAt));
  return (
    <article className="border border-ink/20 p-4 md:col-span-3 dark:border-paper/20">
      <div className="grid items-start gap-6 md:grid-cols-2">
        <AddPodForm
          key={`${formKey}:${pod.id}:${pod.name}:${pod.mentorId}:${pod.discordUrl ?? ""}`}
          programId={programId}
          monthId={monthId}
          weekNumber={weekNumber}
          mentors={mentors}
          students={students}
          weekPods={weekPods}
          pod={pod}
          framed={false}
          onSaved={() => setEditing(false)}
        />
        <div className="flex flex-col gap-3">
          {podSessions.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {podSessions.map((session) => (
                <li key={session.id} className="border border-dashed border-ink/30 px-3 py-3 dark:border-paper/30">
                  <SessionCard programId={programId} monthId={monthId} podId={pod.id} session={session} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink/70 dark:text-paper/70">No session in this pod yet.</p>
          )}
          <PodSessionForm programId={programId} monthId={monthId} podId={pod.id} defaultStartsAt={defaultStartsAt} />
        </div>
      </div>
    </article>
  );
}

function RemoveSession({ programId, monthId, sessionId }: { programId: string; monthId: string; sessionId: string }) {
  const [state, action, pending] = useActionState(removeProgramSessionAction, undefined as OrganisationFormState | undefined);
  return (
    <form action={action}>
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={monthId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <button type="submit" disabled={pending} className={`text-sm underline-offset-4 hover:underline ${focusRing}`}>
        {pending ? "Removing…" : "Remove session"}
      </button>
      <FormError message={state?.formError} />
    </form>
  );
}

export function WeekPods({
  programId,
  monthId,
  weekNumber,
  defaultStartsAt,
  mentors,
  students,
  pods,
  sessions,
}: {
  programId: string;
  monthId: string;
  weekNumber: number;
  defaultStartsAt: string;
  mentors: SessionMentorOption[];
  students: PodStudentChoice[];
  pods: ProgramPodRecord[];
  sessions: ProgramSessionRecord[];
}) {
  const [adding, setAdding] = useState(false);

  return (
    <section aria-label={`Week ${weekNumber}`} className="flex min-h-0 flex-1 flex-col gap-4 border border-ink/20 p-4 sm:p-6 dark:border-paper/20">
      {pods.length === 0 ? <p className="text-sm text-ink/70 dark:text-paper/70">No pods in this week yet.</p> : null}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {pods.map((pod) => (
          <PodCard
            key={pod.id}
            programId={programId}
            monthId={monthId}
            weekNumber={weekNumber}
            defaultStartsAt={defaultStartsAt}
            mentors={mentors}
            students={students}
            weekPods={pods}
            pod={pod}
            sessions={sessions}
          />
        ))}
      </div>
      {adding ? (
        <AddPodForm programId={programId} monthId={monthId} weekNumber={weekNumber} mentors={mentors} students={students} weekPods={pods} onSaved={() => setAdding(false)} />
      ) : null}
      <div className="mt-auto flex flex-wrap items-end justify-between gap-3">
        {weekNumber > 1 ? (
          <DuplicatePreviousWeek programId={programId} monthId={monthId} weekNumber={weekNumber} />
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => setAdding((current) => !current)}
          className={`inline-flex h-11 items-center bg-zinc-950 px-5 text-sm font-medium text-white dark:bg-zinc-50 dark:text-zinc-950 ${buttonCorners} ${focusRing}`}
        >
          Add pod
        </button>
      </div>
    </section>
  );
}
