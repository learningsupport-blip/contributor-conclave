import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { getProgramAnalysis } from "@/lib/superadmin/program-analysis";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@program-analysis.example";

let superadminId = "";
let adminId = "";
let programId = "";
let campusName = "";

beforeAll(async () => {
  await removeFixtures(domain, "Program analysis ");
  const superadmin = await insertUser({ role: "SUPERADMIN", email: `root${domain}`, firstName: "Root", lastName: "Admin" });
  const admin = await insertUser({ role: "ADMIN", email: `admin${domain}`, firstName: "Ada", lastName: "Admin" });
  const hyderabadStudent = await insertUser({ role: "STUDENT", email: `hyd${domain}`, firstName: "Hema", lastName: "Student" });
  const puneStudent = await insertUser({ role: "STUDENT", email: `pune${domain}`, firstName: "Pia", lastName: "Student" });
  superadminId = superadmin.id;
  adminId = admin.id;

  const university = await db.university.create({
    data: { name: `Program analysis campus ${randomUUID()}`, location: "Hyderabad", createdById: superadmin.id },
    select: { id: true, name: true },
  });
  campusName = university.name;
  const product = await db.product.create({
    data: { name: `Program analysis product ${randomUUID()}`, category: "NIAT", createdById: superadmin.id },
    select: { id: true },
  });
  const organisation = await db.organisation.create({
    data: {
      name: `Program analysis org ${randomUUID()}`,
      program: "GSOC",
      websiteUrl: "https://analysis.example",
      repositoryUrl: "https://github.com/analysis-org",
      technologies: ["React"],
      approved: true,
      createdById: superadmin.id,
    },
    select: { id: true },
  });
  const program = await db.program.create({
    data: {
      name: `Program analysis fellowship ${randomUUID()}`,
      startsOn: new Date("2026-12-01"),
      endsOn: new Date("2027-04-30"),
      createdById: superadmin.id,
      products: { create: { productId: product.id } },
      organisations: { create: { organisationId: organisation.id } },
    },
    select: { id: true },
  });
  programId = program.id;

  const hyderabadProfile = await db.studentProfile.update({
    where: { userId: hyderabadStudent.id },
    data: { universityId: university.id, productId: product.id },
    select: { id: true },
  });
  const puneProfile = await db.studentProfile.findUniqueOrThrow({
    where: { userId: puneStudent.id },
    select: { id: true },
  });

  await db.programEnrollment.create({
    data: {
      studentId: hyderabadProfile.id,
      programId,
      acknowledgedAt: new Date(),
      organisations: { create: [{ organisationId: organisation.id, role: "PRIMARY" }] },
    },
  });
  await db.programEnrollment.create({
    data: { studentId: puneProfile.id, programId, acknowledgedAt: new Date() },
  });

  await db.pRSubmission.createMany({
    data: [
      {
        studentId: hyderabadProfile.id,
        githubPrUrl: `https://github.com/analysis-org/site/pull/${Math.floor(Math.random() * 100000)}`,
        repository: "analysis-org/site",
        mergedAt: new Date("2026-12-10"),
      },
      {
        studentId: hyderabadProfile.id,
        githubPrUrl: `https://github.com/other/site/pull/${Math.floor(Math.random() * 100000)}`,
        repository: "other/site",
        mergedAt: null,
      },
    ],
  });
});

afterAll(async () => {
  await removeFixtures(domain, "Program analysis ");
});

describe("program analysis", () => {
  it("returns campus and product rows for a super admin only", async () => {
    const refused = await getProgramAnalysis(adminId, programId);
    expect(refused).toMatchObject({ ok: false, code: "forbidden" });

    const missing = await getProgramAnalysis(superadminId, randomUUID());
    expect(missing).toMatchObject({ ok: false, message: "Program not found." });

    const analysis = await getProgramAnalysis(superadminId, programId, {
      async validatePullRequestUrl() {
        return { ok: false, code: "not_found", message: "GitHub could not find that pull request." };
      },
    });
    expect(analysis.ok).toBe(true);
    if (!analysis.ok) {
      return;
    }
    expect(analysis.data.totals).toMatchObject({
      enrolled: 2,
      choseOrganisations: 1,
      studentsRaised: 1,
      studentsMerged: 1,
      pullRequestsRaised: 1,
      pullRequestsMerged: 1,
      campuses: 2,
      products: 2,
    });
    const campus = analysis.data.campuses.find((row) => row.label === campusName);
    expect(campus).toMatchObject({ enrolled: 1, studentsRaised: 1, studentsMerged: 1, pullRequestsRaised: 1, pullRequestsMerged: 1 });
    const otherCampus = analysis.data.campuses.find((row) => row.label !== campusName);
    expect(otherCampus).toMatchObject({ enrolled: 1, studentsRaised: 0, studentsMerged: 0 });
    expect(analysis.data.organisationChoices).toHaveLength(1);
    expect(analysis.data.organisationChoices[0]?.count).toBe(1);
  });
});
