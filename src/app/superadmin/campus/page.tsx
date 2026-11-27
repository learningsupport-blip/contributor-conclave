import { BatchList } from "@/components/superadmin/batch-list";
import { CreateBatchCard, CreateUniversityCard } from "@/components/superadmin/catalog-cards";
import { UniversityList } from "@/components/superadmin/university-list";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { listBatches, listUniversities } from "@/lib/superadmin/catalog";

export const metadata = { title: "NIAT Campus Management" };

export default async function CampusManagementPage() {
  const actor = await requireScreen("campus");
  const [universities, batches] = await Promise.all([listUniversities(actor.id), listBatches(actor.id)]);
  const universityOptions = universities.ok ? universities.data : [];

  return (
    <main className="flex flex-col gap-8">
      <PageHeader
        title="NIAT Campus Management"
        description="Create a university and the batches students choose during registration."
      />
      <div className="flex flex-wrap gap-4">
        <CreateUniversityCard />
        <CreateBatchCard universities={universityOptions} />
      </div>
      <section className="flex flex-col gap-4" aria-labelledby="campus-universities">
        <h2 id="campus-universities" className="text-xl font-semibold">
          Universities
        </h2>
        {!universities.ok ? (
          <ErrorState title="Universities unavailable" message={universities.message} />
        ) : (
          <UniversityList universities={universities.data} />
        )}
      </section>
      <section className="flex flex-col gap-4" aria-labelledby="campus-batches">
        <h2 id="campus-batches" className="text-xl font-semibold">
          Batches
        </h2>
        {!batches.ok ? (
          <ErrorState title="Batches unavailable" message={batches.message} />
        ) : (
          <BatchList batches={batches.data} universities={universityOptions} />
        )}
      </section>
    </main>
  );
}
