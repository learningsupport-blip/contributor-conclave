import { describe, expect, it } from "vitest";

import {
  describeSprints,
  enrollmentClosedMessage,
  parseIsoDate,
  programDurationLabel,
  programHasEnded,
  schedulesForRange,
} from "@/lib/superadmin/program-schedule";

describe("program schedule", () => {
  it("calculates the months from the start and end dates", () => {
    const start = parseIsoDate("2026-11-15");
    const end = parseIsoDate("2027-03-14");
    expect(start && end).toBeTruthy();
    if (!start || !end) {
      return;
    }
    const range = schedulesForRange(start, end);
    expect(range.ok).toBe(true);
    if (!range.ok) {
      return;
    }
    expect(range.schedules).toHaveLength(4);
    expect(range.schedules.map((schedule) => [schedule.calendarYear, schedule.calendarMonth, schedule.startDay])).toEqual([
      [2026, 11, 15],
      [2026, 12, 15],
      [2027, 1, 15],
      [2027, 2, 15],
    ]);

    const described = describeSprints(range.schedules, end);
    expect(described.ok).toBe(true);
    if (!described.ok) {
      return;
    }
    expect(described.sprints[0]?.rangeLabel).toBe("15 Nov 2026 – 14 Dec 2026");
    expect(described.sprints[3]?.rangeLabel).toBe("15 Feb 2027 – 14 Mar 2027");
  });

  it("stops the last sprint on the program end date", () => {
    const start = parseIsoDate("2026-11-15");
    const end = parseIsoDate("2026-11-20");
    if (!start || !end) {
      return;
    }
    const range = schedulesForRange(start, end);
    expect(range.ok && range.schedules).toHaveLength(1);
    if (!range.ok) {
      return;
    }
    const described = describeSprints(range.schedules, end);
    expect(described.ok && described.sprints[0]?.rangeLabel).toBe("15 Nov 2026 – 20 Nov 2026");
  });

  it("keeps at most four weeks and folds extra days into the last week", () => {
    const start = parseIsoDate("2026-12-01");
    const end = parseIsoDate("2026-12-31");
    if (!start || !end) {
      return;
    }
    const range = schedulesForRange(start, end);
    expect(range.ok).toBe(true);
    if (!range.ok) {
      return;
    }
    const described = describeSprints(range.schedules, end);
    expect(described.ok).toBe(true);
    if (!described.ok) {
      return;
    }
    const weeks = described.sprints[0]?.weeks ?? [];
    expect(weeks).toHaveLength(4);
    expect(weeks.map((week) => [week.startsOn, week.endsOn])).toEqual([
      ["2026-12-01", "2026-12-07"],
      ["2026-12-08", "2026-12-14"],
      ["2026-12-15", "2026-12-21"],
      ["2026-12-22", "2026-12-31"],
    ]);
  });

  it("counts a range shorter than one month in days", () => {
    const start = parseIsoDate("2026-11-27");
    const end = parseIsoDate("2026-11-30");
    const oneDay = parseIsoDate("2026-11-27");
    const fullMonth = parseIsoDate("2026-12-26");
    if (!start || !end || !oneDay || !fullMonth) {
      return;
    }
    expect(programDurationLabel(start, end)).toBe("4 days");
    expect(programDurationLabel(start, oneDay)).toBe("1 day");
    expect(programDurationLabel(start, fullMonth)).toBe("1 month");
  });

  it("keeps a program open through its end date and closed once that date has passed", () => {
    const endsOn = parseIsoDate("2026-11-27");
    expect(endsOn).toBeTruthy();
    if (!endsOn) {
      return;
    }
    expect(programHasEnded(endsOn, new Date("2026-11-27T10:30:00.000Z"))).toBe(false);
    expect(programHasEnded(endsOn, new Date("2026-11-27T20:30:00.000Z"))).toBe(true);
    expect(enrollmentClosedMessage({ active: false, endsOn }, new Date("2026-11-01T00:00:00.000Z"))).toBe("This program is unpublished.");
    expect(enrollmentClosedMessage({ active: true, endsOn }, new Date("2026-11-27T20:30:00.000Z"))).toBe("This program has ended.");
    expect(enrollmentClosedMessage({ active: true, endsOn }, new Date("2026-11-27T10:30:00.000Z"))).toBeNull();
  });

  it("rejects an end date before the start and a range longer than 12 months", () => {
    const start = parseIsoDate("2026-11-15");
    const earlier = parseIsoDate("2026-11-01");
    const tooLong = parseIsoDate("2028-11-15");
    if (!start || !earlier || !tooLong) {
      return;
    }
    expect(schedulesForRange(start, earlier).ok).toBe(false);
    expect(schedulesForRange(start, tooLong).ok).toBe(false);
  });
});
