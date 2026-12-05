import { ProgramBoard } from "@/components/superadmin/program-board";
import { ErrorState } from "@/components/ui/error-state";
import { requireScreen } from "@/lib/auth/authorization";
import { listLinkableOrganisations, listLinkableProducts, listPrograms } from "@/lib/superadmin/programs";

export const metadata = { title: "Program Management" };

export default async function ProgramManagementPage() {
  const actor = await requireScreen("programs");
  const [programs, products, organisations] = await Promise.all([
    listPrograms(actor.id),
    listLinkableProducts(actor.id),
    listLinkableOrganisations(actor.id),
  ]);

  return (
    <main className="flex flex-1 flex-col">
      {!programs.ok ? (
        <ErrorState title="Programs unavailable" message={programs.message} />
      ) : !products.ok ? (
        <ErrorState title="Products unavailable" message={products.message} />
      ) : !organisations.ok ? (
        <ErrorState title="Organisations unavailable" message={organisations.message} />
      ) : (
        <ProgramBoard
          programs={programs.data}
          products={products.data}
          organisations={organisations.data}
        />
      )}
    </main>
  );
}
