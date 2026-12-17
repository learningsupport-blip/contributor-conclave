"use client";

import { useState, type ReactNode } from "react";

import { OrganisationChoice, PullRequestProfileColumn, type PullRequestProfileSummary } from "@/components/superadmin/pull-request-detail-chrome";
import { StudentPullRequestTable } from "@/components/superadmin/student-pull-request-table";
import { distinctOrganisationCount, roleChangeCount } from "@/lib/student/organisation-change";
import type {
  StudentPullRequestDetail,
  StudentPullRequestOrganisation,
} from "@/lib/superadmin/student-pull-requests";

const panel = "border border-ink/15 bg-white/40 p-4 sm:p-5 dark:border-paper/20 dark:bg-paper/[0.04]";

export function StudentPullRequestDetailBoard({
  detail,
  profile,
  calendar,
  children,
}: {
  detail: StudentPullRequestDetail;
  profile: PullRequestProfileSummary | null;
  calendar?: ReactNode;
  children: ReactNode;
}) {
  const primary = organisationFor(detail.organisations, "PRIMARY");
  const secondary = organisationFor(detail.organisations, "SECONDARY");
  const [selectedRole, setSelectedRole] = useState<"PRIMARY" | "SECONDARY" | "OTHER">(
    primary ? "PRIMARY" : "SECONDARY",
  );
  const selected = selectedRole === "PRIMARY" ? primary : selectedRole === "SECONDARY" ? secondary : null;
  const filtered =
    selectedRole === "OTHER"
      ? detail.otherSubmissions
      : selected
        ? detail.submissions.filter((row) => row.organisationName === selected.name)
        : [];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <section className={`${panel} lg:col-span-2`}>
          <p className="inline-block border border-ink/20 px-3 py-1 text-sm dark:border-paper/25">
            {detail.programName}
          </p>
          <div className="mt-5 grid grid-cols-3 items-stretch gap-3">
            <OrganisationChoice
              label="Primary organisation"
              name={primary?.name ?? "Not selected"}
              changed={roleChangeCount(detail.organisationChanges, "PRIMARY")}
              disabled={!primary}
              selected={selectedRole === "PRIMARY"}
              onSelect={() => setSelectedRole("PRIMARY")}
            />
            <OrganisationChoice
              label="Secondary organisation"
              name={secondary?.name ?? "Not selected"}
              changed={roleChangeCount(detail.organisationChanges, "SECONDARY")}
              disabled={!secondary}
              selected={selectedRole === "SECONDARY"}
              onSelect={() => setSelectedRole("SECONDARY")}
            />
            <OrganisationChoice
              label="Other organisation"
              name="Other organisation"
              note={`total:${distinctOrganisationCount(detail.otherSubmissions.map((row) => row.organisationName))}`}
              selected={selectedRole === "OTHER"}
              onSelect={() => setSelectedRole("OTHER")}
            />
          </div>
          <div className="mt-6" aria-live="polite">
            <StudentPullRequestTable
              key={selectedRole === "OTHER" ? "other" : selected?.id ?? selectedRole}
              submissions={filtered}
              mode="organisation"
            />
          </div>
        </section>

        <PullRequestProfileColumn
          name={detail.studentName}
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

function organisationFor(
  organisations: StudentPullRequestOrganisation[],
  role: "PRIMARY" | "SECONDARY",
): StudentPullRequestOrganisation | null {
  return organisations.find((organisation) => organisation.role === role) ?? null;
}
