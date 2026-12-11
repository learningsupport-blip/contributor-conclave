"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";

import { createProgramAction, setProgramActiveAction } from "@/app/actions/programs";
import type { OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { CalculatedMonths } from "@/components/superadmin/program-timeline";
import { OrganisationChoices } from "@/components/superadmin/organisation-choices";
import { ProductChoices } from "@/components/superadmin/product-choices";
import { TextField } from "@/components/ui/text-field";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { DEFAULT_LINKED_ORGANISATION_LIMIT } from "@/lib/superadmin/program-validation";
import type { ProgramSummary } from "@/lib/superadmin/programs";

function ProgramActiveToggle({ programId, programName, active }: { programId: string; programName: string; active: boolean }) {
  const [state, action, pending] = useActionState(setProgramActiveAction, undefined as OrganisationFormState | undefined);
  return (
    <form action={action}>
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="active" value={active ? "false" : "true"} />
      <button
        type="submit"
        role="switch"
        aria-checked={active}
        aria-label={`${programName} is ${active ? "published" : "unpublished"}`}
        disabled={pending}
        className={`inline-flex items-center gap-2 text-sm font-medium ${focusRing}`}
      >
        <span className={`relative inline-flex h-6 w-11 border border-ink/30 dark:border-paper/30 ${active ? "bg-moss-700" : "bg-ink/10 dark:bg-paper/10"}`}>
          <span className={`absolute top-0.5 size-5 ${active ? "left-5 bg-paper" : "left-0.5 bg-ink dark:bg-paper"}`} />
        </span>
        {pending ? "Saving…" : active ? "Published" : "Unpublished"}
      </button>
      {state?.formError ? (
        <p role="alert" className="mt-1 text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
    </form>
  );
}

export function ProgramBoard({
  programs,
  products,
  organisations,
}: {
  programs: ProgramSummary[];
  products: { id: string; name: string }[];
  organisations: { id: string; name: string }[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const fieldId = useId();
  const [state, formAction, pending] = useActionState(submit, undefined);
  const [formKey, setFormKey] = useState(0);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [organisationLimit, setOrganisationLimit] = useState(DEFAULT_LINKED_ORGANISATION_LIMIT);

  function openDialog() {
    setFormKey((value) => value + 1);
    setStart("");
    setEnd("");
    setOrganisationLimit(DEFAULT_LINKED_ORGANISATION_LIMIT);
    dialogRef.current?.showModal();
    titleRef.current?.focus();
  }

  async function submit(previous: OrganisationFormState | undefined, formData: FormData) {
    return createProgramAction(previous, formData);
  }

  return (
    <section className="flex flex-1 flex-col border border-ink/20 p-4 sm:p-6 dark:border-paper/20">
      {programs.length === 0 ? (
        <p className="text-sm text-ink/70 dark:text-paper/70">No programs yet.</p>
      ) : (
        <ul className="grid max-w-5xl grid-cols-1 gap-6 sm:grid-cols-2">
          {programs.map((program) => (
            <li key={program.id}>
              <article className="flex h-full flex-col gap-4 border-2 border-moss-700 px-5 py-5 dark:border-moss-500">
                <h2 className="text-lg font-medium">{program.name}</h2>
                <div className="flex flex-col gap-1 text-sm text-ink/70 dark:text-paper/70">
                  <p>
                    Duration of the Program: {program.durationLabel}
                  </p>
                  <p>Starts from {program.startLabel}</p>
                  <p>Ends at {program.endLabel}</p>
                </div>
                <ProgramActiveToggle programId={program.id} programName={program.name} active={program.active} />
                <div className="mt-auto flex justify-end gap-2">
                  <Link
                    href={`/superadmin/programs/${program.id}/analysis`}
                    className={`inline-flex h-9 items-center justify-center border border-ink/20 px-3 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
                  >
                    Analysis
                  </Link>
                  <Link
                    href={`/superadmin/programs/${program.id}`}
                    className={`inline-flex h-9 items-center justify-center border border-ink/20 px-3 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
                  >
                    Configure
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex justify-end pt-6">
        <button
          type="button"
          onClick={openDialog}
          className={`inline-flex h-11 items-center justify-center border border-ink/40 px-4 text-sm font-medium dark:border-paper/40 ${buttonCorners} ${focusRing}`}
        >
          Create Program
        </button>
      </div>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 sm:p-8 dark:border-paper/15 dark:bg-ink dark:text-paper"
      >
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className={`text-xl font-semibold ${focusRing}`}>
          Create a Program
        </h2>
        <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">Choose the start and end dates. Duration is calculated from those dates.</p>
        <form key={formKey} ref={formRef} action={formAction} className="mt-6 flex flex-col gap-5" aria-label="Create a Program">
          <TextField id={`${fieldId}-name`} name="name" label="Program Name" required autoComplete="off" errors={state?.fieldErrors?.name} />
          <div className="grid grid-cols-3 gap-4">
            <TextField
              id={`${fieldId}-start`}
              name="startsOn"
              type="date"
              label="Program start date"
              required
              value={start}
              onChange={setStart}
              errors={state?.fieldErrors?.startsOn}
            />
            <TextField
              id={`${fieldId}-end`}
              name="endsOn"
              type="date"
              label="Program end date"
              required
              value={end}
              onChange={setEnd}
              errors={state?.fieldErrors?.endsOn}
            />
            <CalculatedMonths start={start} end={end} />
          </div>
          <ProductChoices products={products} errors={state?.fieldErrors?.productIds} />
          <OrganisationChoices
            organisations={organisations}
            limit={organisationLimit}
            onLimitChange={setOrganisationLimit}
            errors={state?.fieldErrors?.organisationIds}
          />
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <SubmitButton pending={pending} pendingLabel="Creating…">
              Create a Program
            </SubmitButton>
            <button
              type="button"
              className={`inline-flex h-11 items-center justify-center border border-ink/20 px-5 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
              onClick={() => dialogRef.current?.close()}
            >
              Close
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
