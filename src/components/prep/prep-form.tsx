"use client";

import { useActionState } from "react";

import type { PrepFormState } from "@/app/actions/prep";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
import { TextField } from "@/components/ui/text-field";

type PrepFormBoard = {
  programId: string;
  window: { rangeLabel: string };
  required: number;
  submitted: number;
  qualified: boolean;
  organisations: { id: string; name: string }[];
  submissions: { id: string; url: string; repository: string; organisationName: string }[];
};

const buttonClass = `inline-flex h-11 items-center justify-center bg-ink px-5 text-sm font-medium text-paper disabled:opacity-60 dark:bg-paper dark:text-ink ${buttonCorners} ${focusRing}`;

export function PrepForm({
  board,
  action,
}: {
  board: PrepFormBoard;
  action: (state: PrepFormState | undefined, formData: FormData) => Promise<PrepFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const organisationError = state?.fieldErrors?.organisationId?.[0];

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <p className="text-sm text-ink/75 dark:text-paper/75">
        {board.window.rangeLabel}. Select an organisation linked to this program and submit a pull request you raised in that month. {board.required} pull request qualifies Pre Month Prep and opens the next sprint.
      </p>
      <p className="text-sm font-medium">
        {board.qualified ? "Qualified" : `${board.submitted} of ${board.required}`}
      </p>
      {board.submissions.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {board.submissions.map((submission) => (
            <li key={submission.id} className="border border-ink/15 px-4 py-3 text-sm dark:border-paper/15">
              <p className="font-medium">{submission.organisationName}</p>
              <a href={submission.url} target="_blank" rel="noreferrer" className={`underline-offset-4 hover:underline ${focusRing}`}>
                {submission.repository}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {board.organisations.length === 0 ? (
        <p className="text-sm text-ink/70 dark:text-paper/70">Link an organisation to this program before submitting a pull request.</p>
      ) : (
        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="programId" value={board.programId} />
          <div className="flex flex-col gap-1">
            <label htmlFor="prep-organisation" className="text-sm font-medium">
              Organisation
            </label>
            <select id="prep-organisation" name="organisationId" required className={`${controlClass} h-11 w-full`} defaultValue="">
              <option value="" disabled>
                Select an organisation
              </option>
              {board.organisations.map((organisation) => (
                <option key={organisation.id} value={organisation.id}>
                  {organisation.name}
                </option>
              ))}
            </select>
            {organisationError ? <p className="text-sm text-red-700 dark:text-red-400">{organisationError}</p> : null}
          </div>
          <TextField
            id="prep-pull-request-url"
            name="pullRequestUrl"
            label="Pull request link"
            type="url"
            required
            autoComplete="off"
            errors={state?.fieldErrors?.pullRequestUrl}
          />
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          {state?.message ? <p className="text-sm text-moss-700">{state.message}</p> : null}
          <div>
            <button type="submit" disabled={pending} className={buttonClass}>
              {pending ? "Submitting…" : "Submit pull request"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
