import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import type { GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { getEnrolledProgram } from "@/lib/student/programs";
import { submitWeekAssignment } from "@/lib/student/week-assignment";
import { createOrganisation } from "@/lib/superadmin/organisations";
import { createProduct } from "@/lib/superadmin/products";
import { setEnrolledStudentOrganisations, setStudentOrganisationsUnlocked } from "@/lib/superadmin/program-enrollment";
import { createProgram } from "@/lib/superadmin/programs";
import { getStudentPullRequestDetail } from "@/lib/superadmin/student-pull-requests";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@sprint-both-orgs.example";

let superadminId = "";

beforeAll(async () => {
  await removeFixtures(domain, "Sprint orgs ");
  const superadmin = await insertUser({
    role: "SUPERADMIN",
    email: `root${domain}`,
    firstName: "Root",
    lastName: "Admin",
  });
  superadminId = superadmin.id;
});

afterAll(async () => {
  await removeFixtures(domain, "Sprint orgs ");
});

function pullRequest(url: string, owner: string, repo: string, author: string): GitHubResult<ValidatedPullRequest> {
  return {
    ok: true,
    data: {
      owner,
      repo,
      number: 1,
      url,
      pullRequest: {
        number: 1,
        title: "Sprint change",
        body: null,
        state: "open",
        draft: false,
        merged: false,
        htmlUrl: url,
        authorLogin: author,
        headRef: "branch",
        baseRef: "main",
        createdAt: "2026-12-05T00:00:00.000Z",
        updatedAt: "2026-12-05T00:00:00.000Z",
        commits: 1,
        additions: 1,
        deletions: 0,
        changedFiles: 1,
      },
    },
  };
}

describe("sprint pull requests for both organisations", () => {
  it("accepts a pull request for the primary organisation and the secondary organisation", async () => {
    const suffix = superadminId.slice(0, 8);
    const student = await insertUser({
      role: "STUDENT",
      email: `student${domain}`,
      firstName: "Meera",
      lastName: "Student",
    });
    const profileId = student.studentProfile?.id;
    expect(profileId).toBeTruthy();
    if (!profileId) {
      return;
    }
    await db.gitHubAccount.create({ data: { userId: student.id, username: `sprint-student-${suffix}` } });

    const product = await createProduct(superadminId, {
      category: "NIAT",
      name: `Sprint orgs ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    const primary = await createOrganisation(superadminId, {
      name: `Sprint orgs primary ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://sprint-primary.example",
      repositoryUrl: "https://github.com/sprint-primary",
      technologies: ["React"],
    });
    const secondary = await createOrganisation(superadminId, {
      name: `Sprint orgs secondary ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://sprint-secondary.example",
      repositoryUrl: "https://github.com/sprint-secondary",
      technologies: ["Go"],
    });
    const replacement = await createOrganisation(superadminId, {
      name: `Sprint orgs replacement ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://sprint-replacement.example",
      repositoryUrl: "https://github.com/sprint-replacement",
      technologies: ["Rust"],
    });
    expect(product.ok && primary.ok && secondary.ok && replacement.ok).toBe(true);
    if (!product.ok || !primary.ok || !secondary.ok || !replacement.ok) {
      return;
    }
    await db.studentProfile.update({ where: { id: profileId }, data: { productId: product.data.id } });
    const program = await createProgram(superadminId, {
      name: `Sprint orgs ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [primary.data.id, secondary.data.id, replacement.data.id],
      startsOn: new Date("2026-12-01T00:00:00.000Z"),
      endsOn: new Date("2027-02-28T00:00:00.000Z"),
    });
    expect(program.ok).toBe(true);
    if (!program.ok) {
      return;
    }
    await db.programEnrollment.create({
      data: {
        programId: program.data.id,
        studentId: profileId,
        acknowledgedAt: new Date(),
        organisations: {
          create: [
            { organisationId: primary.data.id, role: "PRIMARY" },
            { organisationId: secondary.data.id, role: "SECONDARY" },
          ],
        },
      },
    });

    const enrolled = await getEnrolledProgram(student.id, program.data.id);
    const month = enrolled?.months[0];
    const week = month?.weeks[0];
    expect(month && week && !month.locked).toBeTruthy();
    if (!month || !week) {
      return;
    }

    const author = `sprint-student-${suffix}`;
    const primaryUrl = "https://github.com/sprint-primary/site/pull/1";
    const secondaryUrl = "https://github.com/sprint-secondary/site/pull/2";
    const input = { programId: program.data.id, monthId: month.id, weekNumber: week.weekNumber, today: "2026-12-10" };

    const primaryResult = await submitWeekAssignment(student.id, { ...input, pullRequestUrl: primaryUrl }, {
      validatePullRequestUrl: async () => pullRequest(primaryUrl, "sprint-primary", "site", author),
    });
    const secondaryResult = await submitWeekAssignment(student.id, { ...input, pullRequestUrl: secondaryUrl }, {
      validatePullRequestUrl: async () => pullRequest(secondaryUrl, "sprint-secondary", "site", author),
    });
    const rejected = await submitWeekAssignment(
      student.id,
      { ...input, pullRequestUrl: "https://github.com/sprint-replacement/site/pull/3" },
      { validatePullRequestUrl: async () => { throw new Error("unrelated repository should not be checked"); } },
    );

    expect(primaryResult.ok).toBe(true);
    expect(secondaryResult.ok).toBe(true);
    expect(rejected.ok).toBe(false);

    const stored = await db.sprintAssignment.findMany({
      where: { enrollment: { studentId: profileId } },
      select: { organisationId: true, submission: { select: { githubPrUrl: true } } },
    });
    expect(stored).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ organisationId: primary.data.id, submission: { githubPrUrl: primaryUrl } }),
        expect.objectContaining({ organisationId: secondary.data.id, submission: { githubPrUrl: secondaryUrl } }),
      ]),
    );

    const detail = await getStudentPullRequestDetail(superadminId, program.data.id, student.id, {
      validatePullRequestUrl: async () => ({ ok: false, code: "not_found", message: "GitHub could not find that pull request." }),
    });
    expect(detail.ok).toBe(true);
    if (!detail.ok) {
      return;
    }
    expect(detail.data.submissions.find((row) => row.url === primaryUrl)?.organisationName).toBe(primary.data.name);
    expect(detail.data.submissions.find((row) => row.url === secondaryUrl)?.organisationName).toBe(secondary.data.name);

    expect((await setStudentOrganisationsUnlocked(superadminId, program.data.id, student.id, true)).ok).toBe(true);
    expect(
      (await setEnrolledStudentOrganisations(superadminId, program.data.id, student.id, replacement.data.id, secondary.data.id)).ok,
    ).toBe(true);
    const archived = await db.studentOrganisationChangePullRequest.findMany({
      where: { change: { enrollment: { studentId: profileId } } },
      select: { githubPrUrl: true },
    });
    expect(archived.map((row) => row.githubPrUrl)).toEqual([primaryUrl]);
  });
});
