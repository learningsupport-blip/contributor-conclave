import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import type { GitHubResult } from "@/lib/github/types";
import { completeNonNiatProfile, completeGeneralProfile, completeStudentProfile, studentProfileGate } from "@/lib/student/profile-completion";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@profile-completion-test.example";

let studentId = "";
let campusId = "";
let otherCampusId = "";
let batchId = "";
let otherBatchId = "";

const githubLookup = {
  async getProfile(username: string): Promise<GitHubResult<unknown>> {
    if (username === "missing-user") {
      return { ok: false, code: "invalid_account", message: "No GitHub account matches this username." };
    }
    return { ok: true, data: { login: username } };
  },
};

beforeAll(async () => {
  await removeFixtures(domain, "Profile ");
  const owner = await insertUser({
    role: "SUPERADMIN",
    email: `root${domain}`,
    firstName: "Root",
    lastName: "Admin",
  });
  const student = await insertUser({
    role: "STUDENT",
    email: `student${domain}`,
    firstName: "Ada",
    lastName: "Student",
    niatId: undefined,
  });
  const campus = await db.university.create({
    data: { name: `Campus A ${owner.id.slice(0, 8)}`, location: "Hyderabad", createdById: owner.id },
  });
  const other = await db.university.create({
    data: { name: `Campus B ${owner.id.slice(0, 8)}`, location: "Guntur", createdById: owner.id },
  });
  const batch = await db.batch.create({
    data: { year: "2091", totalStudents: 40, universityId: campus.id, createdById: owner.id },
  });
  const otherBatch = await db.batch.create({
    data: { year: "2092", totalStudents: 20, universityId: other.id, createdById: owner.id },
  });
  const product = await db.product.create({
    data: {
      name: `NIAT ${owner.id.slice(0, 8)}`,
      category: "NIAT",
      createdById: owner.id,
      universities: { create: { universityId: campus.id } },
      batches: { create: { batchId: batch.id } },
    },
  });
  await db.studentProfile.update({ where: { userId: student.id }, data: { productId: product.id, niatId: null } });

  studentId = student.id;
  campusId = campus.id;
  otherCampusId = other.id;
  batchId = batch.id;
  otherBatchId = otherBatch.id;
});

afterAll(async () => {
  await removeFixtures(domain, "Profile ");
});

