import { describe, expect, it } from "vitest";

import {
  linkedOrganisationLimitMessage,
  parseLinkedOrganisationLimit,
  programSchema,
  sprintDesignSchema,
  timelineItemSchema,
} from "@/lib/superadmin/program-validation";

const productId = "6f1e6d6a-3c2b-4a19-9d0e-1a2b3c4d5e6f";

describe("program validation", () => {
  it("requires a name and at least one product", () => {
    const parsed = programSchema.safeParse({
      name: "  Campus Sprint  ",
      productIds: [productId, productId],
      startsOn: "2026-11-15",
      endsOn: "2027-03-14",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Campus Sprint");
      expect(parsed.data.productIds).toEqual([productId]);
      expect(parsed.data.startsOn.toISOString().slice(0, 10)).toBe("2026-11-15");
      expect(parsed.data.endsOn.toISOString().slice(0, 10)).toBe("2027-03-14");
    }

    expect(programSchema.safeParse({ name: "", productIds: [productId], startsOn: "2026-11-15", endsOn: "2027-03-14" }).success).toBe(false);
    expect(programSchema.safeParse({ name: "Campus Sprint", productIds: [], startsOn: "2026-11-15", endsOn: "2027-03-14" }).success).toBe(false);
    expect(programSchema.safeParse({ name: "Campus Sprint", productIds: [productId], startsOn: "2026-11-15", endsOn: "2026-11-01" }).success).toBe(false);
  });

  it("accepts a linked organisation limit from 1 to 200", () => {
    expect(parseLinkedOrganisationLimit("40")).toBe(40);
    expect(parseLinkedOrganisationLimit(200)).toBe(200);
    expect(parseLinkedOrganisationLimit("0")).toBeNull();
    expect(parseLinkedOrganisationLimit("201")).toBeNull();
    expect(parseLinkedOrganisationLimit("40.5")).toBeNull();
    expect(linkedOrganisationLimitMessage(40)).toBe("Choose 40 organisations or fewer.");
    expect(linkedOrganisationLimitMessage(1)).toBe("Choose 1 organisation or fewer.");
  });

  it("keeps the weekly pull-request pace within the monthly total", () => {
    const valid = sprintDesignSchema.safeParse({
      sprintName: "Foundation",
      monthlyPullRequests: "8",
      weeklyPullRequests: "2",
      mentorMonthlyPullRequests: "8",
      mentorWeeklyPullRequests: "2",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data).toEqual({
        sprintName: "Foundation",
        monthlyPullRequests: 8,
        weeklyPullRequests: 2,
        mentorMonthlyPullRequests: 8,
        mentorWeeklyPullRequests: 2,
      });
    }
    expect(
      sprintDesignSchema.safeParse({
        sprintName: "Foundation",
        monthlyPullRequests: "8",
        weeklyPullRequests: "9",
        mentorMonthlyPullRequests: "8",
        mentorWeeklyPullRequests: "2",
      }).success,
    ).toBe(false);
    expect(
      sprintDesignSchema.safeParse({
        sprintName: "Foundation",
        monthlyPullRequests: "8",
        weeklyPullRequests: "2",
        mentorMonthlyPullRequests: "8",
        mentorWeeklyPullRequests: "9",
      }).success,
    ).toBe(false);
  });

  it("accepts a milestone on a month or a week, not both", () => {
    const monthId = "11111111-1111-4111-8111-111111111111";
    const weekId = "22222222-2222-4222-8222-222222222222";
    const month = timelineItemSchema.safeParse({
      programId: productId,
      monthId,
      weekId: "",
      name: "  Kickoff  ",
    });
    expect(month.success).toBe(true);
    if (month.success) {
      expect(month.data).toEqual({ programId: productId, monthId, weekId: undefined, name: "Kickoff" });
    }

    expect(
      timelineItemSchema.safeParse({ programId: productId, monthId, weekId, name: "Kickoff" }).success,
    ).toBe(false);
    expect(timelineItemSchema.safeParse({ programId: productId, name: "Kickoff" }).success).toBe(false);
  });
});
