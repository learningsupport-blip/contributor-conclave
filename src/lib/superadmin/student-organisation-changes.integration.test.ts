import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import type { GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { createOrganisation } from "@/lib/superadmin/organisations";
import { createProduct } from "@/lib/superadmin/products";
import { createProgram } from "@/lib/superadmin/programs";
import { setEnrolledStudentOrganisations, setStudentOrganisationsUnlocked } from "@/lib/superadmin/program-enrollment";
import { getStudentPullRequestDetail } from "@/lib/superadmin/student-pull-requests";
import { movedOrganisationCount, roleChangeCount } from "@/lib/student/organisation-change";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@student-org-change.example";

let superadminId = "";

beforeAll(async () => {
  await removeFixtures(domain, "Org change ");
  const superadmin = await insertUser({
    role: "SUPERADMIN",
    email: `root${domain}`,
    firstName: "Root",
    lastName: "Admin",
  });
  superadminId = superadmin.id;
});

afterAll(async () => {
  await removeFixtures(domain, "Org change ");
});

const quietGitHub = {
  async validatePullRequestUrl(): Promise<GitHubResult<ValidatedPullRequest>> {
    return { ok: false, code: "not_found", message: "GitHub could not find that pull request." };
  },
};

describe("student organisation change history", () => {
  it("keeps pull requests from a replaced organisation under Other organisation", async () => {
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

    const product = await createProduct(superadminId, {
      category: "NIAT",
      name: `Org change ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    const primary = await createOrganisation(superadminId, {
      name: `Org change primary ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://org-change-primary.example",
      repositoryUrl: "https://github.com/org-change-primary",
      technologies: ["React"],
    });
    const secondary = await createOrganisation(superadminId, {
      name: `Org change secondary ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://org-change-secondary.example",
      repositoryUrl: "https://github.com/org-change-secondary",
      technologies: ["Go"],
    });
    const replacement = await createOrganisation(superadminId, {
      name: `Org change replacement ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://org-change-replacement.example",
      repositoryUrl: "https://github.com/org-change-replacement",
      technologies: ["Rust"],
    });
    expect(product.ok && primary.ok && secondary.ok && replacement.ok).toBe(true);
    if (!product.ok || !primary.ok || !secondary.ok || !replacement.ok) {
      return;
    }

    const program = await createProgram(superadminId, {
      name: `Org change ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [primary.data.id, secondary.data.id],
      startsOn: new Date("2026-12-01T00:00:00.000Z"),
      endsOn: new Date("2027-02-28T00:00:00.000Z"),
    });
    expect(program.ok).toBe(true);
    if (!program.ok) {
      return;
    }
    await db.programOrganisation.create({
      data: { programId: program.data.id, organisationId: replacement.data.id },
    });

    const enrollment = await db.programEnrollment.create({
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
      select: { id: true },
    });
    await db.prepSubmission.createMany({
      data: [
        {
          programId: program.data.id,
          organisationId: primary.data.id,
          studentId: profileId,
          githubPrUrl: `https://github.com/org-change/site/pull/1-${suffix}`,
          repository: "org-change/site",
          raisedOn: new Date("2026-11-10T00:00:00.000Z"),
        },
        {
          programId: program.data.id,
          organisationId: primary.data.id,
          studentId: profileId,
          githubPrUrl: `https://github.com/org-change/site/pull/2-${suffix}`,
          repository: "org-change/site",
          raisedOn: new Date("2026-11-12T00:00:00.000Z"),
          mergedAt: new Date("2026-11-20T00:00:00.000Z"),
        },
        {
          programId: program.data.id,
          organisationId: secondary.data.id,
          studentId: profileId,
          githubPrUrl: `https://github.com/org-change/site/pull/3-${suffix}`,
          repository: "org-change/site",
          raisedOn: new Date("2026-11-14T00:00:00.000Z"),
          closedAt: new Date("2026-11-18T00:00:00.000Z"),
        },
      ],
    });
    const sprint = await db.pRSubmission.create({
      data: {
        studentId: profileId,
        githubPrUrl: `https://github.com/org-change/site/pull/4-${suffix}`,
        repository: "org-change/site",
        status: "PENDING",
      },
      select: { id: true },
    });
    const month = await db.programMonth.findFirst({
      where: { programId: program.data.id },
      select: { id: true },
    });
    expect(month).toBeTruthy();
    if (!month) {
      return;
    }
    await db.sprintAssignment.create({
      data: {
        enrollmentId: enrollment.id,
        monthId: month.id,
        weekNumber: 1,
        submissionId: sprint.id,
        raisedOn: new Date("2026-12-02T00:00:00.000Z"),
      },
    });

    expect((await setStudentOrganisationsUnlocked(superadminId, program.data.id, student.id, true)).ok).toBe(true);
    expect(
      (await setEnrolledStudentOrganisations(superadminId, program.data.id, student.id, replacement.data.id, secondary.data.id)).ok,
    ).toBe(true);

    const moved = await db.studentOrganisationChange.findMany({
      where: { enrollmentId: enrollment.id },
      select: {
        removedPrimaryOrganisationId: true,
        removedSecondaryOrganisationId: true,
        pullRequests: { select: { githubPrUrl: true, status: true, organisationId: true } },
      },
    });
    expect(moved).toHaveLength(1);
    expect(moved[0]?.removedPrimaryOrganisationId).toBe(primary.data.id);
    expect(moved[0]?.removedSecondaryOrganisationId).toBeNull();
    expect(moved[0]?.pullRequests.map((row) => row.githubPrUrl).sort()).toEqual(
      [
        `https://github.com/org-change/site/pull/1-${suffix}`,
        `https://github.com/org-change/site/pull/2-${suffix}`,
        `https://github.com/org-change/site/pull/4-${suffix}`,
      ].sort(),
    );
    expect(moved[0]?.pullRequests.find((row) => row.githubPrUrl.endsWith(`2-${suffix}`))?.status).toBe("Merged");

    const detail = await getStudentPullRequestDetail(superadminId, program.data.id, student.id, quietGitHub);
    expect(detail.ok).toBe(true);
    if (!detail.ok) {
      return;
    }
    expect(detail.data.organisationChanges).toHaveLength(1);
    expect(detail.data.otherSubmissions.map((row) => row.url).sort()).toEqual(
      [
        `https://github.com/org-change/site/pull/1-${suffix}`,
        `https://github.com/org-change/site/pull/2-${suffix}`,
        `https://github.com/org-change/site/pull/4-${suffix}`,
      ].sort(),
    );
    expect(detail.data.submissions.map((row) => row.url)).toEqual([`https://github.com/org-change/site/pull/3-${suffix}`]);
    expect(detail.data.submissions[0]?.status).toBe("Closed");
    expect(detail.data.otherSubmissions.find((row) => row.url.endsWith(`2-${suffix}`))?.status).toBe("Merged");

    expect(
      (await setEnrolledStudentOrganisations(superadminId, program.data.id, student.id, replacement.data.id, primary.data.id)).ok,
    ).toBe(true);
    const second = await db.studentOrganisationChangePullRequest.findMany({
      where: { change: { enrollmentId: enrollment.id } },
      select: { githubPrUrl: true },
    });
    expect(second).toHaveLength(4);
    expect(second.filter((row) => row.githubPrUrl.endsWith(`1-${suffix}`))).toHaveLength(1);

    expect(
      (await setEnrolledStudentOrganisations(superadminId, program.data.id, student.id, primary.data.id, replacement.data.id)).ok,
    ).toBe(true);
    expect(await db.studentOrganisationChange.count({ where: { enrollmentId: enrollment.id } })).toBe(2);
  });

  it("counts a replacement with no pull request on the role, and moves a replacement that has one into Other", async () => {
    const suffix = `${superadminId.slice(0, 6)}-empty`;
    const student = await insertUser({
      role: "STUDENT",
      email: `empty${domain}`,
      firstName: "Empty",
      lastName: "Change",
    });
    const profileId = student.studentProfile?.id;
    expect(profileId).toBeTruthy();
    if (!profileId) {
      return;
    }

    const product = await createProduct(superadminId, {
      category: "NIAT",
      name: `Org change empty ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    const primary = await createOrganisation(superadminId, {
      name: `Org change empty primary ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://org-change-empty-primary.example",
      repositoryUrl: "https://github.com/org-change-empty-primary",
      technologies: ["React"],
    });
    const secondary = await createOrganisation(superadminId, {
      name: `Org change empty secondary ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://org-change-empty-secondary.example",
      repositoryUrl: "https://github.com/org-change-empty-secondary",
      technologies: ["Go"],
    });
    const nextSecondary = await createOrganisation(superadminId, {
      name: `Org change empty next secondary ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://org-change-empty-next-secondary.example",
      repositoryUrl: "https://github.com/org-change-empty-next-secondary",
      technologies: ["Rust"],
    });
    const nextPrimary = await createOrganisation(superadminId, {
      name: `Org change empty next primary ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://org-change-empty-next-primary.example",
      repositoryUrl: "https://github.com/org-change-empty-next-primary",
      technologies: ["Python"],
    });
    expect(product.ok && primary.ok && secondary.ok && nextSecondary.ok && nextPrimary.ok).toBe(true);
    if (!product.ok || !primary.ok || !secondary.ok || !nextSecondary.ok || !nextPrimary.ok) {
      return;
    }

    const program = await createProgram(superadminId, {
      name: `Org change empty ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [primary.data.id, secondary.data.id],
      startsOn: new Date("2026-12-01T00:00:00.000Z"),
      endsOn: new Date("2027-02-28T00:00:00.000Z"),
    });
    expect(program.ok).toBe(true);
    if (!program.ok) {
      return;
    }
    await db.programOrganisation.createMany({
      data: [
        { programId: program.data.id, organisationId: nextSecondary.data.id },
        { programId: program.data.id, organisationId: nextPrimary.data.id },
      ],
    });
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
    const primaryUrl = `https://github.com/org-change-empty/site/pull/1-${suffix}`;
    await db.prepSubmission.create({
      data: {
        programId: program.data.id,
        organisationId: primary.data.id,
        studentId: profileId,
        githubPrUrl: primaryUrl,
        repository: "org-change-empty/site",
        raisedOn: new Date("2026-11-10T00:00:00.000Z"),
      },
    });

    expect((await setStudentOrganisationsUnlocked(superadminId, program.data.id, student.id, true)).ok).toBe(true);
    expect(
      (await setEnrolledStudentOrganisations(superadminId, program.data.id, student.id, primary.data.id, nextSecondary.data.id)).ok,
    ).toBe(true);

    const withoutPullRequest = await getStudentPullRequestDetail(superadminId, program.data.id, student.id, quietGitHub);
    expect(withoutPullRequest.ok).toBe(true);
    if (!withoutPullRequest.ok) {
      return;
    }
    expect(withoutPullRequest.data.otherSubmissions).toEqual([]);
    expect(withoutPullRequest.data.submissions.map((row) => row.url)).toEqual([primaryUrl]);
    expect(movedOrganisationCount(withoutPullRequest.data.organisationChanges)).toBe(0);
    expect(roleChangeCount(withoutPullRequest.data.organisationChanges, "SECONDARY")).toBe(1);
    expect(roleChangeCount(withoutPullRequest.data.organisationChanges, "PRIMARY")).toBe(0);

    expect(
      (await setEnrolledStudentOrganisations(superadminId, program.data.id, student.id, nextPrimary.data.id, nextSecondary.data.id)).ok,
    ).toBe(true);
    const withPullRequest = await getStudentPullRequestDetail(superadminId, program.data.id, student.id, quietGitHub);
    expect(withPullRequest.ok).toBe(true);
    if (!withPullRequest.ok) {
      return;
    }
    expect(withPullRequest.data.submissions).toEqual([]);
    expect(withPullRequest.data.otherSubmissions.map((row) => row.url)).toEqual([primaryUrl]);
    expect(withPullRequest.data.otherSubmissions[0]?.organisationName).toBe(primary.data.name);
    expect(movedOrganisationCount(withPullRequest.data.organisationChanges)).toBe(1);
    expect(roleChangeCount(withPullRequest.data.organisationChanges, "PRIMARY")).toBe(1);
  });
});
