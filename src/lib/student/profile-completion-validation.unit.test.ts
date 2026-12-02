import { describe, expect, it } from "vitest";

import { generalProfileSchema, nonNiatProfileSchema, profileCompletionSchema } from "@/lib/student/profile-completion-validation";
import { profileCompletionAllows } from "@/lib/student/profile-completion";

const input = {
  mobileNumber: "9876543210",
  universityId: "00000000-0000-4000-8000-000000000101",
  batchId: "00000000-0000-4000-8000-000000000102",
  niatId: "NIAT-100",
  githubUsername: "OctoCat",
};

describe("profile completion navigation", () => {
  it("keeps an unfinished student on the profile form", () => {
    expect(profileCompletionAllows("/student/profile-completion")).toBe(true);
    expect(profileCompletionAllows("/mentor/profile-completion", "/mentor/profile-completion")).toBe(true);
    expect(profileCompletionAllows("/mentor/profile", "/mentor/profile-completion")).toBe(false);
    expect(profileCompletionAllows("/auth/end")).toBe(true);
    expect(profileCompletionAllows("/student/overview")).toBe(false);
    expect(profileCompletionAllows("/student/profile")).toBe(false);
    expect(profileCompletionAllows("/")).toBe(false);
  });
});

describe("profile completion validation", () => {
  it("stores a portal mobile number and a lowercase GitHub username", () => {
    const parsed = profileCompletionSchema.safeParse(input);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.mobileNumber).toBe("+919876543210");
      expect(parsed.data.githubUsername).toBe("octocat");
    }
    expect(profileCompletionSchema.safeParse({ ...input, mobileNumber: "12345" }).success).toBe(false);
    expect(profileCompletionSchema.safeParse({ ...input, universityId: "" }).success).toBe(false);
    expect(profileCompletionSchema.safeParse({ ...input, githubUsername: "not a user" }).success).toBe(false);
  });

  it("asks a Non NIAT student for a college name and an unassociated student for a mobile number", () => {
    const college = nonNiatProfileSchema.safeParse({
      mobileNumber: "9876543210",
      collegeName: "  City College  ",
      githubUsername: "City-Student",
    });
    expect(college.success).toBe(true);
    if (college.success) {
      expect(college.data).toEqual({
        mobileNumber: "+919876543210",
        collegeName: "City College",
        githubUsername: "city-student",
      });
    }
    expect(nonNiatProfileSchema.safeParse({ mobileNumber: "9876543210", collegeName: "", githubUsername: "city-student" }).success).toBe(false);

    const general = generalProfileSchema.safeParse({ mobileNumber: "9876543210", githubUsername: "Open-Student" });
    expect(general.success).toBe(true);
    if (general.success) {
      expect(general.data).toEqual({ mobileNumber: "+919876543210", githubUsername: "open-student" });
    }
  });
});
