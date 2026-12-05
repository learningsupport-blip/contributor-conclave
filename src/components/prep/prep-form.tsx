"use client";

import { useActionState, useId, useState } from "react";

import type { PrepFormState } from "@/app/actions/prep";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
import { TextField } from "@/components/ui/text-field";
import { searchableOrganisationOptions } from "@/lib/student/program-enrollment-shared";

type PrepFormBoard = {
  programId: string;
  window: { rangeLabel: string };
  qualified: boolean;
  organisations: { id: string; name: string }[];
  submissions: { id: string; url: string; repository: string; organisationName: string }[];
};

const buttonClass = `inline-flex h-11 items-center justify-center bg-ink px-5 text-sm font-medium text-paper disabled:opacity-60 dark:bg-paper dark:text-ink ${buttonCorners} ${focusRing}`;

function OrganisationSearch({
  organisations,
  error,
}: {
  organisations: { id: string; name: string }[];
  error?: string;
}) {
  const listId = useId();
  const errorId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selected, setSelected] = useState("");
  const selectedOrganisation = organisations.find((organisation) => organisation.id === selected);
  const matches = searchableOrganisationOptions(organisations, open ? query : "", "");
  const active = matches.length === 0 ? 0 : Math.min(activeIndex, matches.length - 1);

  function choose(id: string) {
    setSelected(id);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="prep-organisation" className="text-sm font-medium">
        Organisation
      </label>
      <div className="relative">
        <input
          id="prep-organisation"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          aria-activedescendant={open && matches[active] ? `${listId}-${matches[active].id}` : undefined}
          placeholder="Search organisations"
          value={open ? query : (selectedOrganisation?.name ?? "")}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => {
            setQuery("");
            setOpen(true);
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActiveIndex(Math.min(active + 1, Math.max(matches.length - 1, 0)));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex(Math.max(active - 1, 0));
            } else if (event.key === "Enter" && open) {
              event.preventDefault();
              const match = matches[active];
              if (match) {
                choose(match.id);
              }
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
          className={`${controlClass} h-11 w-full pr-10`}
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink/70 dark:text-paper/70"
        >
          <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <input type="hidden" name="organisationId" value={selected} />
        {open ? (
          <ul
            id={listId}
            role="listbox"
            aria-label="Organisation"
            className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto border border-ink/15 bg-paper dark:border-paper/20 dark:bg-ink"
          >
            {matches.length === 0 ? (
              <li className="px-3 py-2 text-sm text-ink/70 dark:text-paper/70">No organisations match.</li>
            ) : (
              matches.map((organisation, index) => (
                <li key={organisation.id} id={`${listId}-${organisation.id}`} role="option" aria-selected={organisation.id === selected}>
                  <button
                    type="button"
                    onMouseDown={(event) => {
                      event.preventDefault();
                      choose(organisation.id);
                    }}
                    className={`w-full px-3 py-2 text-left text-sm ${buttonCorners} ${focusRing} ${index === active ? "bg-moss-100 text-ink" : ""}`}
                  >
                    {organisation.name}
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>
      {error ? (
        <p id={errorId} className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function PrepForm({
  board,
  action,
}: {
  board: PrepFormBoard;
  action: (state: PrepFormState | undefined, formData: FormData) => Promise<PrepFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <p className="text-sm text-ink/75 dark:text-paper/75">
        {board.window.rangeLabel}. This step is optional. If you raised a pull request on or before that date, select an organisation linked to this program and submit it. If you do not have one, skip this step. Completing Pre Month Prep brings additional benefits.
      </p>
      {board.qualified ? <p className="text-sm font-medium">Completed</p> : null}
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
          <OrganisationSearch organisations={board.organisations} error={state?.fieldErrors?.organisationId?.[0]} />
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
