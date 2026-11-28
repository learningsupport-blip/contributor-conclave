import { notFound } from "next/navigation";

import { ProgramEnrollmentBoard } from "@/components/superadmin/program-enrollment";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { getProgramEnrollment } from "@/lib/superadmin/program-enrollment";

export const metadata = { title: "Program Enrollment" };

export default async function ProgramEnrollmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams: Promise<{ group?: string }>;
}) {
  const { programId } = await params;
  const { group: requestedGroup } = await searchParams;
  const group = requestedGroup === "students" || requestedGroup === "mentors" ? requestedGroup : null;
  const actor = await requireScreen("programs");
  const board = await getProgramEnrollment(actor.id, programId);
  if (!board.ok) {
    if (board.message === "Program not found.") {
      notFound();
    }
    return (
      <main>
        <ErrorState title="Enrollment unavailable" message={board.message} />
      </main>
    );
  }

  return (
    <main className="flex flex-col gap-6">
      <PageHeader title="Program Enrollment" />
      <ProgramEnrollmentBoard
        programId={programId}
        group={group}
        studentCount={board.data.students.enrolled.length}
        mentorCount={board.data.mentors.enrolled.length}
        mentorOrganisationCount={board.data.mentorOrganisationCount}
        studentOrganisationCount={board.data.studentOrganisationCount}
        organisations={board.data.organisations}
        enrollmentClosed={board.data.enrollmentClosed}
        students={board.data.students}
        mentors={board.data.mentors}
      />
    </main>
  );
}
