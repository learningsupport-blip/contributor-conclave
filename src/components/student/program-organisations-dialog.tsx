"use client";

import { useEffect, useId, useRef } from "react";

import { buttonCorners, focusRing } from "@/components/ui/styles";
import type { LinkedOrganisation } from "@/lib/student/program-organisations";

const dialogClass =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 sm:p-8 dark:border-paper/15 dark:bg-ink dark:text-paper";

export function ProgramOrganisationsDialog({ organisations }: { organisations: LinkedOrganisation[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  function open() {
    dialogRef.current?.showModal();
    titleRef.current?.focus();
  }

  useEffect(() => {
    if (organisations.length > 0) {
      dialogRef.current?.showModal();
      titleRef.current?.focus();
    }
  }, [organisations.length]);

  if (organisations.length === 0) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        className={`inline-flex h-11 w-fit items-center border border-ink/25 px-4 text-sm font-medium dark:border-paper/30 ${buttonCorners} ${focusRing}`}
      >
        Approved organisations
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId} className={dialogClass}>
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className={`text-xl font-semibold ${focusRing}`}>
          Approved organisations
        </h2>
        <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">
          These organisations are approved in Resource Management and linked to your program. Submit pull requests only to these organisations.
        </p>
        <ul className="mt-5 flex flex-col gap-3">
          {organisations.map((organisation) => (
            <li key={organisation.id} className="border border-ink/15 px-4 py-3 dark:border-paper/15">
              <p className="font-medium">{organisation.name}</p>
              <a href={organisation.repositoryUrl} className={`mt-1 inline-flex text-sm underline-offset-4 hover:underline ${focusRing}`}>
                {organisation.repositoryUrl}
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <button
            type="button"
            className={`inline-flex h-11 items-center bg-ink px-5 text-sm font-medium text-paper dark:bg-paper dark:text-ink ${buttonCorners} ${focusRing}`}
            onClick={() => dialogRef.current?.close()}
          >
            Close
          </button>
        </div>
      </dialog>
    </>
  );
}
