import { notFound } from "next/navigation";

import { ProgramTimeline } from "@/components/superadmin/program-timeline";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { formatIsoDate } from "@/lib/superadmin/program-schedule";
import { listProducts } from "@/lib/superadmin/products";
import { getProgram, listLinkableOrganisations } from "@/lib/superadmin/programs";

export const metadata = { title: "Design Program" };

export default async function ProgramDesignPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const actor = await requireScreen("programs");
  const [program, products, organisations] = await Promise.all([
    getProgram(actor.id, programId),
    listProducts(actor.id),
    listLinkableOrganisations(actor.id),
  ]);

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
  if (!products.ok) {
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Products unavailable" message={products.message} />
      </main>
    );
  }
  if (!organisations.ok) {
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Organisations unavailable" message={organisations.message} />
      </main>
    );
  }
  return (
    <main className="flex flex-col gap-6">
      <PageHeader title={program.data.name} />
      <ProgramTimeline
        program={program.data}
        products={products.data.map((product) => ({ id: product.id, name: product.name }))}
        organisations={organisations.data}
        today={formatIsoDate(new Date())}
      />
    </main>
  );
}
