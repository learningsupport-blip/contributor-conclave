import { MentorDirectory } from "@/components/superadmin/mentor-directory";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { listMentors } from "@/lib/superadmin/mentors";

export const metadata = { title: "Mentor Management" };

export default async function MentorManagementPage() {
  const actor = await requireScreen("mentors");
  const mentors = await listMentors(actor.id);

  return (
    <main className="flex flex-col gap-6">
      <PageHeader
        title="Mentor Management"
        description="Approve a mentor. They choose organisations from the programs they enroll in."
      />
      {!mentors.ok ? <ErrorState title="Mentors unavailable" message={mentors.message} /> : <MentorDirectory mentors={mentors.data} />}
    </main>
  );
}
