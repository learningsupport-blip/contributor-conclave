"use client";

import { useRef, useState } from "react";

import { RaisedPullRequestScoreDialog } from "@/components/superadmin/raised-pull-request-score-dialog";
import { DataTable } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/status-badge";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { activityPage } from "@/lib/student/activity-page";
import type { SuperadminRaisedPullRequest } from "@/lib/superadmin/raised-pull-requests";

const quietButton = `inline-flex h-9 items-center justify-center border border-ink/20 px-3 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`;
const ORGANISATION_PAGE_SIZE = 4;

const statusTone = {
  Draft: "pending",
  Open: "pending",
  Merged: "approved",
  Closed: "closed",
} as const;

export function RaisedPullRequestTable({
  submissions,
  mode = "full",
}: {
  submissions: SuperadminRaisedPullRequest[];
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
          mentor: submission.mentorName,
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
        caption={mode === "organisation" ? "Organisation pull requests" : "Mentor raised pull requests"}
        emptyTitle="No pull requests"
        emptyDescription={
          mode === "organisation"
            ? "No pull requests for this organisation in the program."
            : "Pre Month Prep submissions and pull requests mentors raise for this program appear here for scoring."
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
                { key: "mentor", header: "Mentor" },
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
      <RaisedPullRequestScoreDialog submission={selected} dialogRef={dialogRef} />
    </>
  );
}
