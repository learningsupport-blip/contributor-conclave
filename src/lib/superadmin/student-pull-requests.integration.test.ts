import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { listStudentPullRequests, scoreStudentPullRequest } from "@/lib/superadmin/student-pull-requests";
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
    expect(product.ok && organisation.ok).toBe(true);
    if (!product.ok || !organisation.ok) {
      return;
    }
    const program = await createProgram(superadminId, {
      name: `Student PR ${suffix}`,
      productIds: [product.data.id],
      organisationIds: [organisation.data.id],
      startsOn: new Date("2026-12-01T00:00:00.000Z"),
      endsOn: new Date("2027-02-28T00:00:00.000Z"),
    });
    expect(program.ok).toBe(true);
    if (!program.ok) {
      return;
    }

    await db.prepSubmission.create({
      data: {
        programId: program.data.id,
        organisationId: organisation.data.id,
        studentId: profileId,
        githubPrUrl: "https://github.com/student-pr/site/pull/1",
        repository: "student-pr/site",
        raisedOn: new Date("2026-11-15T00:00:00.000Z"),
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

    const forbidden = await listStudentPullRequests(adminId, program.data.id);
    expect(forbidden.ok).toBe(false);

    const listed = await listStudentPullRequests(superadminId, program.data.id);
    expect(listed.ok).toBe(true);
    if (!listed.ok) {
      return;
    }
    expect(listed.data).toEqual([
      expect.objectContaining({
        studentName: "Meera Student",
        organisationName: `Student PR org ${suffix}`,
        url: "https://github.com/student-pr/site/pull/1",
        status: "Open",
        overall: null,
      }),
    ]);
    expect(listed.data.some((row) => "techStack" in row)).toBe(false);
    expect(listed.data.some((row) => row.url.endsWith("/pull/4") || row.url.endsWith("/pull/9"))).toBe(false);

    const scored = await scoreStudentPullRequest(superadminId, listed.data[0]?.id ?? "", {
      clarity: "8",
      scope: "6",
      evidence: "7",
      outcome: "9",
      note: "Clear change",
    });
    expect(scored.ok).toBe(true);
    const again = await listStudentPullRequests(superadminId, program.data.id);
    expect(again.ok).toBe(true);
    if (again.ok) {
      expect(again.data[0]?.overall).toBe("7.5");
      expect(again.data[0]?.note).toBe("Clear change");
    }
  });
});
