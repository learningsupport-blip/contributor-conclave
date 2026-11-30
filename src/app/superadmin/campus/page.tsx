import Link from "next/link";

import { BatchList } from "@/components/superadmin/batch-list";
import { CreateBatchCard, CreateUniversityCard } from "@/components/superadmin/catalog-cards";
import { UniversityList } from "@/components/superadmin/university-list";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { requireScreen } from "@/lib/auth/authorization";
import { listBatches, listUniversities } from "@/lib/superadmin/catalog";

export const metadata = { title: "NIAT Campus Management" };

const cardClass = `flex aspect-square w-full flex-col justify-between border border-ink/15 p-5 hover:border-moss-700 dark:border-paper/15 dark:hover:border-moss-300 ${buttonCorners} ${focusRing}`;

export default async function CampusManagementPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>;
}) {
  const { section: requestedSection } = await searchParams;
  const section = requestedSection === "universities" || requestedSection === "batches" ? requestedSection : null;
  const actor = await requireScreen("campus");
  const [universities, batches] = await Promise.all([listUniversities(actor.id), listBatches(actor.id)]);
  const universityOptions = universities.ok ? universities.data : [];

  return (
    <main className="flex flex-col gap-8">
      <PageHeader
        title="NIAT Campus Management"
        description="Create a university and the batches students choose during registration."
      />
      {section ? (
        <Link href="/superadmin/campus" className={`w-fit text-sm underline underline-offset-4 ${focusRing}`}>
          NIAT Campus Management
        </Link>
      ) : (
        <ul className="grid max-w-xl grid-cols-2 gap-4">
          <li>
            <Link href="/superadmin/campus?section=universities" className={cardClass}>
              <h2 className="text-2xl font-semibold">University</h2>
              <p className="text-sm text-ink/70 dark:text-paper/70">
                {universities.ok
                  ? `${universities.data.length} ${universities.data.length === 1 ? "university" : "universities"}`
                  : "Universities unavailable"}
              </p>
            </Link>
          </li>
          <li>
            <Link href="/superadmin/campus?section=batches" className={cardClass}>
              <h2 className="text-2xl font-semibold">Batch</h2>
              <p className="text-sm text-ink/70 dark:text-paper/70">
                {batches.ok ? `${batches.data.length} ${batches.data.length === 1 ? "batch" : "batches"}` : "Batches unavailable"}
              </p>
            </Link>
          </li>
        </ul>
      )}
      {section === "universities" ? (
        <section className="flex flex-col gap-4" aria-labelledby="campus-universities">
          <h2 id="campus-universities" className="text-xl font-semibold">
            Universities
          </h2>
          <CreateUniversityCard />
          {!universities.ok ? (
            <ErrorState title="Universities unavailable" message={universities.message} />
          ) : (
            <UniversityList universities={universities.data} />
          )}
        </section>
      ) : null}
      {section === "batches" ? (
        <section className="flex flex-col gap-4" aria-labelledby="campus-batches">
          <h2 id="campus-batches" className="text-xl font-semibold">
            Batches
          </h2>
          <CreateBatchCard universities={universityOptions} />
          {!batches.ok ? (
            <ErrorState title="Batches unavailable" message={batches.message} />
          ) : (
            <BatchList batches={batches.data} universities={universityOptions} />
          )}
        </section>
      ) : null}
    </main>
  );
}
