import Link from "next/link";

import { DataTable } from "@/components/ui/data-table";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import type { MentorProgramPullRequestSummary } from "@/lib/superadmin/raised-pull-requests";
import { contributionStatsLabel } from "@/lib/superadmin/student-pull-requests";

const quietLink = `inline-flex h-9 items-center justify-center border border-ink/20 px-3 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`;

export function MentorPullRequestSummaryTable({
  programId,
  mentors,
}: {
  programId: string;
  mentors: MentorProgramPullRequestSummary[];
}) {
  return (
    <DataTable
      caption="Mentor pull request summaries"
      emptyTitle="No pull requests"
      emptyDescription="Mentors who submit Pre Month Prep or raised pull requests for this program appear here."
      columns={[
        { key: "mentor", header: "Mentor Name" },
        { key: "program", header: "Program Enrolled" },
        { key: "stats", header: "Contribution Stats" },
        { key: "action", header: "Action" },
      ]}
      rows={mentors.map((mentor) => ({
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
  );
}
