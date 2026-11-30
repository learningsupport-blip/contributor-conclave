import Link from "next/link";

import { OrganisationChangeRequest } from "@/components/student/organisation-change-request";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import type { EnrolledProgramDetail } from "@/lib/student/programs";

function StudentOrganisations({ program }: { program: EnrolledProgramDetail }) {
  const primary = program.organisations.find((organisation) => organisation.role === "PRIMARY");
  const secondary = program.organisations.find((organisation) => organisation.role === "SECONDARY");
  return (
    <section className="grid gap-3 border border-ink/20 p-5 sm:grid-cols-2 dark:border-paper/20">
      <div>
        <p className="text-sm font-medium">Primary organisation</p>
        <p className="mt-1">{primary?.name ?? "Not chosen"}</p>
      </div>
      <div>
        <p className="text-sm font-medium">Secondary organisation</p>
        <p className="mt-1">{secondary?.name ?? "Not chosen"}</p>
      </div>
      <p className="text-sm text-ink/70 sm:col-span-2 dark:text-paper/70">
        {program.organisationsUnlocked
          ? "Unlocked. An administrator can change these from the approved organisations."
          : "Organisation locked. Weekly pull requests for each month are submitted to the primary organisation."}
      </p>
      {primary && secondary && !program.organisationsUnlocked ? (
        <OrganisationChangeRequest programId={program.id} requested={program.organisationChangeRequested} />
      ) : null}
    </section>
  );
}

export function SprintSequence({ program }: { program: EnrolledProgramDetail }) {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex items-center gap-3 border-b border-ink/15 pb-4 dark:border-paper/15">
        <Link
          href="/student/overview"
          aria-label="Back to overview"
          className={`inline-flex size-9 items-center justify-center border border-ink/20 dark:border-paper/25 ${buttonCorners} ${focusRing}`}
        >
          <span aria-hidden="true">←</span>
        </Link>
        <p className="text-sm font-medium sm:text-base">{program.name}</p>
      </div>

      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Sprint Sequence</h1>
        <p className="max-w-3xl text-sm leading-6 text-ink/75 dark:text-paper/75">
          These sprints run in this order{program.spanLabel ? ` · ${program.spanLabel}` : ""}. Open a sprint to see its weeks. Qualification uses pull requests to your primary organisation. You have {program.gPoints} G-points.
        </p>
      </div>

      <StudentOrganisations program={program} />

      <ol className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <li>
          <Link
            href={`/student/programs/${program.id}/prep`}
            className={`flex h-full min-h-52 flex-col bg-ink p-5 text-paper ${buttonCorners} ${focusRing}`}
          >
            <span className="w-fit bg-moss-100 px-2.5 py-1 text-xs font-medium text-ink">
              {program.prep.qualified ? "Qualified" : `${program.prep.submitted} of ${program.prep.required}`}
            </span>
            <span className="mt-5 flex items-start justify-between gap-3 text-base font-medium">
              <span>Pre Month Prep</span>
              <span aria-hidden="true">›</span>
            </span>
            <span className="mt-auto pt-8 text-sm text-paper/75">{program.prep.rangeLabel}</span>
            <span className="mt-3 text-sm text-paper/75">1 pull request to open the next sprint</span>
          </Link>
        </li>
        {program.months.map((month) => (
            <li key={month.id}>
              {month.locked ? (
                <div className="flex h-full min-h-52 flex-col border border-ink/20 p-5 dark:border-paper/20">
                  <span className="w-fit border border-ink/20 px-2.5 py-1 text-xs font-medium dark:border-paper/25">Locked</span>
                  <span className="mt-5 text-base font-medium">{month.sprintName}</span>
                  <p className="mt-auto pt-8 text-sm leading-6 text-ink/75 dark:text-paper/75">
                    {month.monthNumber === 1
                      ? "Submit one pull request in Pre Month Prep to open this sprint."
                      : "Qualify the previous sprint with your primary organisation, or ask an administrator to approve this sprint."}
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
