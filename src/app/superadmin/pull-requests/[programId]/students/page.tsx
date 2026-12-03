import Link from "next/link";
import { notFound } from "next/navigation";

import { StudentPullRequestTable } from "@/components/superadmin/student-pull-request-table";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { focusRing } from "@/components/ui/styles";
import { requireScreen } from "@/lib/auth/authorization";
import { getPullRequestProgram } from "@/lib/superadmin/pull-request-programs";
import { listStudentPullRequests } from "@/lib/superadmin/student-pull-requests";

export const metadata = { title: "Student PR Management" };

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

  const submissions = await listStudentPullRequests(actor.id, program.data.id);

  return (
    <main className="flex flex-col gap-6">
      <p className="text-sm">
        <Link className={`underline underline-offset-4 ${focusRing}`} href={`/superadmin/pull-requests/${program.data.id}`}>
          {program.data.name}
        </Link>
      </p>
      <PageHeader
        title="Student PR Management"
        description="Pre Month Prep submissions and pull requests students raised for this program. Score clarity, scope, evidence, and outcome. Each metric is out of 10, and the shown score is their average."
      />
      {!submissions.ok ? (
        <ErrorState title="Pull requests unavailable" message={submissions.message} />
      ) : (
        <StudentPullRequestTable submissions={submissions.data} />
      )}
    </main>
  );
}
