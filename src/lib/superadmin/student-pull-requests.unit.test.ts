import { describe, expect, it } from "vitest";

import { contributionStatsLabel, summariseStudentPullRequests } from "@/lib/superadmin/student-pull-requests";

describe("student pull request summaries", () => {
  it("counts raised, merged, and closed pull requests", () => {
    expect(
      summariseStudentPullRequests([
        { status: "Open" },
        { status: "Merged" },
        { status: "Merged" },
        { status: "Closed" },
      ]),
    ).toEqual({ raised: 4, merged: 2, closed: 1 });
    expect(contributionStatsLabel({ raised: 3, merged: 2, closed: 1 })).toBe("3 Raised 2 merged 1 closed");
  });
});
