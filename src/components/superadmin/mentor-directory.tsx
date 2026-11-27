"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";

import { approveMentorAction, deleteMentorAction, setMentorActiveAction } from "@/app/actions/superadmin";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import type { ManagedMentor } from "@/lib/superadmin/mentor-model";

const solidButton = `inline-flex h-10 items-center justify-center bg-zinc-950 px-4 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 ${buttonCorners} ${focusRing}`;
const quietButton = `inline-flex h-10 items-center justify-center border border-ink/20 px-4 text-sm font-medium disabled:opacity-60 dark:border-paper/20 ${buttonCorners} ${focusRing}`;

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
  confirmMessage,
}: {
  action: (state: { formError?: string } | undefined, formData: FormData) => Promise<{ formError?: string }>;
  userId: string;
  label: string;
  name?: string;
  value?: string;
  quiet?: boolean;
  disabled?: boolean;
  title?: string;
  confirmMessage?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (confirmMessage && !window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
    >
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = mentors.find((mentor) => mentor.id === selectedId) ?? null;

  function openDetails(mentor: ManagedMentor) {
    setSelectedId(mentor.id);
    dialogRef.current?.showModal();
  }

  if (mentors.length === 0) {
    return <p className="text-sm text-ink/70 dark:text-paper/70">No mentors have registered yet.</p>;
  }

  return (
    <>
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
                <td className="px-3 py-3">{mentor.employeeId}</td>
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
      <dialog
        ref={dialogRef}
        className="fixed top-1/2 left-1/2 max-h-[calc(100dvh-4rem)] w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/40 dark:border-paper/15 dark:bg-ink dark:text-paper"
      >
        {selected ? (
          <>
            <h2 className="text-lg font-medium">
              {selected.firstName} {selected.lastName}
            </h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <Detail label="Email" value={selected.email} />
              <Detail label="Employee ID" value={selected.employeeId} />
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
              <MentorAction
                action={deleteMentorAction}
                userId={selected.id}
                label="Delete"
                quiet
                disabled={selected.active}
                title={selected.active ? "Disable this mentor before deleting." : undefined}
                confirmMessage={`Delete ${selected.firstName} ${selected.lastName}? This cannot be undone.`}
              />
              <form method="dialog">
                <button type="submit" className={quietButton}>
                  Close
                </button>
              </form>
            </div>
          </>
        ) : null}
      </dialog>
    </>
  );
}
