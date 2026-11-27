import Link from "next/link";
import { notFound } from "next/navigation";

import { MentorProgramControls } from "@/components/superadmin/mentor-program-controls";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { getManagedMentor } from "@/lib/superadmin/mentors";

export const metadata = { title: "Mentor program" };

export default async function MentorProgramPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const actor = await requireScreen("mentors");
  const mentor = await getManagedMentor(actor.id, userId);
  if (!mentor.ok) {
    if (mentor.message === "Mentor not found.") {
      notFound();
    }
    return (
      <main>
        <ErrorState title="Mentor unavailable" message={mentor.message} />
      </main>
    );
  }

  return (
    <main className="flex flex-col gap-6">
      <Link href="/superadmin/mentors" className="text-sm font-medium underline-offset-4 hover:underline">
        Mentor Management
      </Link>
      <PageHeader
        title={`${mentor.data.firstName} ${mentor.data.lastName}`}
        description="Programs this mentor enrolled in, and the organisations they chose."
      />
      <MentorProgramControls mentorUserId={userId} programs={mentor.data.programs} />
    </main>
  );
}
