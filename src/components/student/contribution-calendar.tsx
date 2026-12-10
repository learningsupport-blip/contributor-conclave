import type { GitHubContributionCalendar } from "@/lib/github";

const levelClass = [
  "border border-ink/70 dark:border-paper/50",
  "bg-moss-500",
  "bg-moss-700 dark:bg-moss-300",
  "bg-moss-900 dark:bg-moss-100",
  "bg-ink dark:bg-paper",
];

function weekMonthLabels(days: { date: string }[]): { week: number; name: string }[] {
  const labels: { week: number; name: string }[] = [];
  let previous = "";
  days.forEach((day, index) => {
    const month = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(new Date(`${day.date}T00:00:00Z`));
    if (month === previous) {
      return;
    }
    previous = month;
    labels.push({ week: Math.floor(index / 7), name: month });
  });
  return labels;
}

function level(count: number, max: number): number {
  if (count <= 0 || max <= 0) {
    return 0;
  }
  const ratio = count / max;
  if (ratio <= 0.25) {
    return 1;
  }
  if (ratio <= 0.5) {
    return 2;
  }
  if (ratio <= 0.75) {
    return 3;
  }
  return 4;
}

export function ContributionCalendar({
  calendar,
  months = false,
}: {
  calendar: GitHubContributionCalendar;
  months?: boolean;
}) {
  const max = calendar.days.reduce((highest, day) => Math.max(highest, day.count), 0);
  const monthLabels = months ? weekMonthLabels(calendar.days) : [];

  return (
    <figure className="relative flex w-full min-w-0 flex-col gap-4">
      <div className={months ? "min-w-0 overflow-visible" : "overflow-x-auto"}>
        <div className="flex gap-2">
          <div aria-hidden="true" className="grid shrink-0 grid-rows-7 gap-[3px] text-[10px] leading-3 text-ink/70 dark:text-paper/70">
            <span />
            <span>Mon</span>
            <span />
            <span>Wed</span>
            <span />
            <span>Fri</span>
            <span />
          </div>
          <div className="min-w-0">
            <div aria-hidden="true" className="grid w-max grid-flow-col grid-rows-7 gap-[3px]">
              {calendar.days.map((day) => {
                const shade = level(day.count, max);
                const empty = months ? "bg-ink/10 dark:bg-paper/15" : levelClass[0];
                return (
                  <span
                    key={day.date}
                    title={`${day.date}: ${day.count}`}
                    className={`size-3 rounded-[3px] ${shade === 0 ? empty : levelClass[shade]}`}
                  />
                );
              })}
            </div>
            {months ? (
              <div aria-hidden="true" className="relative mt-2 h-4 text-[10px] text-ink/70 dark:text-paper/70">
                {monthLabels.map((label) => (
                  <span key={label.week} className="absolute whitespace-nowrap" style={{ left: `calc(${label.week} * (0.75rem + 3px))` }}>
                    {label.name}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <div className="absolute size-px overflow-clip">
        <table className="sr-only">
          <caption>Daily contributions</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Contributions</th>
            </tr>
          </thead>
          <tbody>
            {calendar.days.map((day) => (
              <tr key={day.date}>
                <th scope="row">
                  <time dateTime={day.date}>{day.date}</time>
                </th>
                <td>{day.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
