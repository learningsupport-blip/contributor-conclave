"use client";

import { useState, type ReactNode } from "react";

import { OrganisationChoice, PullRequestProfileColumn, type PullRequestProfileSummary } from "@/components/superadmin/pull-request-detail-chrome";
import { RaisedPullRequestTable } from "@/components/superadmin/raised-pull-request-table";
import { distinctOrganisationCount, movedOrganisationCount } from "@/lib/student/organisation-change";
import type { MentorPullRequestDetail, MentorPullRequestOrganisation } from "@/lib/superadmin/raised-pull-requests";

const panel = "border border-ink/15 bg-white/40 p-4 sm:p-5 dark:border-paper/20 dark:bg-paper/[0.04]";

export function MentorPullRequestDetailBoard({
  detail,
  profile,
  calendar,
  children,
}: {
  detail: MentorPullRequestDetail;
  profile: PullRequestProfileSummary | null;
  calendar?: ReactNode;
  children: ReactNode;
}) {
  const primary = detail.organisations[0] ?? null;
  const secondary = detail.organisations[1] ?? null;
  const extras = detail.organisations.slice(2);
  const archived = new Set(detail.organisationChanges.flatMap((change) => change.pullRequests.map((row) => row.url)));
  const changed = detail.organisationChanges.length;
  const [selectedRole, setSelectedRole] = useState<"PRIMARY" | "SECONDARY" | "OTHER">(
    primary ? "PRIMARY" : secondary ? "SECONDARY" : "OTHER",
  );
  const selected = selectedRole === "PRIMARY" ? primary : selectedRole === "SECONDARY" ? secondary : null;
  const otherSubmissions = detail.submissions.filter(
    (row) => archived.has(row.url) || (!matchesOrganisation(row.organisationId, primary) && !matchesOrganisation(row.organisationId, secondary)),
  );
  const otherNames = [
    ...detail.organisationChanges.flatMap((change) => change.pullRequests.map((row) => row.organisationName)),
    ...otherSubmissions.filter((row) => extras.some((organisation) => organisation.id === row.organisationId)).map((row) => row.organisationName),
  ];
  const otherTotal = distinctOrganisationCount(otherNames);
  const moved = movedOrganisationCount(detail.organisationChanges);
  const otherName = otherTotal === 1 ? otherNames.find((name) => name.trim().length > 0) ?? "Other organisation" : "Other organisation";
  const filtered =
    selectedRole === "OTHER"
      ? otherSubmissions
      : selected
        ? detail.submissions.filter((row) => row.organisationId === selected.id && !archived.has(row.url))
        : [];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <section className={`${panel} lg:col-span-2`}>
          <p className="inline-block border border-ink/20 px-3 py-1 text-sm dark:border-paper/25">{detail.programName}</p>
          <div className="mt-5 grid grid-cols-3 items-stretch gap-3">
            <OrganisationChoice
              label="Primary organisation"
              name={primary?.name ?? "Not selected"}
              changed={changed}
              disabled={!primary}
              selected={selectedRole === "PRIMARY"}
              onSelect={() => setSelectedRole("PRIMARY")}
            />
            <OrganisationChoice
              label="Secondary organisation"
              name={secondary?.name ?? "Not selected"}
              changed={changed}
              disabled={!secondary}
              selected={selectedRole === "SECONDARY"}
              onSelect={() => setSelectedRole("SECONDARY")}
            />
            <OrganisationChoice
              label="Other organisation"
              name={moved === 0 && extras.length === 1 ? extras[0].name : otherName}
              note={`total:${otherTotal}`}
              selected={selectedRole === "OTHER"}
              onSelect={() => setSelectedRole("OTHER")}
            />
          </div>
          <div className="mt-6" aria-live="polite">
            <RaisedPullRequestTable
              key={selectedRole === "OTHER" ? "other" : selected?.id ?? selectedRole}
              submissions={filtered}
              mode="organisation"
            />
          </div>
        </section>

        <PullRequestProfileColumn
          name={detail.mentorName}
          githubUsername={detail.githubUsername}
          profile={profile}
          calendar={calendar}
        />
      </div>

      <section className={panel}>
        <h2 className="text-lg font-semibold">Entire GitHub data</h2>
        <div className="mt-4">{children}</div>
      </section>
    </div>
  );
}

function matchesOrganisation(organisationId: string, organisation: MentorPullRequestOrganisation | null): boolean {
  return organisation !== null && organisationId === organisation.id;
}
