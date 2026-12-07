import { notFound } from "next/navigation";

import { MentorPullRequestSummaryTable } from "@/components/superadmin/mentor-pull-request-summary-table";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { getPullRequestProgram } from "@/lib/superadmin/pull-request-programs";
import { listMentorPullRequestSummaries } from "@/lib/superadmin/raised-pull-requests";

export const metadata = { title: "Mentor PR Management" };
export const maxDuration = 180;

export default async function MentorPullRequestManagementPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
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

  const mentors = await listMentorPullRequestSummaries(actor.id, program.data.id);

  return (
    <main className="flex flex-col gap-6">
      <PageHeader title="Mentor PR Management" />
      {!mentors.ok ? (
        <ErrorState title="Pull requests unavailable" message={mentors.message} />
      ) : (
        <MentorPullRequestSummaryTable programId={program.data.id} mentors={mentors.data} />
      )}
    </main>
  );
}
