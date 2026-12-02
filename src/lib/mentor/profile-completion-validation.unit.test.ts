import { describe, expect, it } from "vitest";

import { mentorProfileCompletionSchema } from "@/lib/mentor/profile-completion-validation";

describe("mentor profile completion validation", () => {
  it("stores an employee ID, a lowercase GitHub username, and an Indian mobile number", () => {
    const parsed = mentorProfileCompletionSchema.safeParse({
      employeeId: " EMP-1 ",
      githubUsername: "Grace-Mentor",
      mobileNumber: "9876543210",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        employeeId: "EMP-1",
        githubUsername: "grace-mentor",
        mobileNumber: "+919876543210",
      });
    }
    expect(
      mentorProfileCompletionSchema.safeParse({ employeeId: "", githubUsername: "grace", mobileNumber: "9876543210" }).success,
    ).toBe(false);
  });
});