describe("NIAT profile completion", () => {
  it("saves a campus and batch linked to the product after GitHub accepts the username", async () => {
    const gate = await studentProfileGate(studentId);
    expect(gate.required).toBe(true);
    expect(gate.complete).toBe(false);
    expect(gate.campuses.map((campus) => campus.id)).toEqual([campusId]);
    expect(gate.batches.map((batch) => batch.id)).toEqual([batchId]);

    const rejectedCampus = await completeStudentProfile(
      studentId,
      {
        mobileNumber: "+919876543210",
        universityId: otherCampusId,
        batchId,
        niatId: `NIAT-${studentId.slice(0, 8)}`,
        githubUsername: `pc-${studentId.slice(0, 8)}`,
      },
      githubLookup,
    );
    expect(rejectedCampus.ok).toBe(false);

    const rejectedBatch = await completeStudentProfile(
      studentId,
      {
        mobileNumber: "+919876543210",
        universityId: campusId,
        batchId: otherBatchId,
        niatId: `NIAT-${studentId.slice(0, 8)}`,
        githubUsername: `pc-${studentId.slice(0, 8)}`,
      },
      githubLookup,
    );
    expect(rejectedBatch.ok).toBe(false);

    const rejectedGithub = await completeStudentProfile(
      studentId,
      {
        mobileNumber: "+919876543210",
        universityId: campusId,
        batchId,
        niatId: `NIAT-${studentId.slice(0, 8)}`,
        githubUsername: "missing-user",
      },
      githubLookup,
    );
    expect(rejectedGithub.ok).toBe(false);
    if (!rejectedGithub.ok) {
      expect(rejectedGithub.fieldErrors?.githubUsername?.[0]).toMatch(/GitHub/i);
    }

    const saved = await completeStudentProfile(
      studentId,
      {
        mobileNumber: "+919876543210",
        universityId: campusId,
        batchId,
        niatId: `NIAT-${studentId.slice(0, 8)}`,
        githubUsername: `pc-${studentId.slice(0, 8)}`,
      },
      githubLookup,
    );
    expect(saved.ok).toBe(true);

    const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId: studentId } });
    expect(profile).toMatchObject({
      universityId: campusId,
      batchId,
      niatId: `NIAT-${studentId.slice(0, 8)}`,
      mobileNumber: "+919876543210",
    });
    await expect(db.gitHubAccount.findUnique({ where: { userId: studentId } })).resolves.toMatchObject({
      username: `pc-${studentId.slice(0, 8)}`,
    });
    await expect(studentProfileGate(studentId)).resolves.toMatchObject({ required: true, complete: true });
  });

  it("asks a Non NIAT student for a college and an unassociated student for a mobile number", async () => {
    const owner = await db.user.findFirstOrThrow({ where: { email: `root${domain}` } });
    const nonNiatStudent = await insertUser({
      role: "STUDENT",
      email: `academy${domain}`,
      firstName: "Nia",
      lastName: "Academy",
    });
    const generalStudent = await insertUser({
      role: "STUDENT",
      email: `general${domain}`,
      firstName: "Gia",
      lastName: "General",
    });
    const nonNiat = await db.product.create({
      data: { name: `Academy ${owner.id.slice(0, 8)}`, category: "NON_NIAT", createdById: owner.id },
    });
    const general = await db.product.create({
      data: { name: `Open ${owner.id.slice(0, 8)}`, category: "GENERAL", createdById: owner.id },
    });
    await db.studentProfile.update({
      where: { userId: nonNiatStudent.id },
      data: { productId: nonNiat.id, universityName: null, mobileNumber: null, niatId: null },
    });
    await db.studentProfile.update({
      where: { userId: generalStudent.id },
      data: { productId: general.id, mobileNumber: null, niatId: null },
    });

    await expect(studentProfileGate(nonNiatStudent.id)).resolves.toMatchObject({
      required: true,
      complete: false,
      category: "NON_NIAT",
    });
    const rejectedGithub = await completeNonNiatProfile(
      nonNiatStudent.id,
      {
        mobileNumber: "+919876543210",
        collegeName: "City College",
        githubUsername: "missing-user",
      },
      githubLookup,
    );
    expect(rejectedGithub.ok).toBe(false);

    const college = await completeNonNiatProfile(
      nonNiatStudent.id,
      {
        mobileNumber: "+919876543210",
        collegeName: "City College",
        githubUsername: `academy-${nonNiatStudent.id.slice(0, 8)}`,
      },
      githubLookup,
    );
    expect(college.ok).toBe(true);
    await expect(db.studentProfile.findUnique({ where: { userId: nonNiatStudent.id } })).resolves.toMatchObject({
      mobileNumber: "+919876543210",
      universityName: "City College",
      universityId: null,
    });
    await expect(db.gitHubAccount.findUnique({ where: { userId: nonNiatStudent.id } })).resolves.toMatchObject({
      username: `academy-${nonNiatStudent.id.slice(0, 8)}`,
    });

    await expect(studentProfileGate(generalStudent.id)).resolves.toMatchObject({
      required: true,
      complete: false,
      category: "GENERAL",
    });
    const mobile = await completeGeneralProfile(
      generalStudent.id,
      { mobileNumber: "+919876543211", githubUsername: `open-${generalStudent.id.slice(0, 8)}` },
      githubLookup,
    );
    expect(mobile.ok).toBe(true);
    await expect(db.studentProfile.findUnique({ where: { userId: generalStudent.id } })).resolves.toMatchObject({
      mobileNumber: "+919876543211",
      universityId: null,
    });
    await expect(db.gitHubAccount.findUnique({ where: { userId: generalStudent.id } })).resolves.toMatchObject({
      username: `open-${generalStudent.id.slice(0, 8)}`,
    });
    await expect(studentProfileGate(generalStudent.id)).resolves.toMatchObject({ complete: true });
  });
});
