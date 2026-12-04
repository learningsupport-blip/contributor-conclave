"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";

import {
  deleteStudentAction,
  setStudentAccessAction,
  type OrganisationFormState,
} from "@/app/actions/superadmin";
import { UserAccessForm } from "@/components/superadmin/user-controls";
import { SubmitButton } from "@/components/auth/submit-button";
import { DataTable } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/status-badge";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
import { accountLabel } from "@/lib/admin/labels";
import { directoryMatches } from "@/lib/superadmin/directory-search";

export type StudentRow = {
  id: string;
  name: string;
  email: string;
  university: string;
  batch: string;
  niatId: string | null;
  mobileNumber: string | null;
  githubUsername: string | null;
  productName: string | null;
  registeredAt: string;
  active: boolean;
};

const registeredOn = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

function shown(value: string | null, empty: string) {
  const text = value?.trim() ?? "";
  return text || empty;
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm font-medium">{label}</dt>
      <dd className="mt-1 text-ink/75 dark:text-paper/75">{value}</dd>
    </div>
  );
}

const quietButton = `inline-flex h-9 items-center justify-center border border-ink/20 px-3 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`;
const dialogClass =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 sm:p-8 dark:border-paper/15 dark:bg-ink dark:text-paper";

function ReactivateStudent({ userId, personName }: { userId: string; personName: string }) {
  const [state, action, pending] = useActionState(setStudentAccessAction, undefined);

  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="active" value="true" />
      <button type="submit" className={quietButton} disabled={pending} aria-label={`Reactivate ${personName}`}>
        {pending ? "Reactivating…" : "Reactivate"}
      </button>
      {state?.formError ? (
        <p role="alert" className="mt-1 text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
    </form>
  );
}

export function StudentTable({ students }: { students: StudentRow[] }) {
  const deleteRef = useRef<HTMLDialogElement>(null);
  const detailRef = useRef<HTMLDialogElement>(null);
  const deleteTitleId = useId();
  const detailTitleId = useId();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteState, deleteAction, deletePending] = useActionState(saveDelete, undefined);
  const selected = students.find((student) => student.id === selectedId) ?? null;
  const detail = students.find((student) => student.id === detailId) ?? null;
  const visible = students.filter((student) =>
    directoryMatches(query, [student.name, student.email, student.university, student.batch, student.productName ?? "", student.githubUsername ?? ""]),
  );

  async function saveDelete(previous: OrganisationFormState | undefined, formData: FormData) {
    const result = await deleteStudentAction(previous, formData);
    if (result.saved) {
      deleteRef.current?.close();
    }
    return result;
  }

  function openDetails(student: StudentRow) {
    setDetailId(student.id);
    detailRef.current?.showModal();
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 tabIndex={-1} className={`text-3xl font-semibold tracking-tight ${focusRing}`}>
          Student Management
        </h1>
        <label className={`flex h-11 w-72 max-w-full items-center gap-2 px-3 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-moss-700 dark:focus-within:outline-moss-300 ${controlClass}`}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="11" cy="11" r="6" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            placeholder="Search students"
            aria-label="Search students"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            className="h-full min-w-0 flex-1 appearance-none bg-transparent outline-none"
          />
        </label>
      </div>
      <DataTable
        caption="Students"
        emptyTitle={query.trim() ? "No matching students" : "No students"}
        emptyDescription={query.trim() ? "Try a different name, email, or university." : "Student accounts appear here after registration."}
        columns={[
          { key: "name", header: "Name" },
          { key: "email", header: "Email" },
          { key: "university", header: "University" },
          { key: "batch", header: "Batch" },
          { key: "status", header: "Status" },
          { key: "action", header: "Action" },
        ]}
        rows={visible.map((student) => {
          const status = accountLabel(student.active ? null : new Date());
          return {
            id: student.id,
            name: (
              <button type="button" className={`text-left font-medium underline underline-offset-4 ${focusRing}`} onClick={() => openDetails(student)}>
                {student.name}
              </button>
            ),
            email: student.email,
            university: student.university,
            batch: student.batch,
            status: <StatusBadge tone={status.tone}>{status.label}</StatusBadge>,
            action: (
              <div className="flex flex-wrap gap-2">
                <Link href={`/superadmin/students/${student.id}`} className={quietButton}>
                  Program
                </Link>
                {student.active ? null : <ReactivateStudent userId={student.id} personName={student.name} />}
                <button
                  type="button"
                  className={quietButton}
                  onClick={() => {
                    setSelectedId(student.id);
                    deleteRef.current?.showModal();
                  }}
                >
                  Delete
                </button>
              </div>
            ),
          };
        })}
      />
      <dialog
        ref={detailRef}
        aria-labelledby={detailTitleId}
        className={dialogClass}
        onClose={() => setDetailId(null)}
      >
        {detail ? (
          <>
            <h2 id={detailTitleId} className="text-xl font-semibold">
              {detail.name}
            </h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <Detail label="Email" value={detail.email} />
              <Detail label="University" value={shown(detail.university, "Not provided")} />
              <Detail label="Batch" value={shown(detail.batch, "Not provided")} />
              <Detail label="Product" value={shown(detail.productName, "Not chosen")} />
              <Detail label="NIAT ID" value={shown(detail.niatId, "Not provided")} />
              <Detail label="Mobile" value={shown(detail.mobileNumber, "Not provided")} />
              <Detail label="GitHub username" value={shown(detail.githubUsername, "Not linked")} />
              <Detail label="Status" value={detail.active ? "Active" : "Deactivated"} />
              <Detail label="Registered" value={registeredOn.format(new Date(detail.registeredAt))} />
            </dl>
            <button type="button" className={`mt-6 ${quietButton}`} onClick={() => detailRef.current?.close()}>
              Close
            </button>
          </>
        ) : null}
      </dialog>
      <dialog ref={deleteRef} aria-labelledby={deleteTitleId} className={dialogClass}>
        <h2 id={deleteTitleId} className="text-xl font-semibold">
          Delete student
        </h2>
        {selected ? (
          selected.active ? (
            <div className="mt-4 flex flex-col gap-4">
              <p>Deactivate {selected.name} before deleting this account.</p>
              <div className="flex flex-wrap items-start gap-3">
                <UserAccessForm userId={selected.id} personName={selected.name} active action={setStudentAccessAction} />
                <button type="button" className={quietButton} onClick={() => deleteRef.current?.close()}>
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form action={deleteAction} className="mt-4 flex flex-col gap-4">
              <input type="hidden" name="userId" value={selected.id} />
              <p>
                Delete {selected.name}? This removes the student and their records from the application. This cannot be undone.
              </p>
              {deleteState?.formError ? (
                <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                  {deleteState.formError}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-3">
                <SubmitButton pending={deletePending} pendingLabel="Deleting…">
                  Delete student
                </SubmitButton>
                <button type="button" className={quietButton} onClick={() => deleteRef.current?.close()}>
                  Cancel
                </button>
              </div>
            </form>
          )
        ) : null}
      </dialog>
    </>
  );
}
