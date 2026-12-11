import Link from "next/link";
import { notFound } from "next/navigation";

import { GitHubInsights, ProfileContributionCalendar } from "@/components/student/github-insights";
import { MentorPullRequestDetailBoard } from "@/components/superadmin/mentor-pull-request-detail";
import { ErrorState } from "@/components/ui/error-state";
import { focusRing } from "@/components/ui/styles";
import { requireScreen } from "@/lib/auth/authorization";
import { github } from "@/lib/github";
import { getMentorPullRequestDetail } from "@/lib/superadmin/raised-pull-requests";
import { getPullRequestProgram } from "@/lib/superadmin/pull-request-programs";

export const metadata = { title: "Mentor PR Details" };

// Gemini reviews often outlast a normal request, including a cold Cloud Run start.
export const maxDuration = 180;

export default async function MentorPullRequestDetailPage({
  params,
}: {
  params: Promise<{ programId: string; mentorUserId: string }>;
}) {
  const { programId, mentorUserId } = await params;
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

  const detail = await getMentorPullRequestDetail(actor.id, program.data.id, mentorUserId);
  if (!detail.ok) {
    if (detail.message === "Mentor not found." || detail.message === "Program not found.") {
      notFound();
    }
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Mentor unavailable" message={detail.message} />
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
          href={`/superadmin/pull-requests/${program.data.id}/mentors`}
        >
          Mentor PR Management
        </Link>
      </p>
      <MentorPullRequestDetailBoard
        detail={detail.data}
        profile={profile}
        calendar={<ProfileContributionCalendar username={detail.data.githubUsername} />}
      >
        <GitHubInsights username={detail.data.githubUsername} showCalendar={false} showProfile={false} />
      </MentorPullRequestDetailBoard>
    </main>
  );
}
