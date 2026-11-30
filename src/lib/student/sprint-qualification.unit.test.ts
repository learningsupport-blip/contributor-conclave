import { describe, expect, it } from "vitest";

import { qualifySprint, sprintIsLocked } from "@/lib/student/sprint-qualification";
import { mergeRate, reselectionIsOpen } from "@/lib/student/program-enrollment-shared";

const weeks = [
  { weekNumber: 1, startsOn: "2026-11-15", endsOn: "2026-11-21" },
  { weekNumber: 2, startsOn: "2026-11-22", endsOn: "2026-11-28" },
  { weekNumber: 3, startsOn: "2026-11-29", endsOn: "2026-12-05" },
  { weekNumber: 4, startsOn: "2026-12-06", endsOn: "2026-12-12" },
  { weekNumber: 5, startsOn: "2026-12-13", endsOn: "2026-12-14" },
];

describe("sprint qualification", () => {
  it("qualifies from the monthly total when missed weeks are made up before the sprint ends", () => {
    const result = qualifySprint({
      startsOn: "2026-11-15",
      endsOn: "2026-12-14",
      monthlyPullRequests: 8,
      weeklyPullRequests: 2,
      weeks,
      submittedOn: [
        "2026-11-16",
        "2026-11-16",
        "2026-12-14",
        "2026-12-14",
        "2026-12-14",
        "2026-12-14",
        "2026-12-14",
        "2026-12-14",
        "2026-12-20",
      ],
      today: "2026-12-14",
    });

    expect(result.submitted).toBe(8);
    expect(result.qualified).toBe(true);
    expect(result.weeks.map((week) => week.submitted)).toEqual([2, 0, 0, 0, 6]);
    expect(result.weeks[1]?.target).toBe(2);
  });

  it("keeps the sprint open for catch-up until the end date", () => {
    const result = qualifySprint({
      startsOn: "2026-11-15",
      endsOn: "2026-12-14",
      monthlyPullRequests: 8,
      weeklyPullRequests: 2,
      weeks,
      submittedOn: ["2026-11-16"],
      today: "2026-11-30",
    });

    expect(result.qualified).toBe(false);
    expect(result.open).toBe(true);
    expect(result.submitted).toBe(1);
  });

  it("ends qualification when the sprint end date has passed", () => {
    const result = qualifySprint({
      startsOn: "2026-11-15",
      endsOn: "2026-12-14",
      monthlyPullRequests: 8,
      weeklyPullRequests: 2,
      weeks,
      submittedOn: ["2026-11-16", "2026-11-16"],
      today: "2026-12-15",
    });

    expect(result.qualified).toBe(false);
    expect(result.open).toBe(false);
  });

  it("locks a sprint until the previous step qualifies or a waiver is granted", () => {
    expect(sprintIsLocked(0, false, false)).toBe(true);
    expect(sprintIsLocked(0, true, false)).toBe(false);
    expect(sprintIsLocked(0, false, true)).toBe(false);
    expect(sprintIsLocked(1, false, false)).toBe(true);
    expect(sprintIsLocked(1, true, false)).toBe(false);
    expect(sprintIsLocked(1, false, true)).toBe(false);
  });

  it("opens reselection after February or when an administrator switches it on", () => {
    expect(mergeRate(0, 0)).toBe(0);
    expect(mergeRate(8, 2)).toBe(25);
    expect(reselectionIsOpen({ februaryEndsOn: "2027-02-14", today: "2026-11-24", programOpen: false, enrollmentOpen: false })).toBe(false);
    expect(reselectionIsOpen({ februaryEndsOn: "2027-02-14", today: "2027-02-15", programOpen: false, enrollmentOpen: false })).toBe(true);
    expect(reselectionIsOpen({ februaryEndsOn: "2027-02-14", today: "2026-11-24", programOpen: false, enrollmentOpen: true })).toBe(true);
  });
});
