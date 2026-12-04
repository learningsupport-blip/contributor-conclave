import Link from "next/link";

import { WeekAssignments } from "@/components/student/week-assignments";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import type { EnrolledMonth, EnrolledSession, EnrolledWeek, WeekAssignment } from "@/lib/student/programs";
import { sessionStatusLabel } from "@/lib/student/session-status";

function weekNote(week: EnrolledWeek, sprint: EnrolledMonth, today: string): string {
  if (week.submitted >= week.target) {
    return "On pace for this week.";
  }
  if (today <= week.endsOn) {
    return "Due by the end of this week.";
  }
  if (sprint.open) {
    return "This week was missed. Pull requests submitted before the sprint ends still count toward the sprint.";
  }
  return "This week was missed.";
}

function LinkIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 text-moss-700">
      <path fill="none" stroke="currentColor" strokeWidth="1.5" d="M10 13a5 5 0 0 0 7.1.1l2.1-2.1a5 5 0 0 0-7.1-7.1L10.6 5.4" />
      <path fill="none" stroke="currentColor" strokeWidth="1.5" d="M14 11a5 5 0 0 0-7.1-.1l-2.1 2.1a5 5 0 0 0 7.1 7.1l1.5-1.5" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" d="M12 8v4.5l2.5 1.5" />
    </svg>
  );
}

function SessionRow({ session }: { session: EnrolledSession }) {
  const href = session.status === "COMPLETED" && session.recordingUrl ? session.recordingUrl : session.meetingUrl;
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className={`flex items-center justify-between gap-4 rounded-xl border border-ink/10 bg-white px-5 py-4 text-ink shadow-sm ${focusRing}`}
      >
        <span className="min-w-0">
          <span className="flex items-center gap-2 font-medium">
            {session.name}
            <LinkIcon />
          </span>
          <span className="mt-1 block text-sm text-ink/70">{session.startsAtLabel}</span>
        </span>
        <span className={`inline-flex shrink-0 items-center gap-2 text-sm font-medium ${session.status === "ONGOING" ? "text-amber-800" : "text-ink/70"}`}>
          <ClockIcon />
          {sessionStatusLabel(session.status)}
          <span aria-hidden="true" className="text-ink/70">›</span>
        </span>
      </a>
    </li>
  );
}

export function SprintWeeks({
  programId,
  programName,
  sprint,
  today,
}: {
  programId: string;
  programName: string;
  sprint: EnrolledMonth;
  today: string;
}) {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex items-center gap-3 border-b border-ink/15 pb-4 dark:border-paper/15">
        <Link
          href={`/student/programs/${programId}`}
          aria-label="Back to sprint sequence"
          className={`inline-flex size-9 items-center justify-center border border-ink/20 dark:border-paper/25 ${buttonCorners} ${focusRing}`}
        >
          <span aria-hidden="true">←</span>
        </Link>
        <p className="text-sm font-medium sm:text-base">{programName}</p>
      </div>

      <section id="sprint-weeks" className="flex flex-col gap-4" aria-labelledby="sprint-weeks-heading">
        <h1 id="sprint-weeks-heading" className="text-lg font-medium">
          Weeks
        </h1>
        {sprint.previousMentorNames.length > 0 ? (
          <p className="text-sm text-ink/70 dark:text-paper/70">
            Previous pod mentor <span className="font-medium text-ink dark:text-paper">{sprint.previousMentorNames.join(", ")}</span>
          </p>
        ) : null}
        {sprint.weeks.length === 0 ? (
          <p className="text-sm text-ink/70 dark:text-paper/70">No timeline yet.</p>
        ) : (
          <ol className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {sprint.weeks.map((week) => (
              <li key={week.weekNumber}>
                <Link
                  href={`/student/programs/${programId}/sprints/${sprint.id}/weeks/${week.weekNumber}`}
                  className={`flex min-h-40 flex-col bg-ink p-5 text-paper ${focusRing}`}
                >
                  <span className="text-xs font-medium tracking-wide text-moss-100">Week {week.weekNumber}</span>
                  <span className="mt-3 text-base font-medium">{week.label}</span>
                  <span className="mt-auto pt-6 text-3xl font-semibold text-moss-100">
                    {week.submitted}
                    <span className="text-lg text-paper/70"> of {week.target}</span>
                  </span>
                  <span className="mt-3 text-sm leading-6 text-paper/75">{weekNote(week, sprint, today)}</span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

    </div>
  );
}

export function WeekSessions({
  programId,
  sprintId,
  programName,
  weekNumber,
  weekLabel,
  target,
  submitted,
  assignments,
  sessions,
}: {
  programId: string;
  sprintId: string;
  programName: string;
  weekNumber: number;
  weekLabel: string;
  target: number;
  submitted: number;
  assignments: WeekAssignment[];
  sessions: EnrolledSession[];
}) {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex items-center gap-3 border-b border-ink/15 pb-4 dark:border-paper/15">
        <Link
          href={`/student/programs/${programId}/sprints/${sprintId}`}
          aria-label="Back to weeks"
          className={`inline-flex size-9 items-center justify-center border border-ink/20 dark:border-paper/25 ${buttonCorners} ${focusRing}`}
        >
          <span aria-hidden="true">←</span>
        </Link>
        <p className="text-sm font-medium sm:text-base">{programName}</p>
      </div>
      <section className="flex flex-col gap-4" aria-labelledby="week-sessions-heading">
        <div>
          <h1 id="week-sessions-heading" className="text-lg font-medium">
            Week {weekNumber}
          </h1>
          <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">{weekLabel}</p>
        </div>
        {sessions.length === 0 ? (
          <p className="text-sm text-ink/70 dark:text-paper/70">No session is scheduled for this week.</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {sessions.map((session) => (
              <SessionRow key={session.id} session={session} />
            ))}
          </ol>
        )}
      </section>
      <WeekAssignments
        programId={programId}
        monthId={sprintId}
        weekNumber={weekNumber}
        target={target}
        submitted={submitted}
        assignments={assignments}
      />
    </div>
  );
}
