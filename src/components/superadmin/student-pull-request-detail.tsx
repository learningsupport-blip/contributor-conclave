"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";

import { OrganisationChangeHistory } from "@/components/organisations/organisation-change-history";
import { StudentPullRequestTable } from "@/components/superadmin/student-pull-request-table";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { organisationChangeCounts } from "@/lib/student/organisation-change";
import type {
  StudentPullRequestDetail,
  StudentPullRequestOrganisation,
} from "@/lib/superadmin/student-pull-requests";

type ProfileSummary = {
  login: string;
  name: string | null;
  htmlUrl: string | null;
  avatarUrl: string | null;
  bio: string | null;
};

const panel = "border border-ink/15 bg-white/40 p-4 sm:p-5 dark:border-paper/20 dark:bg-paper/[0.04]";

export function StudentPullRequestDetailBoard({
  detail,
  profile,
  children,
}: {
  detail: StudentPullRequestDetail;
  profile: ProfileSummary | null;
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
  const changeCounts = organisationChangeCounts(detail.organisationChanges);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <section className={`${panel} lg:col-span-2`}>
          <p className="inline-block border border-ink/20 px-3 py-1 text-sm dark:border-paper/25">
            {detail.programName}
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <OrganisationChoice
              label="Primary organisation"
              organisation={primary}
              selected={selectedRole === "PRIMARY"}
              onSelect={() => setSelectedRole("PRIMARY")}
            />
            <OrganisationChoice
              label="Secondary organisation"
              organisation={secondary}
              selected={selectedRole === "SECONDARY"}
              onSelect={() => setSelectedRole("SECONDARY")}
            />
          </div>
          <div className="mt-4">
            <p className="text-sm font-medium text-ink/80 dark:text-paper/80">Other organisation</p>
            <button
              type="button"
              aria-pressed={selectedRole === "OTHER"}
              onClick={() => setSelectedRole("OTHER")}
              className={[
                buttonCorners,
                focusRing,
                "mt-2 min-h-11 w-full border px-4 py-2 text-left text-sm transition",
                selectedRole === "OTHER"
                  ? "border-ink bg-ink text-paper dark:border-paper dark:bg-paper dark:text-ink"
                  : "border-ink/25 bg-transparent hover:border-ink/50 dark:border-paper/30 dark:hover:border-paper/50",
              ].join(" ")}
            >
              Other organisation
              <span className="mt-1 block text-xs">
                Changed {changeCounts.times} {changeCounts.times === 1 ? "time" : "times"} · {detail.otherSubmissions.length}{" "}
                pull {detail.otherSubmissions.length === 1 ? "request" : "requests"}
              </span>
            </button>
          </div>
          <div className="mt-6" aria-live="polite">
            {selectedRole === "OTHER" ? (
              <div className="mb-6">
                <OrganisationChangeHistory changes={detail.organisationChanges} labelId={`detail-org-changes-${detail.studentUserId}`} />
              </div>
            ) : null}
            <StudentPullRequestTable
              key={selectedRole === "OTHER" ? "other" : selected?.id ?? selectedRole}
              submissions={filtered}
              mode="organisation"
            />
          </div>
        </section>

        <section className={panel}>
          <p className="border border-ink/20 px-3 py-2 text-base font-medium dark:border-paper/25">
            {detail.studentName}
          </p>
          <div className="mt-4 flex min-h-44 flex-col items-center justify-center gap-3 border border-ink/15 p-4 dark:border-paper/20">
            {profile?.avatarUrl ? (
              <Image
                src={profile.avatarUrl}
                alt=""
                width={96}
                height={96}
                className="size-24 border border-ink/15 object-cover dark:border-paper/20"
                unoptimized
              />
            ) : (
              <div
                aria-hidden
                className="flex size-24 items-center justify-center border border-ink/15 text-sm text-ink/70 dark:border-paper/20 dark:text-paper/70"
              >
                GitHub
              </div>
            )}
            <p className="text-center text-sm font-medium uppercase tracking-wide text-ink/75 dark:text-paper/75">
              GitHub profile
            </p>
            {profile ? (
              <div className="text-center">
                <a
                  href={profile.htmlUrl ?? `https://github.com/${profile.login}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`text-sm font-medium underline underline-offset-4 ${focusRing}`}
                >
                  @{profile.login}
                </a>
                {profile.name ? (
                  <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">{profile.name}</p>
                ) : null}
                {profile.bio ? (
                  <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">{profile.bio}</p>
                ) : null}
              </div>
            ) : (
              <p className="text-center text-sm text-ink/70 dark:text-paper/70">
                {detail.githubUsername
                  ? `@${detail.githubUsername} could not be loaded.`
                  : "No GitHub account linked."}
              </p>
            )}
          </div>
        </section>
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

function OrganisationChoice({
  label,
  organisation,
  selected,
  onSelect,
}: {
  label: string;
  organisation: StudentPullRequestOrganisation | null;
  selected: boolean;
  onSelect: () => void;
}) {
  const disabled = !organisation;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-ink/80 dark:text-paper/80">{label}</p>
      <button
        type="button"
        disabled={disabled}
        aria-pressed={selected}
        onClick={onSelect}
        className={[
          buttonCorners,
          focusRing,
          "min-h-11 border px-4 py-2 text-left text-sm transition",
          disabled
            ? "cursor-not-allowed border-ink/10 text-ink/70 dark:border-paper/15 dark:text-paper/70"
            : selected
              ? "border-ink bg-ink text-paper dark:border-paper dark:bg-paper dark:text-ink"
              : "border-ink/25 bg-transparent hover:border-ink/50 dark:border-paper/30 dark:hover:border-paper/50",
        ].join(" ")}
      >
        {organisation?.name ?? "Not selected"}
      </button>
    </div>
  );
}
