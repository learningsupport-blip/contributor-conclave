import { describe, expect, it } from "vitest";

import { mentorProfileEditSchema, studentProfileEditSchema } from "@/lib/account/profile-schema";

describe("profile edits", () => {
  it("keeps a student name and clears optional details that were left blank", () => {
    const parsed = studentProfileEditSchema.safeParse({
      firstName: " Ada ",
      lastName: "Lovelace",
      email: "Ada@Example.com",
      niatId: "",
      universityName: "",
      batch: "",
      mobileNumber: "",
      githubUsername: "Ada-Codes",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toMatchObject({
        firstName: "Ada",
        email: "ada@example.com",
        niatId: null,
        mobileNumber: null,
        githubUsername: "ada-codes",
      });
    }
  });

  it("requires a mentor employee ID", () => {
    expect(
      mentorProfileEditSchema.safeParse({
        firstName: "Grace",
        lastName: "Hopper",
        email: "grace@example.com",
        employeeId: " ",
        mobileNumber: "9876543210",
        githubUsername: "",
      }).success,
    ).toBe(false);
  });
});
