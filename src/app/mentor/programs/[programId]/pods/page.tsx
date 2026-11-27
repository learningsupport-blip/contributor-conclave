import { MentorSection } from "@/components/mentor/section";
import { PodActions } from "@/components/mentor/pod-actions";
import { TextLink } from "@/components/student/text-link";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { requireMentor } from "@/lib/auth/authorization";
import { httpsUrl } from "@/lib/github/parse";
import { listMentorProgramPods } from "@/lib/mentor/pods";
import { formatSessionLabel } from "@/lib/superadmin/session-time";

export const metadata = { title: "Assigned pods" };

export default async function MentorPodsPage({ params }: { params: Promise<{ programId: string }> }) {
  const mentor = await requireMentor();
  const { programId } = await params;
  const result = await listMentorProgramPods(mentor.id, programId);

  if (!result.ok) {
    return (
      <MentorSection title="Assigned pods" description="Pods a super admin assigned to you, and the students in each pod.">
        <ErrorState title="Pods unavailable" message={result.message} />
      </MentorSection>
    );
  }

  return (
    <MentorSection
      title="Assigned pods"
      description={`Students a super admin placed in your pods for ${result.data.programName}.`}
    >
      {result.data.pods.length === 0 ? (
        <EmptyState
          title="No assigned pods"
          description="A pod appears here after a super admin assigns you to one in this program."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {result.data.pods.map((pod) => {
            const discord = pod.discordUrl ? httpsUrl(pod.discordUrl) : null;
            return (
            <article key={pod.id} className="border border-ink/20 p-4 dark:border-paper/20">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-medium">{pod.name}</h2>
                  <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">
                    Week {pod.weekNumber}
                    {" · "}
                    {pod.sprintName}
                    {" · "}
                    {pod.organisationName}
                  </p>
                </div>
                <PodActions podId={pod.id} podName={pod.name} discordUrl={discord} students={pod.students} />
              </div>
              {pod.meetings.length > 0 ? (
                <ul className="mt-4 flex flex-col gap-3">
                  {pod.meetings.map((meeting) => (
                    <li key={meeting.id} className="border border-ink/20 p-4 dark:border-paper/20">
                      <p className="text-sm font-medium">{meeting.name}</p>
                      <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">
                        <time dateTime={meeting.startsAt.toISOString()}>{formatSessionLabel(meeting.startsAt)}</time>
                      </p>
                      <p className="mt-2 text-sm">
                        <TextLink href={meeting.meetingUrl}>Open meeting</TextLink>
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
            );
          })}
        </div>
      )}
    </MentorSection>
  );
}
