"use client";

import { useActionState, useId, useState } from "react";

import { removeProgramSessionAction, saveProgramSessionAction } from "@/app/actions/program-sessions";
import type { OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import type { PodStudentChoice } from "@/lib/superadmin/program-pods";
import { WeekPods } from "@/components/superadmin/week-pods";
import { TextField } from "@/components/ui/text-field";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import type { SprintWeek } from "@/lib/superadmin/program-schedule";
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

function SessionForm({
  programId,
  monthId,
  mentors,
  session,
  defaultStartsAt,
  weekNumber,
}: {
  programId: string;
  monthId: string;
  mentors: SessionMentorOption[];
  session?: ProgramSessionRecord;
  defaultStartsAt?: string;
  weekNumber?: number;
}) {
  const baseId = useId();
  const [state, action, pending] = useActionState(saveProgramSessionAction, undefined as OrganisationFormState | undefined);
  const selected = new Set(session?.mentorIds ?? []);

  return (
    <form action={action} className="mt-4 flex flex-col gap-4 border border-dashed border-ink/30 p-4 dark:border-paper/30">
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={monthId} />
      {session ? <input type="hidden" name="sessionId" value={session.id} /> : null}
      {weekNumber ? <input type="hidden" name="weekNumber" value={String(weekNumber)} /> : null}
      <TextField id={`${baseId}-name`} name="name" label="Session name" required autoComplete="off" defaultValue={session?.name ?? ""} errors={state?.fieldErrors?.name} />
      <TextField
        id={`${baseId}-time`}
        name="startsAt"
        type="datetime-local"
        label="Session time"
        required
        defaultValue={session?.startsAt ?? defaultStartsAt ?? ""}
        errors={state?.fieldErrors?.startsAt}
      />
      <TextField
        id={`${baseId}-link`}
        name="meetingUrl"
        type="url"
        label="Meeting link"
        required
        autoComplete="off"
        defaultValue={session?.meetingUrl ?? ""}
        errors={state?.fieldErrors?.meetingUrl}
      />
      <fieldset>
        <legend className="text-sm font-medium">Assign mentors</legend>
        <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">
          Students who chose one of a mentor’s organisations receive this meeting link.
        </p>
        {mentors.length === 0 ? (
          <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">Approve a mentor and assign organisations before adding a session.</p>
        ) : (
          <div className="mt-3 flex flex-col gap-2">
            {mentors.map((mentor) => (
              <label key={mentor.id} className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="mentorIds" value={mentor.id} defaultChecked={selected.has(mentor.id)} className={`mt-0.5 size-4 ${focusRing}`} />
                <span>
                  {mentor.name}
                  <span className="block text-ink/70 dark:text-paper/70">{mentor.organisationNames.join(", ")}</span>
                </span>
              </label>
            ))}
          </div>
        )}
        {state?.fieldErrors?.mentorIds?.[0] ? (
          <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
            {state.fieldErrors.mentorIds[0]}
          </p>
        ) : null}
      </fieldset>
      {state?.saved ? <p className="text-sm text-ink/70 dark:text-paper/70">Saved.</p> : null}
      <FormError message={state?.formError} />
      <div>
        <SubmitButton pending={pending} pendingLabel="Saving…">
          {session ? "Save session" : "Add session"}
        </SubmitButton>
      </div>
    </form>
  );
}

function RemoveSession({
  programId,
  monthId,
  sessionId,
  weekNumber,
}: {
  programId: string;
  monthId: string;
  sessionId: string;
  weekNumber?: number;
}) {
  const [state, action, pending] = useActionState(removeProgramSessionAction, undefined as OrganisationFormState | undefined);
  return (
    <form action={action}>
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="monthId" value={monthId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      {weekNumber ? <input type="hidden" name="weekNumber" value={String(weekNumber)} /> : null}
      <button type="submit" disabled={pending} className={`text-sm underline-offset-4 hover:underline ${focusRing}`}>
        {pending ? "Removing…" : "Remove session"}
      </button>
      <FormError message={state?.formError} />
    </form>
  );
}

function WeekSessions({
  programId,
  monthId,
  title,
  detail,
  sessions,
  mentors,
  defaultStartsAt,
  allowCreate = true,
  weekNumber,
}: {
  programId: string;
  monthId: string;
  title: string;
  detail?: string;
  sessions: ProgramSessionRecord[];
  mentors: SessionMentorOption[];
  defaultStartsAt?: string;
  allowCreate?: boolean;
  weekNumber?: number;
}) {
  return (
    <section className="border border-ink/20 p-4 sm:p-6 dark:border-paper/20">
      <h2 className="text-lg font-medium">{title}</h2>
      {detail ? <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">{detail}</p> : null}
      {sessions.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-3">
          {sessions.map((session) => (
            <li key={session.id} className={`border border-ink/20 p-4 dark:border-paper/20 ${buttonCorners}`}>
              <p className="font-medium">{session.name}</p>
              <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">{session.startsAt.replace("T", " ")}</p>
              <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">{session.mentorNames.join(", ") || "No mentor assigned"}</p>
              <div className="mt-3">
                <RemoveSession programId={programId} monthId={monthId} sessionId={session.id} weekNumber={weekNumber} />
              </div>
              <SessionForm programId={programId} monthId={monthId} mentors={mentors} session={session} weekNumber={weekNumber} />
            </li>
          ))}
        </ul>
      ) : allowCreate ? (
        <p className="mt-3 text-sm text-ink/70 dark:text-paper/70">No session this week.</p>
      ) : null}
      {allowCreate ? (
        <SessionForm programId={programId} monthId={monthId} mentors={mentors} defaultStartsAt={defaultStartsAt} weekNumber={weekNumber} />
      ) : null}
    </section>
  );
}

export function SprintSessions({
  programId,
  monthId,
  sessions,
  mentors,
  weeks,
  pods,
  podSessions,
  students,
}: {
  programId: string;
  monthId: string;
  sessions: ProgramSessionRecord[];
  mentors: SessionMentorOption[];
  weeks: SprintWeek[];
  pods: ProgramPodRecord[];
  podSessions: ProgramSessionRecord[];
  students: PodStudentChoice[];
}) {
  const cards = weeks.slice(0, 4);
  const [selected, setSelected] = useState(cards[0]?.weekNumber ?? 1);
  if (cards.length === 0) {
    return <WeekSessions programId={programId} monthId={monthId} title="Sessions" sessions={sessions} mentors={mentors} />;
  }

  const active = cards.find((week) => week.weekNumber === selected) ?? cards[0];
  if (!active) {
    return <WeekSessions programId={programId} monthId={monthId} title="Sessions" sessions={sessions} mentors={mentors} />;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div className="grid grid-cols-4 gap-3" role="tablist" aria-label="Weeks">
        {cards.map((week) => {
          const isSelected = week.weekNumber === active.weekNumber;
          return (
            <button
              key={week.weekNumber}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelected(week.weekNumber)}
              className={`flex min-h-24 flex-col items-center justify-center gap-1 border px-3 py-4 text-center ${buttonCorners} ${focusRing} ${
                isSelected ? "border-ink bg-moss-100 dark:border-paper dark:bg-moss-100/15" : "border-dashed border-ink/40 dark:border-paper/40"
              }`}
            >
              <span className="text-base font-medium">Week {week.weekNumber}</span>
              <span className="text-xs text-ink/70 dark:text-paper/70">{week.label}</span>
            </button>
          );
        })}
      </div>
      <WeekPods
        key={active.weekNumber}
        programId={programId}
        monthId={monthId}
        weekNumber={active.weekNumber}
        defaultStartsAt={`${active.startsOn}T10:00`}
        mentors={mentors}
        students={students}
        pods={pods.filter((pod) => (active.weekNumber === 4 ? pod.weekNumber >= 4 : pod.weekNumber === active.weekNumber))}
        sessions={podSessions}
      />
    </div>
  );
}
