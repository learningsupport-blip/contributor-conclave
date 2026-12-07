import { notFound } from "next/navigation";

import { StudentPullRequestSummaryTable } from "@/components/superadmin/student-pull-request-summary-table";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { getPullRequestProgram } from "@/lib/superadmin/pull-request-programs";
import { listStudentPullRequestSummaries } from "@/lib/superadmin/student-pull-requests";

export const metadata = { title: "Student PR Management" };
export const maxDuration = 180;

export default async function StudentPullRequestManagementPage({ params }: { params: Promise<{ programId: string }> }) {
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

  const students = await listStudentPullRequestSummaries(actor.id, program.data.id);

  return (
    <main className="flex flex-col gap-6">
      <PageHeader title="Student PR Management" />
      {!students.ok ? (
        <ErrorState title="Pull requests unavailable" message={students.message} />
      ) : (
        <StudentPullRequestSummaryTable programId={program.data.id} students={students.data} />
      )}
    </main>
  );
}
