import type { AnalysisGroupRow, ProgramAnalysis } from "@/lib/superadmin/program-analysis";

const seriesStyles = [
  { key: "enrolled", label: "Enrolled", bar: "fill-ink/25 dark:fill-paper/30", dot: "bg-ink/25 dark:bg-paper/30" },
  { key: "studentsRaised", label: "Raised a PR", bar: "fill-moss-700 dark:fill-moss-300", dot: "bg-moss-700 dark:bg-moss-300" },
  { key: "studentsMerged", label: "Merged a PR", bar: "fill-moss-900 dark:fill-moss-100", dot: "bg-moss-900 dark:bg-moss-100" },
] as const;

function percentLabel(part: number, whole: number): string {
  if (whole === 0) {
    return "0%";
  }
  return `${Math.round((part / whole) * 100)}%`;
}

function StatCard({ label, value, detail }: { label: string; value: number; detail?: string }) {
  return (
    <div className="flex flex-col gap-1 border border-ink/15 p-4 dark:border-paper/15">
      <p className="text-sm text-ink/70 dark:text-paper/70">{label}</p>
      <p className="text-3xl font-semibold tabular-nums">{value}</p>
      {detail ? <p className="text-sm text-ink/70 dark:text-paper/70">{detail}</p> : null}
    </div>
  );
}

function SeriesLegend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {seriesStyles.map((series) => (
        <li key={series.key} className="flex items-center gap-2">
          <span aria-hidden="true" className={`size-2.5 ${series.dot}`} />
          {series.label}
        </li>
      ))}
    </ul>
  );
}

