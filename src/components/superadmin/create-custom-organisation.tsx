"use client";

import { useActionState, useId, useRef } from "react";

import {
  createCustomOrganisationAction,
  deleteCustomOrganisationAction,
  updateCustomOrganisationAction,
  type OrganisationFormState,
} from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { TextField } from "@/components/ui/text-field";
import { buttonCorners, focusRing } from "@/components/ui/styles";

const dialogClass =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 sm:p-8 dark:border-paper/15 dark:bg-ink dark:text-paper";

export function CreateCustomOrganisation() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const fieldId = useId();
  const [state, action, pending] = useActionState(submit, undefined);

  async function submit(previous: OrganisationFormState | undefined, formData: FormData) {
    const result = await createCustomOrganisationAction(previous, formData);
    if (result.created) {
      formRef.current?.reset();
      dialogRef.current?.close();
    }
    return result;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          dialogRef.current?.showModal();
          titleRef.current?.focus();
        }}
        className={`inline-flex h-10 items-center justify-center border border-ink bg-ink px-4 text-sm font-medium text-paper dark:border-paper dark:bg-paper dark:text-ink ${buttonCorners} ${focusRing}`}
      >
        Create a Custom Organisation
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId} className={dialogClass}>
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className={`text-xl font-semibold ${focusRing}`}>
          Create a Custom Organisation
        </h2>
        <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">
          The organisation appears with the other resource cards. Approve it before linking it to a program.
        </p>
        <form ref={formRef} action={action} className="mt-6 flex flex-col gap-5" aria-label="Create a Custom Organisation">
          <TextField id={`${fieldId}-name`} name="name" label="Organisation Name" required errors={state?.fieldErrors?.name} />
          <TextField
            id={`${fieldId}-repository`}
            name="repositoryUrl"
            label="Organisation GitHub link"
            type="url"
            required
            errors={state?.fieldErrors?.repositoryUrl}
          />
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <SubmitButton pending={pending} pendingLabel="Creating…">
              Create
            </SubmitButton>
            <button
              type="button"
              className={`inline-flex h-11 items-center justify-center border border-ink/20 px-5 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
              onClick={() => dialogRef.current?.close()}
            >
              Cancel
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

const quietButton = `inline-flex h-10 items-center justify-center border border-ink/20 px-4 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`;

export function CustomOrganisationControls({
  id,
  name,
  repositoryUrl,
}: {
  id: string;
  name: string;
  repositoryUrl: string;
}) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <EditCustomOrganisation id={id} name={name} repositoryUrl={repositoryUrl} />
      <DeleteCustomOrganisation id={id} name={name} />
    </div>
  );
}

function EditCustomOrganisation({ id, name, repositoryUrl }: { id: string; name: string; repositoryUrl: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const fieldId = useId();
  const [state, action, pending] = useActionState(submit, undefined);

  async function submit(previous: OrganisationFormState | undefined, formData: FormData) {
    const result = await updateCustomOrganisationAction(previous, formData);
    if (result.saved) {
      dialogRef.current?.close();
    }
    return result;
  }

  return (
    <>
      <button
        type="button"
        className={quietButton}
        aria-label={`Edit ${name}`}
        onClick={() => {
          dialogRef.current?.showModal();
          titleRef.current?.focus();
        }}
      >
        Edit
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId} className={dialogClass}>
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className={`text-xl font-semibold ${focusRing}`}>
          Edit organisation
        </h2>
        <form key={`${id}:${name}:${repositoryUrl}`} action={action} className="mt-6 flex flex-col gap-5" aria-label={`Edit ${name}`}>
          <input type="hidden" name="organisationId" value={id} />
          <TextField
            id={`${fieldId}-name`}
            name="name"
            label="Organisation Name"
            required
            defaultValue={name}
            errors={state?.fieldErrors?.name}
          />
          <TextField
            id={`${fieldId}-repository`}
            name="repositoryUrl"
            label="Organisation GitHub link"
            type="url"
            required
            defaultValue={repositoryUrl}
            errors={state?.fieldErrors?.repositoryUrl}
          />
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <SubmitButton pending={pending} pendingLabel="Saving…">
              Save
            </SubmitButton>
            <button type="button" className={quietButton} onClick={() => dialogRef.current?.close()}>
              Cancel
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

function DeleteCustomOrganisation({ id, name }: { id: string; name: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const [state, action, pending] = useActionState(submit, undefined);

  async function submit(previous: OrganisationFormState | undefined, formData: FormData) {
    const result = await deleteCustomOrganisationAction(previous, formData);
    if (result.saved) {
      dialogRef.current?.close();
    }
    return result;
  }

  return (
    <>
      <button
        type="button"
        className={quietButton}
        aria-label={`Delete ${name}`}
        onClick={() => {
          dialogRef.current?.showModal();
          titleRef.current?.focus();
        }}
      >
        Delete
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId} className={dialogClass}>
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className={`text-xl font-semibold ${focusRing}`}>
          Delete organisation
        </h2>
        <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">
          Delete {name}? It is removed from Resource Management and from any program it is linked to.
        </p>
        <form action={action} className="mt-6 flex flex-col gap-4">
          <input type="hidden" name="organisationId" value={id} />
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <SubmitButton pending={pending} pendingLabel="Deleting…">
              Delete
            </SubmitButton>
            <button type="button" className={quietButton} onClick={() => dialogRef.current?.close()}>
              Cancel
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
