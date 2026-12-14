import { organisationChangeCounts, type OrganisationChangeView } from "@/lib/student/organisation-change";

export function OrganisationChangeHistory({
  changes,
  labelId,
  hideWhenEmpty = false,
  subject = "student",
}: {
  changes: OrganisationChangeView[];
  labelId: string;
  hideWhenEmpty?: boolean;
  subject?: "student" | "mentor";
}) {
  if (hideWhenEmpty && changes.length === 0) {
    return null;
  }
  const counts = organisationChangeCounts(changes);
  return (
    <section className="flex flex-col gap-3" aria-labelledby={labelId}>
      <h3 id={labelId} className="text-sm font-medium">
        Organisation changes: {counts.times}
        {counts.organisations > 0
          ? ` · ${counts.organisations} previous ${counts.organisations === 1 ? "organisation" : "organisations"}`
          : ""}
      </h3>
      {changes.length === 0 ? (
        <p className="text-sm text-ink/70 dark:text-paper/70">No organisation has been replaced for this {subject}.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {changes.map((change) => (
            <li key={change.id} className="border border-ink/15 p-3 dark:border-paper/20">
              <p className="text-sm font-medium">{change.changedAt}</p>
              <p className="mt-1 text-sm text-ink/70 dark:text-paper/70">
                Previous {change.removedNames.join(", ")}.{" "}
                {change.nextSummary ?? (
                  <>
                    Primary is now {change.nextPrimaryName}. Secondary is now {change.nextSecondaryName}.
                  </>
                )}
              </p>
              {change.pullRequests.length === 0 ? (
                <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">No pull requests moved to Other organisation.</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-2">
                  {change.pullRequests.map((row) => (
                    <li key={`${change.id}-${row.url}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                      <a href={row.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                        {row.repository}
                      </a>
                      <span>{row.organisationName}</span>
                      <span className="font-medium">{row.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
