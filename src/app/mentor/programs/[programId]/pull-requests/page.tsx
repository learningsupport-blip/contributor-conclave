import { MentorSection } from "@/components/mentor/section";
import { TextLink } from "@/components/student/text-link";
import { ButtonLink } from "@/components/ui/button-link";
import { DataTable } from "@/components/ui/data-table";
import { ErrorState } from "@/components/ui/error-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireMentor } from "@/lib/auth/authorization";
import { listMentorProgramPullRequests } from "@/lib/mentor/pod-pull-requests";
import { formatTimestamp, reviewLabel, submissionLabel } from "@/lib/student/labels";

export const metadata = { title: "Assigned PRs" };

export default async function MentorProgramPullRequestsPage({ params }: { params: Promise<{ programId: string }> }) {
  const mentor = await requireMentor();
  const { programId } = await params;
  const result = await listMentorProgramPullRequests(mentor.id, programId);

  if (!result.ok) {
    return (
      <MentorSection title="Assigned PRs" description="Pull requests from students in your pods.">
        <ErrorState title="Pull requests unavailable" message={result.message} />
      </MentorSection>
    );
  }

  return (
    <MentorSection
      title="Assigned PRs"
      description={`Pull requests students in your pods submitted to the pod organisation for ${result.data.programName}.`}
    >
      {result.data.truncated ? (
        <p className="text-sm text-ink/70 dark:text-paper/70">Showing the latest matching pull requests.</p>
      ) : null}
      <DataTable
        caption="Assigned pull requests"
        emptyTitle="No assigned pull requests"
        emptyDescription="A pull request appears here after a student in your pod submits one to that pod's organisation."
        columns={[
          { key: "student", header: "Student" },
          { key: "pod", header: "Pod" },
          { key: "organisation", header: "Organisation" },
          { key: "repository", header: "Repository" },
          { key: "pull", header: "Pull request" },
          { key: "submitted", header: "Submitted" },
          { key: "status", header: "Status" },
          { key: "review", header: "Review" },
          { key: "evaluate", header: "Evaluate" },
        ]}
        rows={result.data.items.map((item) => {
          const status = submissionLabel(item.status);
          const review = reviewLabel(item.reviewState);
          return {
            id: item.submissionId,
            student: item.studentName,
            pod: item.podName,
            organisation: item.organisationName,
            repository: item.repository,
            pull: <TextLink href={item.githubPrUrl}>Open pull request</TextLink>,
            submitted: <time dateTime={item.submittedAt.toISOString()}>{formatTimestamp(item.submittedAt)}</time>,
            status: <StatusBadge tone={status.tone}>{status.label}</StatusBadge>,
            review: <StatusBadge tone={review.tone}>{review.label}</StatusBadge>,
            evaluate: (
              <ButtonLink href={`/mentor/programs/${programId}/pull-requests/${item.submissionId}`}>Evaluate</ButtonLink>
            ),
          };
        })}
      />
    </MentorSection>
  );
}
