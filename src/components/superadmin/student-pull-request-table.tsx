"use client";

import { useActionState, useId, useRef, useState, type RefObject } from "react";

import { scoreStudentPullRequestAction, type OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { DataTable } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextareaField } from "@/components/ui/textarea-field";
import { buttonCorners, controlClass, focusRing } from "@/components/ui/styles";
import { SCORE_METRICS, type ScoreMetricKey } from "@/lib/mentor/raised-pull-request-score";
import { activityPage } from "@/lib/student/activity-page";
import type { StudentProgramPullRequest } from "@/lib/superadmin/student-pull-requests";

const quietButton = `inline-flex h-9 items-center justify-center border border-ink/20 px-3 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`;
const ORGANISATION_PAGE_SIZE = 3;

const statusTone = {
  Draft: "pending",
  Open: "pending",
  Merged: "approved",
  Closed: "closed",
} as const;

export function StudentPullRequestTable({
  submissions,
  mode = "full",
}: {
  submissions: StudentProgramPullRequest[];
  mode?: "full" | "organisation";
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const selected = submissions.find((submission) => submission.id === selectedId) ?? null;
  const listed = mode === "organisation" ? activityPage(submissions, page, ORGANISATION_PAGE_SIZE) : { page: 1, pages: 1, total: submissions.length, items: submissions };
  const serialOffset = (listed.page - 1) * ORGANISATION_PAGE_SIZE;

  function openScore(id: string) {
    setSelectedId(id);
    dialogRef.current?.showModal();
  }

  const rows =
    mode === "organisation"
      ? listed.items.map((submission, index) => ({
          id: submission.id,
          serial: String(serialOffset + index + 1),
          pull: (
            <a href={submission.url} target="_blank" rel="noreferrer" className={`font-medium underline underline-offset-4 ${focusRing}`}>
              {submission.title}
            </a>
          ),
          status: <StatusBadge tone={statusTone[submission.status]}>{submission.status}</StatusBadge>,
          score: submission.overall ? `${submission.overall} / 10` : "Not scored",
          action: (
            <button type="button" className={quietButton} onClick={() => openScore(submission.id)}>
              Score
            </button>
          ),
        }))
      : listed.items.map((submission) => ({
          id: submission.id,
          student: submission.studentName,
          organisation: submission.organisationName,
          pull: submission.title,
          status: <StatusBadge tone={statusTone[submission.status]}>{submission.status}</StatusBadge>,
          score: submission.overall ? `${submission.overall} / 10` : "Not scored",
          action: (
            <button type="button" className={quietButton} onClick={() => openScore(submission.id)}>
              Score
            </button>
          ),
        }));

  return (
    <>
      <DataTable
        caption={mode === "organisation" ? "Organisation pull requests" : "Student pull requests"}
        emptyTitle="No pull requests"
        emptyDescription={
          mode === "organisation"
            ? "No pull requests for this organisation in the program."
            : "Pre Month Prep submissions and pull requests students raise for this program appear here for scoring."
        }
        columns={
          mode === "organisation"
            ? [
                { key: "serial", header: "S No" },
                { key: "pull", header: "PR link" },
                { key: "status", header: "Status" },
                { key: "score", header: "Score" },
                { key: "action", header: "Action" },
              ]
            : [
                { key: "student", header: "Student" },
                { key: "organisation", header: "Organisation" },
                { key: "pull", header: "Pull request" },
                { key: "status", header: "GitHub status" },
                { key: "score", header: "Score" },
                { key: "action", header: "Action" },
              ]
        }
        rows={rows}
      />
      {listed.pages > 1 ? (
        <nav aria-label="Pull request pages" className="mt-4 flex flex-wrap items-center justify-end gap-3 text-sm">
          <button
            type="button"
            disabled={listed.page <= 1}
            onClick={() => setPage(listed.page - 1)}
            className={`underline underline-offset-4 disabled:text-ink/70 disabled:no-underline disabled:opacity-100 dark:disabled:text-paper/70 ${focusRing}`}
          >
            Previous
          </button>
          <p>
            Page {listed.page} of {listed.pages}
          </p>
          <button
            type="button"
            disabled={listed.page >= listed.pages}
            onClick={() => setPage(listed.page + 1)}
            className={`underline underline-offset-4 disabled:text-ink/70 disabled:no-underline disabled:opacity-100 dark:disabled:text-paper/70 ${focusRing}`}
          >
            Next
          </button>
        </nav>
      ) : null}
      <StudentPullRequestScoreDialog submission={selected} dialogRef={dialogRef} />
    </>
  );
}

function StudentPullRequestScoreDialog({
  submission,
  dialogRef,
}: {
  submission: StudentProgramPullRequest | null;
  dialogRef: RefObject<HTMLDialogElement | null>;
}) {
  const titleId = useId();
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 sm:p-8 dark:border-paper/15 dark:bg-ink dark:text-paper"
    >
      {submission ? (
        <ScoreForm key={submission.id} submission={submission} headingId={titleId} onClose={() => dialogRef.current?.close()} />
      ) : (
        <h2 id={titleId} className="text-xl font-semibold">
          Score pull request
        </h2>
      )}
    </dialog>
  );
}

function ScoreForm({
  submission,
  headingId,
  onClose,
}: {
  submission: StudentProgramPullRequest;
  headingId: string;
  onClose: () => void;
}) {
  const [scores, setScores] = useState<Record<ScoreMetricKey, string>>({
    clarity: submission.clarity === null ? "" : String(submission.clarity),
    scope: submission.scope === null ? "" : String(submission.scope),
    evidence: submission.evidence === null ? "" : String(submission.evidence),
    outcome: submission.outcome === null ? "" : String(submission.outcome),
  });
  const [state, action, pending] = useActionState(saveScore, undefined);

  async function saveScore(previous: OrganisationFormState | undefined, formData: FormData) {
    const result = await scoreStudentPullRequestAction(previous, formData);
    if (result.saved) {
      onClose();
    }
    return result;
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <div>
        <h2 id={headingId} className="text-2xl font-semibold tracking-tight">
          Score pull request
        </h2>
        <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">
          {submission.studentName} · {submission.organisationName}
        </p>
        <a href={submission.url} target="_blank" rel="noreferrer" className={`mt-2 inline-block font-medium underline underline-offset-4 ${focusRing}`}>
          {submission.title}
        </a>
      </div>
      <input type="hidden" name="pullRequestId" value={submission.id} />
      {SCORE_METRICS.map((metric) => (
        <div key={metric.key} className="flex flex-col gap-1">
          <label htmlFor={`${submission.id}-${metric.key}`} className="text-sm font-medium">
            {metric.label}
          </label>
          <p id={`${submission.id}-${metric.key}-hint`} className="text-sm text-ink/70 dark:text-paper/70">
            {metric.hint}
          </p>
          <input
            id={`${submission.id}-${metric.key}`}
            name={metric.key}
            type="number"
            min={0}
            max={10}
            step={1}
            required
            value={scores[metric.key]}
            onChange={(event) => setScores((current) => ({ ...current, [metric.key]: event.target.value }))}
            aria-describedby={`${submission.id}-${metric.key}-hint`}
            className={controlClass}
          />
        </div>
      ))}
      <TextareaField id={`${submission.id}-note`} name="note" label="Note" maxLength={500} defaultValue={submission.note} />
      {state?.formError ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.formError}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <SubmitButton pending={pending} pendingLabel="Saving…">
          Save score
        </SubmitButton>
        <button type="button" className={quietButton} onClick={onClose}>
          Close
        </button>
      </div>
    </form>
  );
}
