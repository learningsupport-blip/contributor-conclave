"use client";

import Link from "next/link";
import { useState } from "react";

import { NameSearch } from "@/components/superadmin/name-search";
import { DataTable } from "@/components/ui/data-table";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { contributionStatsLabel } from "@/lib/superadmin/contribution-stats";
import { directoryMatches } from "@/lib/superadmin/directory-search";
import type { MentorProgramPullRequestSummary } from "@/lib/superadmin/raised-pull-requests";

const quietLink = `inline-flex h-9 items-center justify-center border border-ink/20 px-3 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`;

export function MentorPullRequestSummaryTable({
  programId,
  mentors,
}: {
  programId: string;
  mentors: MentorProgramPullRequestSummary[];
}) {
  const [query, setQuery] = useState("");
  const visible = mentors.filter((mentor) => directoryMatches(query, [mentor.mentorName]));
  const searching = query.trim().length > 0;

  return (
    <div className="flex flex-col gap-4">
      <NameSearch value={query} onChange={setQuery} label="Search mentors" placeholder="Search mentors" />
      <DataTable
      caption="Mentor pull request summaries"
      emptyTitle={searching ? "No matching mentors" : "No pull requests"}
      emptyDescription={
        searching
          ? "Try a different name."
          : "Mentors who submit Pre Month Prep or raised pull requests for this program appear here."
      }
      columns={[
        { key: "mentor", header: "Mentor Name" },
        { key: "program", header: "Program Enrolled" },
        { key: "stats", header: "Contribution Stats" },
        { key: "action", header: "Action" },
      ]}
      rows={visible.map((mentor) => ({
        id: mentor.mentorUserId,
        mentor: mentor.mentorName,
        program: (
          <span className="inline-flex border border-ink/15 px-2.5 py-1 text-sm dark:border-paper/20">{mentor.programName}</span>
        ),
        stats: (
          <span className="inline-flex border border-ink/15 px-2.5 py-1 text-sm tabular-nums dark:border-paper/20">
            {contributionStatsLabel(mentor)}
          </span>
        ),
        action: (
          <Link href={`/superadmin/pull-requests/${programId}/mentors/${mentor.mentorUserId}`} className={quietLink}>
            View Details
          </Link>
        ),
      }))}
      />
    </div>
  );
}