/** Grouped horizontal bars: enrolled, students who raised, and students who merged for each group. */
function GroupBars({ title, rows, groupNoun }: { title: string; rows: AnalysisGroupRow[]; groupNoun: string }) {
  const max = Math.max(1, ...rows.map((row) => row.enrolled));
  const barHeight = 14;
  const barGap = 4;
  const groupGap = 18;
  const groupHeight = seriesStyles.length * (barHeight + barGap) - barGap;
  const width = 560;
  const labelWidth = 150;
  const valueWidth = 44;
  const plotWidth = width - labelWidth - valueWidth;
  const height = rows.length * (groupHeight + groupGap) - groupGap;

  if (rows.length === 0) {
    return (
      <section className="flex flex-col gap-3 border border-ink/15 p-4 sm:p-5 dark:border-paper/15">
        <h2 className="text-lg font-medium">{title}</h2>
        <p className="text-sm text-ink/70 dark:text-paper/70">No enrolled students yet.</p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 border border-ink/15 p-4 sm:p-5 dark:border-paper/15">
      <h2 className="text-lg font-medium">{title}</h2>
      <SeriesLegend />
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[480px]"
          role="img"
          aria-label={rows
            .map(
              (row) =>
                `${row.label}: ${row.enrolled} enrolled, ${row.studentsRaised} raised a pull request, ${row.studentsMerged} merged one`,
            )
            .join("; ")}
        >
          {rows.map((row, groupIndex) => {
            const top = groupIndex * (groupHeight + groupGap);
            const values = [row.enrolled, row.studentsRaised, row.studentsMerged];
            return (
              <g key={row.label}>
                <text
                  x={labelWidth - 10}
                  y={top + groupHeight / 2 + 4}
                  textAnchor="end"
                  className="fill-ink text-[12px] font-medium dark:fill-paper"
                >
                  {row.label.length > 22 ? `${row.label.slice(0, 21)}…` : row.label}
                </text>
                {seriesStyles.map((series, seriesIndex) => {
                  const value = values[seriesIndex] ?? 0;
                  const y = top + seriesIndex * (barHeight + barGap);
                  const length = Math.max(value > 0 ? 3 : 0, (value / max) * plotWidth);
                  return (
                    <g key={series.key}>
                      <rect x={labelWidth} y={y} width={plotWidth} height={barHeight} className="fill-ink/5 dark:fill-paper/10" />
                      <rect x={labelWidth} y={y} width={length} height={barHeight} className={series.bar} />
                      <text
                        x={labelWidth + length + 6}
                        y={y + barHeight - 3}
                        className="fill-ink/80 text-[11px] tabular-nums dark:fill-paper/80"
                      >
                        {value}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{title} numbers</caption>
        <thead>
          <tr className="border-b border-ink/15 text-left dark:border-paper/15">
            <th scope="col" className="py-2 pr-3 font-medium">
              {groupNoun}
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">
              Enrolled
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">
              Raised a PR
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">
              Merged a PR
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">
              PRs raised
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              PRs merged
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-ink/10 dark:border-paper/10">
              <th scope="row" className="py-2 pr-3 text-left font-normal">
                {row.label}
              </th>
              <td className="py-2 pr-3 text-right tabular-nums">{row.enrolled}</td>
              <td className="py-2 pr-3 text-right tabular-nums">
                {row.studentsRaised} <span className="text-ink/70 dark:text-paper/70">({percentLabel(row.studentsRaised, row.enrolled)})</span>
              </td>
              <td className="py-2 pr-3 text-right tabular-nums">
                {row.studentsMerged} <span className="text-ink/70 dark:text-paper/70">({percentLabel(row.studentsMerged, row.enrolled)})</span>
              </td>
              <td className="py-2 pr-3 text-right tabular-nums">{row.pullRequestsRaised}</td>
              <td className="py-2 text-right tabular-nums">{row.pullRequestsMerged}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Enrolled → chose organisations → raised → merged, as full-width bars. */
function Funnel({ totals }: { totals: ProgramAnalysis["totals"] }) {
  const steps = [
    { label: "Enrolled", value: totals.enrolled },
    { label: "Chose organisations", value: totals.choseOrganisations },
    { label: "Raised a pull request", value: totals.studentsRaised },
    { label: "Merged a pull request", value: totals.studentsMerged },
  ];
  const max = Math.max(1, totals.enrolled);
  return (
    <section className="flex flex-col gap-3 border border-ink/15 p-4 sm:p-5 dark:border-paper/15">
      <h2 className="text-lg font-medium">Student journey</h2>
      <ul className="flex flex-col gap-2">
        {steps.map((step) => (
          <li key={step.label} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span>{step.label}</span>
              <span className="tabular-nums">
                {step.value} <span className="text-ink/70 dark:text-paper/70">({percentLabel(step.value, max)})</span>
              </span>
            </div>
            <div className="h-3 w-full bg-ink/5 dark:bg-paper/10">
              <div
                className="h-full bg-moss-700 dark:bg-moss-300"
                style={{ width: `${Math.max(step.value > 0 ? 1 : 0, (step.value / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OrganisationChoices({ choices }: { choices: { label: string; count: number }[] }) {
  const max = Math.max(1, ...choices.map((choice) => choice.count));
  return (
    <section className="flex flex-col gap-3 border border-ink/15 p-4 sm:p-5 dark:border-paper/15">
      <h2 className="text-lg font-medium">Organisations students chose</h2>
      {choices.length === 0 ? (
        <p className="text-sm text-ink/70 dark:text-paper/70">No organisation choices yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {choices.map((choice) => (
            <li key={choice.label} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span>{choice.label}</span>
                <span className="tabular-nums">{choice.count}</span>
              </div>
              <div className="h-3 w-full bg-ink/5 dark:bg-paper/10">
                <div className="h-full bg-moss-900 dark:bg-moss-100" style={{ width: `${(choice.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ProgramAnalysisBoard({ analysis }: { analysis: ProgramAnalysis }) {
  const { totals } = analysis;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Students enrolled" value={totals.enrolled} detail={`${totals.campuses} campuses · ${totals.products} products`} />
        <StatCard
          label="Students who raised a PR"
          value={totals.studentsRaised}
          detail={`${percentLabel(totals.studentsRaised, totals.enrolled)} of enrolled`}
        />
        <StatCard
          label="Students with a merged PR"
          value={totals.studentsMerged}
          detail={`${percentLabel(totals.studentsMerged, totals.enrolled)} of enrolled`}
        />
        <StatCard
          label="Pull requests raised"
          value={totals.pullRequestsRaised}
          detail={`${totals.pullRequestsMerged} merged (${percentLabel(totals.pullRequestsMerged, totals.pullRequestsRaised)})`}
        />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Mentors enrolled" value={totals.mentors} />
        <StatCard label="Pods" value={totals.pods} />
        <StatCard label="PRs merged" value={totals.pullRequestsMerged} />
        <StatCard label="Chose organisations" value={totals.choseOrganisations} detail={`${percentLabel(totals.choseOrganisations, totals.enrolled)} of enrolled`} />
      </div>
      <Funnel totals={totals} />
      <GroupBars title="Campus performance" rows={analysis.campuses} groupNoun="Campus" />
      <GroupBars title="Product performance" rows={analysis.products} groupNoun="Product" />
      <OrganisationChoices choices={analysis.organisationChoices} />
    </div>
  );
}
