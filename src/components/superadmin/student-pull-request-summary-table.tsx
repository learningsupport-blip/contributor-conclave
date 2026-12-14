"use client";

import Link from "next/link";
import { useState } from "react";

import { NameSearch } from "@/components/superadmin/name-search";
import { DataTable } from "@/components/ui/data-table";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { contributionStatsLabel } from "@/lib/superadmin/contribution-stats";
import { directoryMatches } from "@/lib/superadmin/directory-search";
import type { StudentProgramPullRequestSummary } from "@/lib/superadmin/student-pull-requests";

const quietLink = `inline-flex h-9 items-center justify-center border border-ink/20 px-3 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`;

export function StudentPullRequestSummaryTable({
  programId,
  students,
}: {
  programId: string;
  students: StudentProgramPullRequestSummary[];
}) {
  const [query, setQuery] = useState("");
  const visible = students.filter((student) => directoryMatches(query, [student.studentName]));
  const searching = query.trim().length > 0;

  return (
    <div className="flex flex-col gap-4">
      <NameSearch value={query} onChange={setQuery} label="Search students" placeholder="Search students" />
      <DataTable
      caption="Student pull request summaries"
      emptyTitle={searching ? "No matching students" : "No pull requests"}
      emptyDescription={
        searching
          ? "Try a different name."
          : "Students who submit Pre Month Prep or sprint pull requests for this program appear here."
      }
      columns={[
        { key: "student", header: "Student Name" },
        { key: "program", header: "Program Enrolled" },
        { key: "campus", header: "Campus Name" },
        { key: "stats", header: "Contribution Stats" },
        { key: "action", header: "Action" },
      ]}
      rows={visible.map((student) => ({
        id: student.studentUserId,
        student: student.studentName,
        program: (
          <span className="inline-flex border border-ink/15 px-2.5 py-1 text-sm dark:border-paper/20">{student.programName}</span>
        ),
        campus: student.campusName || "—",
        stats: (
          <span className="inline-flex border border-ink/15 px-2.5 py-1 text-sm tabular-nums dark:border-paper/20">
            {contributionStatsLabel(student)}
          </span>
        ),
        action: (
          <Link href={`/superadmin/pull-requests/${programId}/students/${student.studentUserId}`} className={quietLink}>
            View Details
          </Link>
        ),
      }))}
      />
    </div>
  );
}
