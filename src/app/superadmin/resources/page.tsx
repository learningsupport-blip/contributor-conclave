import { GsocOrganisationList, type OrganisationStatusFilter } from "@/components/superadmin/gsoc-organisation-list";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { readPage, readText } from "@/lib/admin/query";
import { listedOrganisations, pageOrganisations, resourceCatalog } from "@/lib/superadmin/gsoc-catalog";
import { listGsocOrganisations } from "@/lib/superadmin/gsoc-source";
import { listStoredOrganisations } from "@/lib/superadmin/organisations";

export const metadata = { title: "Resource Management" };

export default async function ResourceManagementPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; status?: string }>;
}) {
  const actor = await requireScreen("resources");
  const params = await searchParams;
  const query = readText(params.q);
  const status: OrganisationStatusFilter = params.status === "approved" || params.status === "disapproved" ? params.status : "";
  const [organisations, catalog] = await Promise.all([
    listStoredOrganisations(actor.id),
    listGsocOrganisations(),
  ]);
  const stored = organisations.ok ? organisations.data : [];
  const approvedNames = new Set(
    stored.filter((organisation) => organisation.approved).map((organisation) => organisation.name.toLowerCase()),
  );
  const listed = listedOrganisations(resourceCatalog(catalog.ok ? catalog.data.organisations : [], stored), {
    query,
    status,
    approvedNames,
  });
  const gsocPage = pageOrganisations(listed, readPage(params.page), "");

  return (
    <main className="flex flex-col gap-6">
      {!organisations.ok ? <PageHeader title="Resource Management" /> : null}
      {!organisations.ok ? (
        <ErrorState title="Approved organisations unavailable" message={organisations.message} />
      ) : null}
      {catalog.ok ? null : (
        <ErrorState
          title="GSoC organisations unavailable"
          message={catalog.message}
        />
      )}
      {organisations.ok ? (
        <GsocOrganisationList
          page={gsocPage.page}
          total={gsocPage.total}
          pageSize={gsocPage.pageSize}
          query={query}
          status={status}
          organisations={gsocPage.items.map((organisation) => ({
            name: organisation.name,
            description: organisation.description,
            category: organisation.category,
            imageUrl: organisation.imageUrl,
            imageBackground: organisation.imageBackground,
            technologies: organisation.technologies,
            sourceTechnologies: organisation.sourceTechnologies,
            topics: organisation.topics,
            years: organisation.years,
            websiteUrl: organisation.websiteUrl,
            codeRepositoryUrl: organisation.codeRepositoryUrl,
            projectsUrl: organisation.projectsUrl,
            ideasUrl: organisation.ideasUrl,
            guideUrl: organisation.guideUrl,
            projectCount: organisation.projectCount,
            approved: approvedNames.has(organisation.name.toLowerCase()),
            id: organisation.id,
            umbrella: organisation.umbrella,
            githubLinks: organisation.githubLinks,
            otherLinks: organisation.otherLinks,
          }))}
        />
      ) : null}
    </main>
  );
}
