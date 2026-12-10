"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";

import { StudentPullRequestTable } from "@/components/superadmin/student-pull-request-table";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { movedOrganisationCount, roleChangeCount } from "@/lib/student/organisation-change";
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
  followers: number;
  following: number;
  createdAt: string | null;
};

const panel = "border border-ink/15 bg-white/40 p-4 sm:p-5 dark:border-paper/20 dark:bg-paper/[0.04]";

export function StudentPullRequestDetailBoard({
  detail,
  profile,
  calendar,
  children,
}: {
  detail: StudentPullRequestDetail;
  profile: ProfileSummary | null;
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
              note={`total:${movedOrganisationCount(detail.organisationChanges)}`}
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

        <section className={`${panel} flex h-full min-w-0 flex-col`}>
          <p className="border border-ink/20 px-3 py-2 text-base font-medium dark:border-paper/25">
            {detail.studentName}
          </p>
          <div className="mt-4 flex min-w-0 flex-1 flex-col gap-3 overflow-visible rounded-2xl border border-ink/10 bg-white p-4 dark:border-paper/15 dark:bg-paper/[0.03]">
            {profile ? (
              <div className="flex flex-col items-center text-center">
                {profile.avatarUrl ? (
                  <Image
                    src={profile.avatarUrl}
                    alt=""
                    width={88}
                    height={88}
                    className="size-[5.5rem] rounded-full border-4 border-white object-cover shadow-sm dark:border-ink"
                    unoptimized
                  />
                ) : (
                  <div
                    aria-hidden
                    className="flex size-[5.5rem] items-center justify-center rounded-full border-4 border-white bg-ink/5 text-sm text-ink/70 shadow-sm dark:border-ink dark:text-paper/70"
                  >
                    {profile.login.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <p className="mt-4 text-xl font-semibold leading-tight">{profile.name ?? profile.login}</p>
                {profile.bio ? <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">{profile.bio}</p> : null}
                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
                  <p className="inline-flex items-center gap-2">
                    <PeopleIcon />
                    <span>
                      {profile.followers} followers · {profile.following} following
                    </span>
                  </p>
                  {joinedYear(profile.createdAt) ? (
                    <p className="inline-flex items-center gap-2">
                      <CalendarIcon />
                      <span>Joined {joinedYear(profile.createdAt)}</span>
                    </p>
                  ) : null}
                </div>
                <a
                  href={profile.htmlUrl ?? `https://github.com/${profile.login}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`mt-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-ink/80 px-3 text-sm font-medium ${focusRing} dark:border-paper/80`}
                >
                  <GithubMark className="size-4" />
                  View on GitHub
                </a>
              </div>
            ) : (
              <p className="text-center text-sm text-ink/70 dark:text-paper/70">
                {detail.githubUsername
                  ? `@${detail.githubUsername} could not be loaded.`
                  : "No GitHub account linked."}
              </p>
            )}
            {calendar ? <div className="mt-5 w-full border-t border-ink/10 pt-4 dark:border-paper/15">{calendar}</div> : null}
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

function joinedYear(createdAt: string | null): string | null {
  if (!createdAt) {
    return null;
  }
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone: "Asia/Kolkata" }).format(created);
}

function PeopleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M16 19v-1a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v1" strokeLinecap="round" />
      <circle cx="10" cy="8" r="3" />
      <path d="M20 19v-1a3 3 0 0 0-2.2-2.9" strokeLinecap="round" />
      <path d="M16.5 5.1a3 3 0 0 1 0 5.8" strokeLinecap="round" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" strokeLinecap="round" />
    </svg>
  );
}

function GithubMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={className} fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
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
  name,
  changed,
  note,
  disabled = false,
  selected,
  onSelect,
}: {
  label: string;
  name: string;
  changed?: number;
  note?: string;
  disabled?: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onSelect}
      className={[
        buttonCorners,
        focusRing,
        "flex h-28 w-full min-w-0 flex-col overflow-hidden border px-3 py-2 text-left text-sm transition",
        disabled
          ? "cursor-not-allowed border-ink/10 text-ink/70 dark:border-paper/15 dark:text-paper/70"
          : selected
            ? "border-ink bg-ink text-paper dark:border-paper dark:bg-paper dark:text-ink"
            : "border-ink/25 bg-transparent hover:border-ink/50 dark:border-paper/30 dark:hover:border-paper/50",
      ].join(" ")}
    >
      <span
        className={[
          "line-clamp-2 text-xs font-medium",
          selected ? "text-moss-200 dark:text-moss-800" : "text-moss-800 dark:text-moss-200",
        ].join(" ")}
      >
        {label}
      </span>
      {name !== label ? <span className="mt-1 line-clamp-2">{name}</span> : null}
      {changed !== undefined ? <span className="mt-auto text-xs">changed:{changed}</span> : null}
      {note ? <span className="mt-auto text-xs">{note}</span> : null}
    </button>
  );
}
