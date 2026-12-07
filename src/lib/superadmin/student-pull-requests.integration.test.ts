import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import type { GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import {
  getStudentPullRequestDetail,
  listStudentPullRequestSummaries,
  listStudentPullRequests,
  scoreStudentPullRequest,
} from "@/lib/superadmin/student-pull-requests";
import { createOrganisation } from "@/lib/superadmin/organisations";
import { createProduct } from "@/lib/superadmin/products";
import { createProgram } from "@/lib/superadmin/programs";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@student-pr-list.example";

let superadminId = "";
let adminId = "";

beforeAll(async () => {
  await removeFixtures(domain, "Student PR ");
  const superadmin = await insertUser({
    role: "SUPERADMIN",
    email: `root${domain}`,
    firstName: "Root",
    lastName: "Admin",
  });
  const admin = await insertUser({
    role: "ADMIN",
    email: `admin${domain}`,
    firstName: "Ada",
    lastName: "Admin",
  });
  superadminId = superadmin.id;
  adminId = admin.id;
});

afterAll(async () => {
  await removeFixtures(domain, "Student PR ");
});

describe("student pull request list", () => {
  it("lists a student's program pull requests without a tech stack and refuses an admin", async () => {
    const suffix = superadminId.slice(0, 8);
    const student = await insertUser({
      role: "STUDENT",
      email: `student${domain}`,
      firstName: "Meera",
      lastName: "Student",
    });
    const mentor = await insertUser({
      role: "MENTOR",
      email: `mentor${domain}`,
      firstName: "Nora",
      lastName: "Mentor",
      approvalStatus: "APPROVED",
      employeeId: `student-pr-${suffix}`,
    });
    const profileId = student.studentProfile?.id;
    const mentorProfileId = mentor.mentorProfile?.id;
    expect(profileId).toBeTruthy();
    expect(mentorProfileId).toBeTruthy();
    if (!profileId || !mentorProfileId) {
      return;
    }

    const product = await createProduct(superadminId, {
      category: "NIAT",
      name: `Student PR ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    const organisation = await createOrganisation(superadminId, {
      name: `Student PR org ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://student-pr.example",
      repositoryUrl: "https://github.com/student-pr",
      technologies: ["React"],
    });
    const secondaryOrganisation = await createOrganisation(superadminId, {
      name: `Student PR secondary ${suffix}`,
      program: "GSOC",
      websiteUrl: "https://student-pr-secondary.example",
      repositoryUrl: "https://github.com/student-pr-secondary",
      technologies: ["Go"],
    });
    expect(product.ok && organisation.ok && secondaryOrganisation.ok).toBe(true);
    if (!product.ok || !organisation.ok || !secondaryOrganisation.ok) {
      return;
    }
    const program = await createProgram(superadminId, {
      name: `Student PR ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [organisation.data.id, secondaryOrganisation.data.id],
      startsOn: new Date("2026-12-01T00:00:00.000Z"),
      endsOn: new Date("2027-02-28T00:00:00.000Z"),
    });
    expect(program.ok).toBe(true);
    if (!program.ok) {
      return;
    }

    await db.studentProfile.update({
      where: { id: profileId },
      data: { universityName: "Hyderabad Campus" },
    });
    await db.programEnrollment.create({
      data: {
        programId: program.data.id,
        studentId: profileId,
        acknowledgedAt: new Date(),
        organisations: {
          create: [
            { organisationId: organisation.data.id, role: "PRIMARY" },
            { organisationId: secondaryOrganisation.data.id, role: "SECONDARY" },
          ],
        },
      },
    });
    await db.prepSubmission.create({
      data: {
        programId: program.data.id,
        organisationId: organisation.data.id,
        studentId: profileId,
        githubPrUrl: "https://github.com/student-pr/site/pull/1",
        repository: "student-pr/site",
        raisedOn: new Date("2026-11-15T00:00:00.000Z"),
        mergedAt: new Date("2026-11-20T00:00:00.000Z"),
      },
    });
    await db.prepSubmission.create({
      data: {
        programId: program.data.id,
        organisationId: organisation.data.id,
        studentId: profileId,
        githubPrUrl: "https://github.com/student-pr/site/pull/2",
        repository: "student-pr/site",
        raisedOn: new Date("2026-11-18T00:00:00.000Z"),
      },
    });
    await db.prepSubmission.create({
      data: {
        programId: program.data.id,
        organisationId: organisation.data.id,
        mentorId: mentorProfileId,
        githubPrUrl: "https://github.com/student-pr/site/pull/4",
        repository: "student-pr/site",
        raisedOn: new Date("2026-11-16T00:00:00.000Z"),
      },
    });
    await db.pRSubmission.create({
      data: {
        studentId: profileId,
        githubPrUrl: "https://github.com/example/student-pr-list/pull/9",
        repository: "example/student-pr-list",
        status: "PENDING",
      },
    });

    const forbidden = await listStudentPullRequestSummaries(adminId, program.data.id);
    expect(forbidden.ok).toBe(false);

    const summaries = await listStudentPullRequestSummaries(superadminId, program.data.id);
    expect(summaries.ok).toBe(true);
    if (!summaries.ok) {
      return;
    }
    expect(summaries.data).toEqual([
      expect.objectContaining({
        studentUserId: student.id,
        studentName: "Meera Student",
        programName: `Student PR ${suffix}`,
        campusName: "Hyderabad Campus",
        raised: 2,
        merged: 1,
        closed: 0,
      }),
    ]);

    const listed = await listStudentPullRequests(superadminId, program.data.id, student.id);
    expect(listed.ok).toBe(true);
    if (!listed.ok) {
      return;
    }
    expect(listed.data).toHaveLength(2);
    expect(listed.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          studentUserId: student.id,
          studentName: "Meera Student",
          organisationName: `Student PR org ${suffix}`,
          url: "https://github.com/student-pr/site/pull/1",
          status: "Merged",
          overall: null,
        }),
        expect.objectContaining({
          url: "https://github.com/student-pr/site/pull/2",
          status: "Open",
        }),
      ]),
    );
    expect(listed.data.some((row) => "techStack" in row)).toBe(false);
    expect(listed.data.some((row) => row.url.endsWith("/pull/4") || row.url.endsWith("/pull/9"))).toBe(false);

    const detail = await getStudentPullRequestDetail(superadminId, program.data.id, student.id, {
      async validatePullRequestUrl(value: string): Promise<GitHubResult<ValidatedPullRequest>> {
        if (!value.endsWith("/pull/2")) {
          return { ok: false, code: "not_found", message: "GitHub could not find that pull request." };
        }
        return {
          ok: true,
          data: {
            owner: "student-pr",
            repo: "site",
            number: 2,
            url: value,
            pullRequest: {
              number: 2,
              title: "Later merge",
              body: null,
              state: "closed",
              draft: false,
              merged: true,
              htmlUrl: value,
              authorLogin: "student",
              headRef: "branch",
              baseRef: "main",
              createdAt: "2026-11-18T00:00:00.000Z",
              updatedAt: "2026-11-21T00:00:00.000Z",
              commits: 1,
              additions: 1,
              deletions: 0,
              changedFiles: 1,
            },
          },
        };
      },
    });
    expect(detail.ok).toBe(true);
    if (!detail.ok) {
      return;
    }
    expect(detail.data.submissions.find((row) => row.url.endsWith("/pull/2"))?.status).toBe("Merged");
    const saved = await db.prepSubmission.findFirst({
      where: { githubPrUrl: "https://github.com/student-pr/site/pull/2" },
      select: { mergedAt: true },
    });
    expect(saved?.mergedAt).toBeTruthy();
    expect(detail.data).toMatchObject({
      programId: program.data.id,
      programName: `Student PR ${suffix}`,
      studentUserId: student.id,
      studentName: "Meera Student",
    });
    expect(detail.data.organisations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: organisation.data.id,
          name: `Student PR org ${suffix}`,
          role: "PRIMARY",
        }),
        expect.objectContaining({
          id: secondaryOrganisation.data.id,
          name: `Student PR secondary ${suffix}`,
          role: "SECONDARY",
        }),
      ]),
    );
    expect(detail.data.submissions).toHaveLength(2);

    const openId = listed.data.find((row) => row.status === "Open")?.id ?? "";
    const scored = await scoreStudentPullRequest(superadminId, openId, {
      clarity: "8",
      scope: "6",
      evidence: "7",
      outcome: "9",
      note: "Clear change",
    });
    expect(scored.ok).toBe(true);
    const again = await listStudentPullRequests(superadminId, program.data.id, student.id);
    expect(again.ok).toBe(true);
    if (again.ok) {
      expect(again.data.find((row) => row.id === openId)).toMatchObject({ overall: "7.5", note: "Clear change" });
    }
  });
});
