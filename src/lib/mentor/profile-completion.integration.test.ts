import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import type { GitHubResult } from "@/lib/github/types";
import { completeMentorProfile, mentorProfileGate } from "@/lib/mentor/profile-completion";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@mentor-profile-completion.example";

let mentorId = "";
let otherMentorId = "";

const githubLookup = {
  async getProfile(username: string): Promise<GitHubResult<unknown>> {
    if (username === "missing-user") {
      return { ok: false, code: "invalid_account", message: "No GitHub account matches this username." };
    }
    return { ok: true, data: { login: username } };
  },
};

beforeAll(async () => {
  await removeFixtures(domain, "MentorProfile ");
  const mentor = await insertUser({
    role: "MENTOR",
    email: `mentor${domain}`,
    firstName: "Grace",
    lastName: "Hopper",
    approvalStatus: "APPROVED",
    mobileNumber: null,
  });
  const other = await insertUser({
    role: "MENTOR",
    email: `other${domain}`,
    firstName: "Ada",
    lastName: "Mentor",
    approvalStatus: "APPROVED",
    employeeId: "EMP-TAKEN",
    githubUsername: "taken-mentor",
    mobileNumber: "+919876543210",
  });
  await db.mentorProfile.update({ where: { userId: mentor.id }, data: { employeeId: null } });
  mentorId = mentor.id;
  otherMentorId = other.id;
});

afterAll(async () => {
  await removeFixtures(domain, "MentorProfile ");
});

describe("mentor profile completion", () => {
  it("keeps the mentor on profile completion until employee ID, GitHub, and mobile are saved", async () => {
    const gate = await mentorProfileGate(mentorId);
    expect(gate.required).toBe(true);
    expect(gate.complete).toBe(false);

    const rejected = await completeMentorProfile(
      mentorId,
      { employeeId: "EMP-NEW", githubUsername: "missing-user", mobileNumber: "+919876543211" },
      githubLookup,
    );
    expect(rejected.ok).toBe(false);

    const duplicateEmployee = await completeMentorProfile(
      mentorId,
      { employeeId: "EMP-TAKEN", githubUsername: "grace-mentor", mobileNumber: "+919876543211" },
      githubLookup,
    );
    expect(duplicateEmployee.ok).toBe(false);
    if (!duplicateEmployee.ok) {
      expect(duplicateEmployee.fieldErrors?.employeeId?.[0]).toMatch(/employee ID/i);
    }

    const duplicateGithub = await completeMentorProfile(
      mentorId,
      { employeeId: "EMP-NEW", githubUsername: "taken-mentor", mobileNumber: "+919876543211" },
      githubLookup,
    );
    expect(duplicateGithub.ok).toBe(false);
    if (!duplicateGithub.ok) {
      expect(duplicateGithub.fieldErrors?.githubUsername?.[0]).toMatch(/GitHub/i);
    }

    const saved = await completeMentorProfile(
      mentorId,
      { employeeId: "EMP-NEW", githubUsername: "grace-mentor", mobileNumber: "+919876543211" },
      githubLookup,
    );
    expect(saved.ok).toBe(true);

    const profile = await db.mentorProfile.findUniqueOrThrow({ where: { userId: mentorId } });
    expect(profile.employeeId).toBe("EMP-NEW");
    expect(profile.mobileNumber).toBe("+919876543211");
    const github = await db.gitHubAccount.findUniqueOrThrow({ where: { userId: mentorId } });
    expect(github.username).toBe("grace-mentor");
    await expect(mentorProfileGate(mentorId)).resolves.toMatchObject({ required: true, complete: true });
    expect(otherMentorId).toBeTruthy();
  });
});
