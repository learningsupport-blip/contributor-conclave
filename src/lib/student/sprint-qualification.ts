export const DEFAULT_MONTHLY_PULL_REQUESTS = 8;
export const DEFAULT_WEEKLY_PULL_REQUESTS = 2;

export type QualificationWeek = {
  weekNumber: number;
  startsOn: string;
  endsOn: string;
  submitted: number;
  target: number;
};

export type SprintQualification = {
  submitted: number;
  required: number;
  weeklyTarget: number;
  qualified: boolean;
  open: boolean;
  weeks: QualificationWeek[];
};

function inRange(day: string, start: string, end: string): boolean {
  return day >= start && day <= end;
}

/** Monthly total qualifies the student. A missed week still counts when the pull request is submitted before the sprint ends. */
export function qualifySprint(input: {
  startsOn: string;
  endsOn: string;
  monthlyPullRequests: number;
  weeklyPullRequests: number;
  weeks: { weekNumber: number; startsOn: string; endsOn: string }[];
  submittedOn: string[];
  today: string;
}): SprintQualification {
  const inSprint = input.submittedOn.filter((day) => inRange(day, input.startsOn, input.endsOn));
  const weeks = input.weeks.map((week) => ({
    weekNumber: week.weekNumber,
    startsOn: week.startsOn,
    endsOn: week.endsOn,
    submitted: inSprint.filter((day) => inRange(day, week.startsOn, week.endsOn)).length,
    target: input.weeklyPullRequests,
  }));

  return {
    submitted: inSprint.length,
    required: input.monthlyPullRequests,
    weeklyTarget: input.weeklyPullRequests,
    qualified: inSprint.length >= input.monthlyPullRequests,
    open: input.today <= input.endsOn,
    weeks,
  };
}

/** A sprint stays locked until the previous step qualified, or a waiver names this sprint. The previous step for the first sprint is Pre Month Prep. */
export function sprintIsLocked(index: number, previousQualified: boolean, granted: boolean): boolean {
  void index;
  return !previousQualified && !granted;
}
