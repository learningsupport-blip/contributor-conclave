"use client";

import { useActionState, useState } from "react";

import { weekPullRequestAction } from "@/app/actions/week-assignments";
import type { WeekAssignment } from "@/lib/student/programs";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { TextField } from "@/components/ui/text-field";

const buttonClass = `inline-flex h-10 items-center justify-center border border-ink px-4 text-sm font-medium disabled:opacity-60 dark:border-paper ${buttonCorners} ${focusRing}`;

export function WeekAssignments({
  programId,
  monthId,
  weekNumber,
  target,
  submitted,
  assignments,
}: {
  programId: string;
  monthId: string;
  weekNumber: number;
  target: number;
  submitted: number;
  assignments: WeekAssignment[];
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [state, action, pending] = useActionState(weekPullRequestAction, undefined);
  const validated = state?.valid === true && state.entered === url.trim() && !state.saved;

  return (
    <section className="flex flex-col gap-4" aria-labelledby="week-assignments-heading">
      <div>
        <h2 id="week-assignments-heading" className="text-lg font-medium">
          Assignments
        </h2>
        <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">
          Raise at least {target} pull requests for this week. A pull request can belong to your primary organisation or your secondary organisation.
        </p>
        <p className="mt-1 text-sm font-medium">
          {submitted} of {target} submitted
        </p>
      </div>
      {assignments.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {assignments.map((assignment) => (
            <li key={assignment.id} className="border border-ink/15 px-4 py-3 text-sm dark:border-paper/15">
              <a href={assignment.url} target="_blank" rel="noreferrer" className={`font-medium underline-offset-4 hover:underline ${focusRing}`}>
                {assignment.repository}
              </a>
              {assignment.organisationName ? <p className="mt-1 text-ink/70 dark:text-paper/70">{assignment.organisationName}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {open ? (
        <form action={action} className="flex max-w-xl flex-col gap-4">
          <input type="hidden" name="programId" value={programId} />
          <input type="hidden" name="monthId" value={monthId} />
          <input type="hidden" name="weekNumber" value={weekNumber} />
          <TextField
            id="week-pull-request-url"
            name="pullRequestUrl"
            label="Pull request link"
            type="url"
            required
            autoComplete="off"
            value={url}
            onChange={setUrl}
            errors={state?.fieldErrors?.pullRequestUrl}
          />
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          {state?.message ? <p className="text-sm text-moss-700">{state.message}</p> : null}
          <div className="flex flex-wrap gap-3">
            <button type="submit" name="intent" value="validate" disabled={pending || url.trim().length === 0} className={buttonClass}>
              {pending ? "Checking…" : "Validate"}
            </button>
            <button type="submit" name="intent" value="submit" disabled={pending || !validated} className={buttonClass}>
              Submit
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={buttonClass}>
          Submit PR
        </button>
      )}
    </section>
  );
}
