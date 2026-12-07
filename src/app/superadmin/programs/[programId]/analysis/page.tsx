import { notFound } from "next/navigation";

import { ProgramAnalysisBoard } from "@/components/superadmin/program-analysis";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { getProgramAnalysis } from "@/lib/superadmin/program-analysis";

export const metadata = { title: "Program Analysis" };
export const maxDuration = 180;

export default async function ProgramAnalysisPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const actor = await requireScreen("programs");
  const analysis = await getProgramAnalysis(actor.id, programId);

  if (!analysis.ok) {
    if (analysis.message === "Program not found.") {
      notFound();
    }
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Analysis unavailable" message={analysis.message} />
      </main>
    );
  }

  return (
    <main className="flex flex-col gap-6">
      <PageHeader
        title={`${analysis.data.programName} · Analysis`}
        description={`${analysis.data.spanLabel} · ${analysis.data.active ? "Published" : "Unpublished"}`}
      />
      <ProgramAnalysisBoard analysis={analysis.data} />
    </main>
  );
}
