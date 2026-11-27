import Link from "next/link";
import { notFound } from "next/navigation";

import { SprintQualify } from "@/components/superadmin/program-timeline";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { getProgram } from "@/lib/superadmin/programs";

export const metadata = { title: "Sprint qualify" };

export default async function SprintQualifyPage({ params }: { params: Promise<{ programId: string; monthId: string }> }) {
  const { programId, monthId } = await params;
  const actor = await requireScreen("programs");
  const program = await getProgram(actor.id, programId);

  if (!program.ok) {
    if (program.message === "Program not found.") {
      notFound();
    }
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Program unavailable" message={program.message} />
      </main>
    );
  }
  const month = program.data.months.find((item) => item.id === monthId);
  if (!month) {
    notFound();
  }

  return (
    <main className="flex flex-col gap-6">
      <Link href={`/superadmin/programs/${programId}/months/${monthId}`} className="text-sm font-medium underline-offset-4 hover:underline">
        Month {month.monthNumber}
      </Link>
      <PageHeader title="Sprint qualify" description={`${month.sprintName} · Month ${month.monthNumber}`} />
      <SprintQualify programId={program.data.id} month={month} />
    </main>
  );
}
