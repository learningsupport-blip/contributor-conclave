import { describe, expect, it } from "vitest";

import { profileDraft, profileDraftChanged, profileDraftKeys } from "@/lib/account/profile-draft";

const saved = profileDraft({
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
  niatId: "N1",
  universityName: "Analytical",
  batch: "2026",
  mobileNumber: "+919876543210",
  githubUsername: "ada",
  employeeId: "E1",
});

describe("profile draft changes", () => {
  it("starts unchanged for a student, mentor, and account profile", () => {
    expect(profileDraftChanged(saved, saved, profileDraftKeys({ showStudent: true, showMentor: false }))).toBe(false);
    expect(profileDraftChanged(saved, saved, profileDraftKeys({ showStudent: false, showMentor: true }))).toBe(false);
    expect(profileDraftChanged(saved, saved, profileDraftKeys({ showStudent: false, showMentor: false }))).toBe(false);
  });

  it("treats any edited student, mentor, or account field as a change", () => {
    const studentKeys = profileDraftKeys({ showStudent: true, showMentor: false });
    const mentorKeys = profileDraftKeys({ showStudent: false, showMentor: true });
    const accountKeys = profileDraftKeys({ showStudent: false, showMentor: false });

    expect(profileDraftChanged(saved, { ...saved, batch: "2027" }, studentKeys)).toBe(true);
    expect(
      profileDraftChanged(saved, { ...saved, universityId: "campus-2" }, profileDraftKeys({ showStudent: true, showMentor: false, niatCampus: true })),
    ).toBe(true);
    expect(profileDraftChanged(saved, { ...saved, employeeId: "E2" }, mentorKeys)).toBe(true);
    expect(profileDraftChanged(saved, { ...saved, email: "ada@other.com" }, accountKeys)).toBe(true);
  });

  it("ignores a mentor employee id when the profile is a student", () => {
    const studentKeys = profileDraftKeys({ showStudent: true, showMentor: false });
    expect(profileDraftChanged(saved, { ...saved, employeeId: "E2" }, studentKeys)).toBe(false);
  });
});
