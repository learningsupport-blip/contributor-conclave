import { describe, expect, it } from "vitest";

import { liveContributionStatus } from "@/lib/github/contribution-status";

describe("live contribution status", () => {
  it("treats a merged pull request as merged even when GitHub also marks it closed", () => {
    expect(liveContributionStatus({ merged: true, state: "closed" })).toBe("merged");
  });

  it("treats a closed unmerged pull request as closed and an open one as open", () => {
    expect(liveContributionStatus({ merged: false, state: "closed" })).toBe("closed");
    expect(liveContributionStatus({ merged: false, state: "open" })).toBe("open");
  });
});
