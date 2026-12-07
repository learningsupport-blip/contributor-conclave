import Link from "next/link";

import { DataTable } from "@/components/ui/data-table";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import {
  contributionStatsLabel,
  type StudentProgramPullRequestSummary,
} from "@/lib/superadmin/student-pull-requests";

const quietLink = `inline-flex h-9 items-center justify-center border border-ink/20 px-3 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`;

export function StudentPullRequestSummaryTable({
  programId,
  students,
}: {
  programId: string;
  students: StudentProgramPullRequestSummary[];
}) {
  return (
    <DataTable
      caption="Student pull request summaries"
      emptyTitle="No pull requests"
      emptyDescription="Students who submit Pre Month Prep or sprint pull requests for this program appear here."
      columns={[
        { key: "student", header: "Student Name" },
        { key: "program", header: "Program Enrolled" },
        { key: "campus", header: "Campus Name" },
        { key: "stats", header: "Contribution Stats" },
        { key: "action", header: "Action" },
      ]}
      rows={students.map((student) => ({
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
  );
}
