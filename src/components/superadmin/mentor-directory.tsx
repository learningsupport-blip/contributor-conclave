"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";

import { approveMentorAction, deleteMentorAction, setMentorActiveAction } from "@/app/actions/superadmin";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import type { ManagedMentor } from "@/lib/superadmin/mentor-model";

const solidButton = `inline-flex h-10 items-center justify-center bg-zinc-950 px-4 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 ${buttonCorners} ${focusRing}`;
const quietButton = `inline-flex h-10 items-center justify-center border border-ink/20 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/20 ${buttonCorners} ${focusRing}`;
const dialogClass =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 sm:p-8 dark:border-paper/15 dark:bg-ink dark:text-paper";

const approvalLabel = {
  PENDING: "Pending approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
} as const;

const registeredOn = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

function MentorAction({
  action,
  userId,
  label,
  name,
  value,
  quiet = false,
  disabled = false,
  title,
}: {
  action: (state: { formError?: string } | undefined, formData: FormData) => Promise<{ formError?: string }>;
  userId: string;
  label: string;
  name?: string;
  value?: string;
  quiet?: boolean;
  disabled?: boolean;
  title?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);

  return (
    <form action={formAction}>
      <input type="hidden" name="userId" value={userId} />
      {name && value ? <input type="hidden" name={name} value={value} /> : null}
      <button type="submit" disabled={disabled || pending} title={title} className={quiet ? quietButton : solidButton}>
        {pending ? "Please wait…" : label}
      </button>
      {state?.formError ? (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
    </form>
  );
}

function DeleteMentorConfirm({
  mentor,
  titleId,
  onClose,
}: {
  mentor: ManagedMentor;
  titleId: string;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState(deleteMentorAction, undefined);
  const name = `${mentor.firstName} ${mentor.lastName}`;
  const deleted = Boolean(state && !state.formError);

  return (
    <>
      <h2 id={titleId} className="text-xl font-semibold">
        {deleted ? "Mentor deleted" : "Delete mentor"}
      </h2>
      {deleted ? (
        <div className="mt-4 flex flex-col gap-4">
          <p className="text-sm text-moss-700 dark:text-moss-300">{name} was deleted.</p>
          <button type="button" className={quietButton} onClick={onClose}>
            Close
          </button>
        </div>
      ) : (
        <form action={action} className="mt-4 flex flex-col gap-4">
          <input type="hidden" name="userId" value={mentor.id} />
          <p>Are you sure you want to delete {name}?</p>
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={solidButton} disabled={pending}>
              {pending ? "Deleting…" : "Yes"}
            </button>
            <button type="button" className={quietButton} onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-ink/55 dark:text-paper/55">{label}</dt>
      <dd className="mt-1">{value}</dd>
    </div>
  );
}

export function MentorDirectory({ mentors }: { mentors: ManagedMentor[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const deleteRef = useRef<HTMLDialogElement>(null);
  const deleteTitleId = useId();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedMentor | null>(null);
  const selected = mentors.find((mentor) => mentor.id === selectedId) ?? null;

  function openDetails(mentor: ManagedMentor) {
    setSelectedId(mentor.id);
    dialogRef.current?.showModal();
  }

  function openDelete(mentor: ManagedMentor) {
    setDeleteTarget(mentor);
    dialogRef.current?.close();
  }

  useEffect(() => {
    if (!deleteTarget) {
      return;
    }
    const dialog = deleteRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, [deleteTarget]);

  return (
    <>
      {mentors.length === 0 ? (
        <p className="text-sm text-ink/70 dark:text-paper/70">No mentors have registered yet.</p>
      ) : (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-ink/20 dark:border-paper/20">
              <th scope="col" className="px-3 py-3 font-medium">Name</th>
              <th scope="col" className="px-3 py-3 font-medium">Email</th>
              <th scope="col" className="px-3 py-3 font-medium">Employee ID</th>
              <th scope="col" className="px-3 py-3 font-medium">Approval</th>
              <th scope="col" className="px-3 py-3 font-medium">Access</th>
              <th scope="col" className="px-3 py-3 font-medium">Program</th>
              <th scope="col" className="px-3 py-3 font-medium">Details</th>
            </tr>
          </thead>
          <tbody>
            {mentors.map((mentor) => (
              <tr key={mentor.id} className="border-b border-ink/10 dark:border-paper/10">
                <th scope="row" className="px-3 py-3 font-medium">
                  {mentor.firstName} {mentor.lastName}
                </th>
                <td className="px-3 py-3">{mentor.email}</td>
                <td className="px-3 py-3">{mentor.employeeId ?? "Not provided"}</td>
                <td className="px-3 py-3">{approvalLabel[mentor.approvalStatus]}</td>
                <td className="px-3 py-3">{mentor.active ? "Active" : "Disabled"}</td>
                <td className="px-3 py-3">
                  {mentor.programs.length === 0 ? (
                    "Not enrolled"
                  ) : (
                    <ul className="flex flex-col items-start gap-2">
                      {mentor.programs.map((program) => (
                        <li key={program.programId}>
                          <Link href={`/superadmin/mentors/${mentor.id}#${program.programId}`} className={quietButton}>
                            {program.programName}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="px-3 py-3">
                  <button type="button" className={quietButton} onClick={() => openDetails(mentor)}>
                    View details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      <dialog ref={dialogRef} className={dialogClass}>
        {selected ? (
          <>
            <h2 className="text-lg font-medium">
              {selected.firstName} {selected.lastName}
            </h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <Detail label="Email" value={selected.email} />
              <Detail label="Employee ID" value={selected.employeeId ?? "Not provided"} />
              <Detail label="GitHub username" value={selected.githubUsername ?? "Not linked"} />
              <Detail label="Approval" value={approvalLabel[selected.approvalStatus]} />
              <Detail label="Access" value={selected.active ? "Can sign in after approval" : "Disabled"} />
              <Detail label="Registered" value={registeredOn.format(new Date(selected.registeredAt))} />
            </dl>
            <div className="mt-6 flex flex-wrap gap-2">
              {selected.approvalStatus === "APPROVED" ? null : (
                <MentorAction action={approveMentorAction} userId={selected.id} label="Approve" />
              )}
              <MentorAction
                action={setMentorActiveAction}
                userId={selected.id}
                label={selected.active ? "Disable" : "Enable"}
                name="active"
                value={selected.active ? "false" : "true"}
                quiet
              />
              <button
                type="button"
                className={quietButton}
                disabled={selected.active}
                title={selected.active ? "Disable this mentor before deleting." : undefined}
                onClick={() => openDelete(selected)}
              >
                Delete
              </button>
              <form method="dialog">
                <button type="submit" className={quietButton}>
                  Close
                </button>
              </form>
            </div>
          </>
        ) : null}
      </dialog>
      <dialog
        ref={deleteRef}
        aria-labelledby={deleteTitleId}
        className={dialogClass}
        onClose={() => setDeleteTarget(null)}
      >
        {deleteTarget ? (
          <DeleteMentorConfirm
            key={deleteTarget.id}
            mentor={deleteTarget}
            titleId={deleteTitleId}
            onClose={() => deleteRef.current?.close()}
          />
        ) : null}
      </dialog>
    </>
  );
}
