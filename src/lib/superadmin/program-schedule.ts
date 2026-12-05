export const PROGRAM_MONTH_LIMIT = 12;

/** One submitted pull request marks Pre Month Prep complete. The step stays optional and does not lock a sprint. */
export const PREP_PULL_REQUESTS = 1;

export type PrepWindow = {
  startsOn: string;
  endsOn: string;
  rangeLabel: string;
};

/** Ends on the last day before the program's start month. A December program accepts anything raised till 30 Nov. */
export function prepWindow(startsOn: Date): PrepWindow {
  const first = new Date(Date.UTC(startsOn.getUTCFullYear(), startsOn.getUTCMonth() - 1, 1));
  const last = new Date(Date.UTC(startsOn.getUTCFullYear(), startsOn.getUTCMonth(), 0));
  return {
    startsOn: formatIsoDate(first),
    endsOn: formatIsoDate(last),
    rangeLabel: `Till ${formatDay(last)}`,
  };
}

/** Any pull request raised on or before the window's last day counts. There is no lower bound. */
export function prepRaisedInWindow(raisedOn: string, window: PrepWindow): boolean {
  return raisedOn <= window.endsOn;
}

export type SprintSchedule = {
  sprintName: string;
  calendarYear: number;
  calendarMonth: number;
  startDay: number;
};

export type SprintWeek = {
  weekNumber: number;
  label: string;
  startsOn: string;
  endsOn: string;
};

export function dateFallsInWeek(date: string, week: SprintWeek): boolean {
  return date >= week.startsOn && date <= week.endsOn;
}

export type SprintTimeline = {
  rangeLabel: string;
  startsOn: string;
  endsOn: string;
  weeks: SprintWeek[];
};

const dayLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function calendarDate(year: number, month: number, day: number): Date | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date;
}

function addDays(date: Date, days: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days));
}

function plusOneMonth(date: Date): Date {
  const monthIndex = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear() + Math.floor(monthIndex / 12);
  const month = monthIndex % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

export function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    return null;
  }
  return calendarDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

export function formatIsoDate(date: Date): string {
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${month}-${day}`;
}

const kolkataDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function todayInKolkata(now = new Date()): string {
  return kolkataDay.format(now);
}

/** The end date is still open. The program is complete on the following Asia/Kolkata day. */
export function programHasEnded(endsOn: Date, now = new Date()): boolean {
  return todayInKolkata(now) > formatIsoDate(endsOn);
}

export function openEnrollmentDate(now = new Date()): Date {
  return new Date(`${todayInKolkata(now)}T00:00:00.000Z`);
}

export function enrollmentClosedMessage(program: { active: boolean; endsOn: Date }, now = new Date()): string | null {
  if (!program.active) {
    return "This program is unpublished.";
  }
  if (programHasEnded(program.endsOn, now)) {
    return "This program has ended.";
  }
  return null;
}

export function formatDay(date: Date): string {
  return dayLabel.format(date);
}

export function formatRange(start: Date, end: Date): string {
  return `${formatDay(start)} – ${formatDay(end)}`;
}

/** One sprint for each month from the start date through the end date, using the start day. */
export function schedulesForRange(
  start: Date,
  end: Date,
): { ok: true; schedules: SprintSchedule[] } | { ok: false; message: string } {
  if (end.getTime() < start.getTime()) {
    return { ok: false, message: "The end date must be on or after the start date." };
  }

  const schedules: SprintSchedule[] = [];
  let cursor = start;
  while (cursor.getTime() <= end.getTime()) {
    if (schedules.length >= PROGRAM_MONTH_LIMIT) {
      return { ok: false, message: "A program can run for 12 months or fewer." };
    }
    const index = schedules.length + 1;
    schedules.push({
      sprintName: `Sprint ${index}`,
      calendarYear: cursor.getUTCFullYear(),
      calendarMonth: cursor.getUTCMonth() + 1,
      startDay: cursor.getUTCDate(),
    });
    const next = plusOneMonth(cursor);
    if (next.getTime() <= cursor.getTime()) {
      return { ok: false, message: "Choose a valid end date." };
    }
    cursor = next;
  }

  return schedules.length > 0 ? { ok: true, schedules } : { ok: false, message: "Choose a program start and end date." };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Inclusive length. A range shorter than one full month is counted in days. */
export function programDurationLabel(start: Date, end: Date): string {
  if (end.getTime() < start.getTime()) {
    return "";
  }
  const fullMonthEnd = addDays(plusOneMonth(start), -1);
  if (end.getTime() < fullMonthEnd.getTime()) {
    const days = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
    return `${days} ${days === 1 ? "day" : "days"}`;
  }
  const range = schedulesForRange(start, end);
  if (!range.ok) {
    return "";
  }
  const count = range.schedules.length;
  return `${count} ${count === 1 ? "month" : "months"}`;
}

export function describeSprints(
  schedules: SprintSchedule[],
  endsOn?: Date,
): { ok: true; sprints: SprintTimeline[] } | { ok: false; message: string } {
  if (schedules.length === 0) {
    return { ok: false, message: "Choose a program duration." };
  }

  const starts: Date[] = [];
  for (const schedule of schedules) {
    const start = calendarDate(schedule.calendarYear, schedule.calendarMonth, schedule.startDay);
    if (!start) {
      return { ok: false, message: "Choose a real start day for that month." };
    }
    const previous = starts.at(-1);
    if (previous && start.getTime() <= previous.getTime()) {
      return { ok: false, message: "Each month must start after the previous month." };
    }
    starts.push(start);
  }

  const sprints = starts.map((start, index) => {
    const next = starts[index + 1] ?? plusOneMonth(start);
    const naturalEnd = addDays(next, -1);
    const end = endsOn && index === starts.length - 1 && endsOn.getTime() < naturalEnd.getTime() ? endsOn : naturalEnd;
    const weeks: SprintWeek[] = [];
    let cursor = start;
    let weekNumber = 1;
    while (cursor.getTime() <= end.getTime() && weekNumber <= 4) {
      const weekEndCandidate = addDays(cursor, 6);
      const weekEnd = weekNumber === 4 || weekEndCandidate.getTime() > end.getTime() ? end : weekEndCandidate;
      weeks.push({
        weekNumber,
        label: `${dayLabel.format(cursor)} – ${dayLabel.format(weekEnd)}`,
        startsOn: formatIsoDate(cursor),
        endsOn: formatIsoDate(weekEnd),
      });
      cursor = addDays(weekEnd, 1);
      weekNumber += 1;
    }
    return {
      rangeLabel: `${dayLabel.format(start)} – ${dayLabel.format(end)}`,
      startsOn: formatIsoDate(start),
      endsOn: formatIsoDate(end),
      weeks,
    };
  });

  return { ok: true, sprints };
}
