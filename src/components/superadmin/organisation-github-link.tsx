"use client";

import { useActionState, useId, useRef, useState } from "react";

import { setOrganisationGithubUrlAction, type OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { TextField } from "@/components/ui/text-field";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";

const dialogClass =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 sm:p-8 dark:border-paper/15 dark:bg-ink dark:text-paper";

const quietButton = `inline-flex h-11 items-center justify-center border border-ink/20 px-5 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`;

function GithubMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-5" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function OrganisationGithubLink({
  id,
  name,
  repositoryUrl,
  umbrella = false,
  githubLinks = [],
  otherLinks = [],
}: {
  id?: string | null;
  name: string;
  repositoryUrl: string;
  umbrella?: boolean;
  githubLinks?: string[];
  otherLinks?: string[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const fieldId = useId();
  const [umbrellaOn, setUmbrellaOn] = useState(umbrella);
  const [links, setLinks] = useState(githubLinks);
  const [others, setOthers] = useState(otherLinks);
  const [state, action, pending] = useActionState(submit, undefined);

  async function submit(previous: OrganisationFormState | undefined, formData: FormData) {
    const result = await setOrganisationGithubUrlAction(previous, formData);
    if (result.saved) {
      dialogRef.current?.close();
    }
    return result;
  }

  return (
    <>
      <button
        type="button"
        className={`inline-flex size-10 items-center justify-center border border-ink/20 bg-paper text-ink dark:border-paper/25 dark:bg-ink dark:text-paper ${buttonCorners} ${focusRing}`}
        aria-label={`GitHub link for ${name}`}
        onClick={() => {
          dialogRef.current?.showModal();
          titleRef.current?.focus();
        }}
      >
        <GithubMark />
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId} className={dialogClass}>
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className={`text-xl font-semibold ${focusRing}`}>
          GitHub link
        </h2>
        <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">
          Pull requests are accepted when their GitHub account matches this link for {name}. An umbrella organisation also accepts each sub organisation listed below. An other link accepts pull requests under that address, such as https://git.owaspblt.org/BLT/pull/341.
        </p>
        {id ? (
          <form key={`${id}:${repositoryUrl}`} action={action} className="mt-6 flex flex-col gap-5" aria-label={`GitHub link for ${name}`}>
            <input type="hidden" name="organisationId" value={id} />
            <TextField
              id={`${fieldId}-repository`}
              name="repositoryUrl"
              label="GitHub URL"
              type="url"
              required
              defaultValue={repositoryUrl}
              errors={state?.fieldErrors?.repositoryUrl}
            />
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                name="umbrella"
                value="true"
                checked={umbrellaOn}
                className={`size-4 ${focusRing}`}
                onChange={(event) => setUmbrellaOn(event.target.checked)}
              />
              Umbrella organisation
            </label>
            {umbrellaOn ? (
              <fieldset className="flex flex-col gap-3">
                <legend className="text-sm font-medium">Sub organisation GitHub links</legend>
                {links.map((link, index) => (
                  <div key={`${fieldId}-link-${index}`} className="flex items-center gap-2">
                    <input
                      name="githubLink"
                      type="url"
                      value={link}
                      aria-label={`Sub organisation GitHub link ${index + 1}`}
                      className={`min-w-0 flex-1 ${controlClass}`}
                      onChange={(event) => setLinks(links.map((current, currentIndex) => (currentIndex === index ? event.target.value : current)))}
                    />
                    <button
                      type="button"
                      className={quietButton}
                      onClick={() => setLinks(links.filter((_, currentIndex) => currentIndex !== index))}
                    >
                      Remove
                    </button>
                  </div>
                ))}
                {state?.fieldErrors?.githubLink?.map((message) => (
                  <p key={message} role="alert" className="text-sm text-red-700 dark:text-red-400">
                    {message}
                  </p>
                ))}
                <button
                  type="button"
                  className={`${quietButton} self-start`}
                  disabled={links.length >= 20}
                  onClick={() => setLinks([...links, ""])}
                >
                  Add GitHub link
                </button>
              </fieldset>
            ) : null}
            <fieldset className="flex flex-col gap-3">
              <legend className="text-sm font-medium">Other links</legend>
              <p className="text-sm text-ink/70 dark:text-paper/70">
                Add a repository address from another Git host. A pull request is accepted when its address starts with that link.
              </p>
              {others.map((link, index) => (
                <div key={`${fieldId}-other-${index}`} className="flex items-center gap-2">
                  <input
                    name="otherLink"
                    type="url"
                    value={link}
                    aria-label={`Other link ${index + 1}`}
                    placeholder="https://git.example.org/BLT"
                    className={`min-w-0 flex-1 ${controlClass}`}
                    onChange={(event) => setOthers(others.map((current, currentIndex) => (currentIndex === index ? event.target.value : current)))}
                  />
                  <button
                    type="button"
                    className={quietButton}
                    onClick={() => setOthers(others.filter((_, currentIndex) => currentIndex !== index))}
                  >
                    Remove
                  </button>
                </div>
              ))}
              {state?.fieldErrors?.otherLink?.map((message) => (
                <p key={message} role="alert" className="text-sm text-red-700 dark:text-red-400">
                  {message}
                </p>
              ))}
              <button
                type="button"
                className={`${quietButton} self-start`}
                disabled={others.length >= 20}
                onClick={() => setOthers([...others, ""])}
              >
                Add other link
              </button>
            </fieldset>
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
        ) : (
          <div className="mt-6 flex flex-col gap-4">
            <p className="text-sm break-words">{repositoryUrl || "No GitHub link is stored yet."}</p>
            <p className="text-sm text-ink/70 dark:text-paper/70">Approve this organisation before saving a GitHub link.</p>
            <div>
              <button type="button" className={quietButton} onClick={() => dialogRef.current?.close()}>
                Close
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
