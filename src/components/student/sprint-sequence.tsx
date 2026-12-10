import Link from "next/link";

import { OrganisationChangeHistory } from "@/components/organisations/organisation-change-history";
import { OrganisationChangeRequest } from "@/components/student/organisation-change-request";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { movedOrganisationCount } from "@/lib/student/organisation-change";
import type { EnrolledProgramDetail } from "@/lib/student/programs";

function Leaderboard({ program }: { program: EnrolledProgramDetail }) {
  const row = program.leaderboard.rows.find((entry) => entry.viewer);
  return (
    <section className="flex h-full min-w-0 flex-col gap-3 border border-ink/20 p-5 dark:border-paper/20" aria-labelledby="leaderboard-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="leaderboard-heading" className="text-lg font-medium">
          Leaderboard
        </h2>
        <p className="text-sm font-medium">Your rank {program.leaderboard.position}</p>
      </div>
      {row ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-ink/15 dark:border-paper/15">
                <th scope="col" className="px-3 py-2 font-medium">Rank</th>
                <th scope="col" className="px-3 py-2 font-medium">Student</th>
                <th scope="col" className="px-3 py-2 font-medium">G-points</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-moss-100 text-ink">
                <td className="px-3 py-3">{row.position}</td>
                <td className="px-3 py-3 font-bold">{row.name}</td>
                <td className="px-3 py-3 font-bold">{row.gPoints}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-ink/70 dark:text-paper/70">No students are on the leaderboard yet.</p>
      )}
    </section>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4 fill-current">
      <path d="M6 8V6a4 4 0 1 1 8 0v2h1.2A1.8 1.8 0 0 1 17 9.8v7.4a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 17.2V9.8A1.8 1.8 0 0 1 4.8 8H6Zm1.6 0h4.8V6a2.4 2.4 0 1 0-4.8 0v2Z" />
    </svg>
  );
}

function OrganisationBox({ label, name }: { label: string; name: string }) {
  return (
    <div className="border-2 border-ink p-4 dark:border-paper">
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-2 font-medium">{name}</p>
    </div>
  );
}

function StudentOrganisations({ program }: { program: EnrolledProgramDetail }) {
  const primary = program.organisations.find((organisation) => organisation.role === "PRIMARY");
  const secondary = program.organisations.find((organisation) => organisation.role === "SECONDARY");
  const locked = !program.organisationsUnlocked;
  return (
    <section className="flex h-full flex-col gap-4 border border-ink/20 p-5 dark:border-paper/20">
      <div className="grid gap-3 sm:grid-cols-2">
        <OrganisationBox label="Primary organisation" name={primary?.name ?? "Not chosen"} />
        <OrganisationBox label="Secondary organisation" name={secondary?.name ?? "Not chosen"} />
      </div>
      {locked ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled
            className={`inline-flex h-10 items-center justify-center gap-2 border border-ink/20 px-4 text-sm font-medium disabled:opacity-100 dark:border-paper/20 ${buttonCorners} ${focusRing}`}
          >
            <LockIcon />
            Locked
          </button>
          {primary && secondary ? <OrganisationChangeRequest programId={program.id} requested={program.organisationChangeRequested} /> : null}
        </div>
      ) : null}
      {movedOrganisationCount(program.organisationChanges) > 0 ? (
        <div className="border-2 border-ink p-4 dark:border-paper">
          <p className="text-sm font-medium">Other organisation</p>
          <div className="mt-3">
            <OrganisationChangeHistory
              changes={program.organisationChanges.filter((change) => change.pullRequests.length > 0)}
              labelId={`student-org-changes-${program.id}`}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function SprintSequence({ program }: { program: EnrolledProgramDetail }) {
  return (
    <div className="flex flex-col gap-10">
      <div className="grid items-stretch gap-6 lg:grid-cols-2">
        <StudentOrganisations program={program} />
        <Leaderboard program={program} />
      </div>

      <ol className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <li>
          <Link
            href={`/student/programs/${program.id}/prep`}
            className={`flex h-full min-h-52 flex-col bg-ink p-5 text-paper ${buttonCorners} ${focusRing}`}
          >
            <span className="w-fit bg-moss-100 px-2.5 py-1 text-xs font-medium text-ink">
              {program.prep.qualified ? "Completed" : "Optional"}
            </span>
            <span className="mt-5 flex items-start justify-between gap-3 text-base font-medium">
              <span>Pre Month Prep</span>
              <span aria-hidden="true">›</span>
            </span>
            <span className="mt-auto pt-8 text-sm text-paper/75">{program.prep.rangeLabel}</span>
            <span className="mt-3 text-sm text-paper/75">Completing it brings additional benefits.</span>
          </Link>
        </li>
        {program.months.map((month) => (
            <li key={month.id}>
              {month.locked ? (
                <div className="flex h-full min-h-52 flex-col border border-ink/20 p-5 dark:border-paper/20">
                  <span className="w-fit border border-ink/20 px-2.5 py-1 text-xs font-medium dark:border-paper/25">Locked</span>
                  <span className="mt-5 text-base font-medium">{month.sprintName}</span>
                  <p className="mt-auto pt-8 text-sm leading-6 text-ink/75 dark:text-paper/75">
                    Qualify the previous sprint with your primary organisation, or ask an administrator to approve this sprint.
                  </p>
                </div>
              ) : (
                <Link
                  href={`/student/programs/${program.id}/sprints/${month.id}`}
                  className={`flex h-full min-h-52 flex-col bg-ink p-5 text-paper ${buttonCorners} ${focusRing}`}
                >
                  <span className="w-fit bg-moss-100 px-2.5 py-1 text-xs font-medium text-ink">
                    {month.qualified ? "Qualified" : `${month.submitted} of ${month.monthlyPullRequests}`}
                  </span>
                  <span className="mt-5 flex items-start justify-between gap-3 text-base font-medium">
                    <span>{month.sprintName}</span>
                    <span aria-hidden="true">›</span>
                  </span>
                  <span className="mt-auto pt-8 text-4xl font-semibold text-moss-100">{month.monthNumber}</span>
                  <span className="mt-3 text-sm text-paper/75">{month.weeklyPullRequests} pull requests each week</span>
                </Link>
              )}
            </li>
          ))}
      </ol>
    </div>
  );
}
