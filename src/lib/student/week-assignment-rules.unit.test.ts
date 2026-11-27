import { describe, expect, it } from "vitest";

import { weekAssignmentError } from "@/lib/student/week-assignment-rules";

describe("week assignment dates", () => {
  const sprint = { sprintStartsOn: "2026-12-01", sprintEndsOn: "2026-12-31" };

  it("accepts a pull request raised between the sprint start and today, including one counted toward an earlier week", () => {
    expect(weekAssignmentError({ ...sprint, raisedOn: "2026-12-10", today: "2026-12-10" })).toBeNull();
    expect(weekAssignmentError({ ...sprint, raisedOn: "2026-12-01", today: "2026-12-10" })).toBeNull();
    expect(weekAssignmentError({ ...sprint, raisedOn: "2026-12-08", today: "2026-12-10" })).toBeNull();
  });

  it("rejects a pull request raised before the sprint starts", () => {
    expect(weekAssignmentError({ ...sprint, raisedOn: "2026-11-30", today: "2026-12-10" })).toBe(
      "This pull request was raised before this sprint started.",
    );
  });

  it("rejects assignments to a sprint that has not started or has already ended", () => {
    expect(weekAssignmentError({ ...sprint, raisedOn: "2026-12-02", today: "2026-11-27" })).toBe("This sprint has not started.");
    expect(weekAssignmentError({ ...sprint, raisedOn: "2026-12-20", today: "2027-01-02" })).toBe(
      "You cannot add a pull request to a previous sprint.",
    );
  });
});
