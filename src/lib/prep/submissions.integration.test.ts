import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import type { GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { enrollMentorInProgram } from "@/lib/mentor/program-enrollment";
import { listRaisedPullRequests } from "@/lib/superadmin/raised-pull-requests";
import { getMentorPrep, getStudentPrep, submitPrepPullRequest } from "@/lib/prep/submissions";
import { enrollInProgram, saveOrganisationChoices } from "@/lib/student/program-enrollment";
import { getEnrolledProgram } from "@/lib/student/programs";
import { createOrganisation } from "@/lib/superadmin/organisations";
import { createProduct } from "@/lib/superadmin/products";
import { createProgram } from "@/lib/superadmin/programs";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@prep-month-test.example";

let superadminId = "";
let studentId = "";
let mentorId = "";

beforeAll(async () => {
  await removeFixtures(domain, "Prep month ");
  const superadmin = await insertUser({ role: "SUPERADMIN", email: `root${domain}`, firstName: "Root", lastName: "Admin" });
  const student = await insertUser({
    role: "STUDENT",
    email: `student${domain}`,
    firstName: "Prep",
    lastName: "Student",
    githubUsername: "prep-student",
  });
  const mentor = await insertUser({
    role: "MENTOR",
    email: `mentor${domain}`,
    firstName: "Prep",
    lastName: "Mentor",
    githubUsername: "prep-mentor",
    approvalStatus: "APPROVED",
    employeeId: "prep-month-employee",
  });
  superadminId = superadmin.id;
  studentId = student.id;
  mentorId = mentor.id;
});

afterAll(async () => {
  await removeFixtures(domain, "Prep month ");
});

function pull(createdAt: string, author: string, number: number): () => Promise<GitHubResult<ValidatedPullRequest>> {
  return async () => ({
    ok: true,
    data: {
      owner: "prep-org",
      repo: "site",
      number,
      url: `https://github.com/prep-org/site/pull/${number}`,
      pullRequest: {
        number,
        title: "Prep change",
        body: null,
        state: "open",
        draft: false,
        merged: false,
        htmlUrl: `https://github.com/prep-org/site/pull/${number}`,
        authorLogin: author,
        headRef: "prep",
        baseRef: "main",
        createdAt,
        updatedAt: createdAt,
        commits: 1,
        additions: 1,
        deletions: 0,
        changedFiles: 1,
      },
    },
  });
}

describe("pre month prep", () => {
  it("keeps the first sprint open and records an optional prep pull request", async () => {
    const suffix = superadminId.slice(0, 8);
    const product = await createProduct(superadminId, {
      category: "NIAT",
      name: `Prep month ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    expect(product.ok).toBe(true);
    if (!product.ok) {
      return;
    }
    await db.studentProfile.update({ where: { userId: studentId }, data: { productId: product.data.id } });
    const organisation = await createOrganisation(superadminId, {
      name: `Prep month org ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://prep-org.example",
      repositoryUrl: "https://github.com/prep-org",
      technologies: ["React"],
    });
    const secondary = await createOrganisation(superadminId, {
      name: `Prep month side ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://prep-side.example",
      repositoryUrl: "https://github.com/prep-side",
      technologies: ["React"],
    });
    expect(organisation.ok && secondary.ok).toBe(true);
    if (!organisation.ok || !secondary.ok) {
      return;
    }
    const program = await createProgram(superadminId, {
      name: `Prep month ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [organisation.data.id, secondary.data.id],
      startsOn: new Date("2026-12-01T00:00:00.000Z"),
      endsOn: new Date("2027-02-28T00:00:00.000Z"),
    });
    expect(program.ok).toBe(true);
    if (!program.ok) {
      return;
    }
    expect((await enrollInProgram(studentId, program.data.id, true)).ok).toBe(true);
    expect((await saveOrganisationChoices(studentId, program.data.id, organisation.data.id, secondary.data.id)).ok).toBe(true);
    expect((await enrollMentorInProgram(mentorId, program.data.id, [], true)).ok).toBe(true);

    const before = await getEnrolledProgram(studentId, program.data.id);
    expect(before?.prep.startsOn).toBe("2026-11-01");
    expect(before?.prep.endsOn).toBe("2026-11-30");
    expect(before?.prep.required).toBe(1);
    expect(before?.months[0]?.locked).toBe(false);

    const tooLate = await submitPrepPullRequest(
      studentId,
      "STUDENT",
      { programId: program.data.id, organisationId: organisation.data.id, pullRequestUrl: "https://github.com/prep-org/site/pull/2" },
      { validatePullRequestUrl: pull("2026-12-02T00:00:00.000Z", "prep-student", 2) },
    );
    expect(tooLate.ok).toBe(false);

    const accepted = await submitPrepPullRequest(
      studentId,
      "STUDENT",
      { programId: program.data.id, organisationId: organisation.data.id, pullRequestUrl: "https://github.com/prep-org/site/pull/1" },
      { validatePullRequestUrl: pull("2026-11-15T00:00:00.000Z", "prep-student", 1) },
    );
    expect(accepted.ok).toBe(true);

    const earlier = await submitPrepPullRequest(
      studentId,
      "STUDENT",
      { programId: program.data.id, organisationId: organisation.data.id, pullRequestUrl: "https://github.com/prep-org/site/pull/7" },
      { validatePullRequestUrl: pull("2026-09-05T00:00:00.000Z", "prep-student", 7) },
    );
    expect(earlier.ok).toBe(true);
    const opened = await getEnrolledProgram(studentId, program.data.id);
    expect(opened?.prep.qualified).toBe(true);
    expect(opened?.months[0]?.locked).toBe(false);
    expect(opened?.months[1]?.locked).toBe(true);

    const mentorBoard = await getMentorPrep(mentorId, program.data.id);
    expect(mentorBoard?.window.startsOn).toBe("2026-11-01");
    expect(mentorBoard?.qualified).toBe(false);
    const mentorPull = await submitPrepPullRequest(
      mentorId,
      "MENTOR",
      { programId: program.data.id, organisationId: organisation.data.id, pullRequestUrl: "https://github.com/prep-org/site/pull/4" },
      { validatePullRequestUrl: pull("2026-11-20T00:00:00.000Z", "prep-mentor", 4) },
    );
    expect(mentorPull.ok).toBe(true);
    expect((await getMentorPrep(mentorId, program.data.id))?.qualified).toBe(true);
    const managed = await listRaisedPullRequests(superadminId, { validatePullRequestUrl: pull("2026-11-20T00:00:00.000Z", "prep-mentor", 4) }, program.data.id);
    expect(managed.ok).toBe(true);
    if (managed.ok) {
      expect(managed.data.some((row) => row.url.endsWith("/pull/4") && row.mentorName === "Prep Mentor")).toBe(true);
      expect(managed.data.some((row) => row.url.endsWith("/pull/1"))).toBe(false);
    }
    expect((await getStudentPrep(studentId, program.data.id))?.submitted).toBe(2);
  });
});
