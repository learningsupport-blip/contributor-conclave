"use client";

import { useActionState, useId, useState } from "react";

import { saveOrganisationChoicesAction, type EnrollmentFormState } from "@/app/actions/program-enrollment";
import { SubmitButton } from "@/components/auth/submit-button";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
import { searchableOrganisationOptions, type OrganisationChoice } from "@/lib/student/program-enrollment-shared";

export function OrganisationSelection({ choices }: { choices: OrganisationChoice[] }) {
  if (choices.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-medium">Choose your organisations</h2>
      <ul className="flex flex-col gap-4">
        {choices.map((choice) => (
          <li key={choice.programId}>
            <ChoiceCard choice={choice} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function OrganisationPicker({
  label,
  name,
  organisations,
  selected,
  takenId,
  onSelect,
}: {
  label: string;
  name: string;
  organisations: OrganisationChoice["organisations"];
  selected: string;
  takenId: string;
  onSelect: (id: string) => void;
}) {
  const inputId = useId();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const selectedOrganisation = organisations.find((organisation) => organisation.id === selected);
  const matches = searchableOrganisationOptions(organisations, open ? query : "", takenId);
  const active = matches.length === 0 ? 0 : Math.min(activeIndex, matches.length - 1);

  function choose(id: string) {
    if (id === takenId) {
      return;
    }
    onSelect(id);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="relative w-full max-w-xl">
      <label htmlFor={inputId} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={inputId}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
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
        className={`${controlClass} mt-1 h-11 w-full`}
      />
      <input type="hidden" name={name} value={selected} />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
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
                  <span className={`block ${index === active ? "text-ink/70" : "text-ink/70 dark:text-paper/70"}`}>{organisation.repositoryUrl}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}

function ChoiceCard({ choice }: { choice: OrganisationChoice }) {
  const [primary, setPrimary] = useState("");
  const [secondary, setSecondary] = useState("");
  const [state, action, pending] = useActionState(saveOrganisationChoicesAction, undefined as EnrollmentFormState | undefined);
  const same = primary !== "" && primary === secondary;
  const ready = primary !== "" && secondary !== "" && !same;

  return (
    <article className="border border-ink/20 p-4 sm:p-6 dark:border-paper/20">
      <h3 className="text-xl font-semibold">{choice.programName}</h3>
      <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">
        Choose one primary organisation and one secondary organisation. Both must be approved for GSOC. Submit the weekly pull requests for each month to the primary organisation only.
      </p>
      {choice.organisations.length < 2 ? (
        <p className="mt-4 text-sm text-ink/70 dark:text-paper/70">This program needs two GSOC-approved organisations before you can choose.</p>
      ) : (
        <form action={action} className="mt-4 flex flex-col items-start gap-4">
          <input type="hidden" name="programId" value={choice.programId} />
          <OrganisationPicker
            label="Primary organisation"
            name="primaryOrganisationId"
            organisations={choice.organisations}
            selected={primary}
            takenId={secondary}
            onSelect={setPrimary}
          />
          <OrganisationPicker
            label="Secondary organisation"
            name="secondaryOrganisationId"
            organisations={choice.organisations}
            selected={secondary}
            takenId={primary}
            onSelect={setSecondary}
          />
          {same ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              Primary organisation and secondary organisation must be different.
            </p>
          ) : null}
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          <SubmitButton pending={pending} disabled={!ready} pendingLabel="Saving…">
            Submit organisations
          </SubmitButton>
        </form>
      )}
    </article>
  );
}
