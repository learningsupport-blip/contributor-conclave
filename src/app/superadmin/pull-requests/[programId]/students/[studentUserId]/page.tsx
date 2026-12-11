import Link from "next/link";
import { notFound } from "next/navigation";

import { GitHubInsights, ProfileContributionCalendar } from "@/components/student/github-insights";
import { StudentPullRequestDetailBoard } from "@/components/superadmin/student-pull-request-detail";
import { ErrorState } from "@/components/ui/error-state";
import { focusRing } from "@/components/ui/styles";
import { requireScreen } from "@/lib/auth/authorization";
import { github } from "@/lib/github";
import { getPullRequestProgram } from "@/lib/superadmin/pull-request-programs";
import { getStudentPullRequestDetail } from "@/lib/superadmin/student-pull-requests";

export const metadata = { title: "Student PR Details" };
export const maxDuration = 180;

export default async function StudentPullRequestDetailPage({
  params,
}: {
  params: Promise<{ programId: string; studentUserId: string }>;
}) {
  const { programId, studentUserId } = await params;
  const actor = await requireScreen("prs");
  const program = await getPullRequestProgram(actor.id, programId);
  if (!program.ok) {
    if (program.code === "invalid") {
      notFound();
    }
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Program unavailable" message={program.message} />
      </main>
    );
  }

  const detail = await getStudentPullRequestDetail(actor.id, program.data.id, studentUserId);
  if (!detail.ok) {
    if (detail.message === "Student not found." || detail.message === "Program not found.") {
      notFound();
    }
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Student unavailable" message={detail.message} />
      </main>
    );
  }

  const profileResult = detail.data.githubUsername
    ? await github.getProfile(detail.data.githubUsername)
    : null;
  const profile = profileResult?.ok ? profileResult.data : null;

  return (
    <main className="flex flex-col gap-6">
      <p className="text-sm">
        <Link
          className={`underline underline-offset-4 ${focusRing}`}
          href={`/superadmin/pull-requests/${program.data.id}/students`}
        >
          Student PR Management
        </Link>
      </p>
      <StudentPullRequestDetailBoard
        detail={detail.data}
        profile={profile}
        calendar={<ProfileContributionCalendar username={detail.data.githubUsername} />}
      >
        <GitHubInsights username={detail.data.githubUsername} showCalendar={false} showProfile={false} />
      </StudentPullRequestDetailBoard>
    </main>
  );
}
