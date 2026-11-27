import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { requestOrganisationChange, saveOrganisationChoices } from "@/lib/student/program-enrollment";
import {
  enrollMentorOnProgram,
  enrollStudentOnProgram,
  getProgramEnrollment,
  removeMentorFromProgram,
  removeStudentFromProgram,
  setEnrolledStudentOrganisations,
  setStudentOrganisationsUnlocked,
} from "@/lib/superadmin/program-enrollment";
import { setStudentOrganisationCount } from "@/lib/superadmin/programs";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@program-enrollment-admin.example";

let superadminId = "";
let adminId = "";
let programId = "";
let studentId = "";
let outsiderId = "";
let mentorId = "";
let pendingMentorId = "";

beforeAll(async () => {
  await removeFixtures(domain, "Program enrollment ");
  const superadmin = await insertUser({ role: "SUPERADMIN", email: `root${domain}`, firstName: "Root", lastName: "Admin" });
  const admin = await insertUser({ role: "ADMIN", email: `admin${domain}`, firstName: "Ada", lastName: "Admin" });
  const student = await insertUser({ role: "STUDENT", email: `student${domain}`, firstName: "Grace", lastName: "Student" });
  const outsider = await insertUser({ role: "STUDENT", email: `outsider${domain}`, firstName: "Other", lastName: "Student" });
  const mentor = await insertUser({
    role: "MENTOR",
    email: `mentor${domain}`,
    firstName: "Mia",
    lastName: "Mentor",
    employeeId: `EMP-${randomUUID()}`,
    approvalStatus: "APPROVED",
  });
  const pending = await insertUser({
    role: "MENTOR",
    email: `pending${domain}`,
    firstName: "Pat",
    lastName: "Pending",
    employeeId: `EMP-${randomUUID()}`,
    approvalStatus: "PENDING",
  });
  superadminId = superadmin.id;
  adminId = admin.id;
  studentId = student.id;
  outsiderId = outsider.id;
  mentorId = mentor.id;
  pendingMentorId = pending.id;
  const product = await db.product.create({
    data: { name: `NIAT ${randomUUID()}`, category: "NIAT", createdById: superadmin.id },
    select: { id: true },
  });
  await db.studentProfile.update({ where: { userId: student.id }, data: { productId: product.id } });
  const program = await db.program.create({
    data: {
      name: `Enrollment fellowship ${randomUUID()}`,
      startsOn: new Date("2026-12-01"),
      endsOn: new Date("2027-04-30"),
      createdById: superadmin.id,
      products: { create: { productId: product.id } },
    },
    select: { id: true },
  });
  programId = program.id;
});

afterAll(async () => {
  await removeFixtures(domain, "Program enrollment ");
});

describe("program enrollment management", () => {
  it("enrolls and removes students in the opened product and approved mentors", async () => {
    const empty = await getProgramEnrollment(superadminId, programId);
    expect(empty.ok && empty.data.students.available.some((person) => person.userId === studentId)).toBe(true);
    expect(empty.ok && empty.data.students.available.some((person) => person.userId === outsiderId)).toBe(false);
    expect(empty.ok && empty.data.mentors.available.some((person) => person.userId === mentorId)).toBe(true);

    expect((await enrollStudentOnProgram(adminId, programId, studentId)).ok).toBe(false);
    expect((await enrollStudentOnProgram(superadminId, programId, outsiderId)).ok).toBe(false);
    expect((await enrollStudentOnProgram(superadminId, programId, studentId)).ok).toBe(true);
    expect((await enrollStudentOnProgram(superadminId, programId, studentId)).ok).toBe(false);

    expect((await enrollMentorOnProgram(superadminId, programId, pendingMentorId)).ok).toBe(false);
    expect((await enrollMentorOnProgram(superadminId, programId, mentorId)).ok).toBe(true);

    const enrolled = await getProgramEnrollment(superadminId, programId);
    expect(enrolled.ok && enrolled.data.students.enrolled.map((person) => person.userId)).toEqual([studentId]);
    expect(enrolled.ok && enrolled.data.mentors.enrolled.map((person) => person.userId)).toEqual([mentorId]);
    expect(enrolled.ok && enrolled.data.students.available.some((person) => person.userId === studentId)).toBe(false);

    expect((await removeStudentFromProgram(superadminId, programId, studentId)).ok).toBe(true);
    expect((await removeMentorFromProgram(superadminId, programId, mentorId)).ok).toBe(true);
    const cleared = await getProgramEnrollment(superadminId, programId);
    expect(cleared.ok && cleared.data.students.enrolled).toEqual([]);
    expect(cleared.ok && cleared.data.mentors.enrolled).toEqual([]);
  });

  it("records a primary and secondary organisation and lets only an unlocked administrator change them", async () => {
    const primary = await db.organisation.create({
      data: {
        name: `Program enrollment primary ${randomUUID()}`,
        program: "GSOC",
        websiteUrl: "https://primary.example",
        repositoryUrl: "https://github.com/enrollment-primary",
        technologies: ["React"],
        approved: true,
        createdById: superadminId,
      },
      select: { id: true, name: true },
    });
    const secondary = await db.organisation.create({
      data: {
        name: `Program enrollment secondary ${randomUUID()}`,
        program: "GSOC",
        websiteUrl: "https://secondary.example",
        repositoryUrl: "https://github.com/enrollment-secondary",
        technologies: ["React"],
        approved: true,
        createdById: superadminId,
      },
      select: { id: true, name: true },
    });
    await db.programOrganisation.createMany({
      data: [
        { programId, organisationId: primary.id },
        { programId, organisationId: secondary.id },
      ],
    });

    expect((await setStudentOrganisationCount(adminId, programId, 2)).ok).toBe(false);
    expect((await setStudentOrganisationCount(superadminId, programId, 1)).ok).toBe(false);
    expect((await setStudentOrganisationCount(superadminId, programId, 2)).ok).toBe(true);
    expect((await enrollStudentOnProgram(superadminId, programId, studentId)).ok).toBe(true);
    expect((await saveOrganisationChoices(studentId, programId, primary.id, secondary.id)).ok).toBe(true);
    expect((await saveOrganisationChoices(studentId, programId, secondary.id, primary.id)).ok).toBe(false);
    expect((await setEnrolledStudentOrganisations(superadminId, programId, studentId, secondary.id, primary.id)).ok).toBe(false);
    expect((await requestOrganisationChange(studentId, programId)).ok).toBe(true);
    const requested = await getProgramEnrollment(superadminId, programId);
    const asking = requested.ok ? requested.data.students.enrolled.find((person) => person.userId === studentId) : undefined;
    expect(asking?.organisationChangeRequested).toBe(true);
    expect((await setEnrolledStudentOrganisations(superadminId, programId, studentId, secondary.id, primary.id)).ok).toBe(true);
    const fulfilled = await getProgramEnrollment(superadminId, programId);
    const updatedRequest = fulfilled.ok ? fulfilled.data.students.enrolled.find((person) => person.userId === studentId) : undefined;
    expect(updatedRequest?.primaryId).toBe(secondary.id);
    expect(updatedRequest?.organisationChangeRequested).toBe(false);
    expect((await setEnrolledStudentOrganisations(superadminId, programId, studentId, primary.id, secondary.id)).ok).toBe(false);

    const shown = await getProgramEnrollment(superadminId, programId);
    const enrolled = shown.ok ? shown.data.students.enrolled.find((person) => person.userId === studentId) : undefined;
    expect(shown.ok && shown.data.studentOrganisationCount).toBe(2);
    expect(enrolled?.primaryName).toBe(secondary.name);
    expect(enrolled?.secondaryName).toBe(primary.name);
    expect(enrolled?.organisationsUnlocked).toBe(false);

    expect((await setStudentOrganisationsUnlocked(superadminId, programId, studentId, true)).ok).toBe(true);
    expect((await saveOrganisationChoices(studentId, programId, secondary.id, primary.id)).ok).toBe(false);
    expect((await setEnrolledStudentOrganisations(superadminId, programId, studentId, secondary.id, primary.id)).ok).toBe(true);
    const changed = await getProgramEnrollment(superadminId, programId);
    const updated = changed.ok ? changed.data.students.enrolled.find((person) => person.userId === studentId) : undefined;
    expect(updated?.primaryId).toBe(secondary.id);
    expect(updated?.secondaryId).toBe(primary.id);
    expect(updated?.organisationsUnlocked).toBe(true);

    expect((await setStudentOrganisationsUnlocked(superadminId, programId, studentId, false)).ok).toBe(true);
    expect((await setEnrolledStudentOrganisations(superadminId, programId, studentId, primary.id, secondary.id)).ok).toBe(false);
    expect((await removeStudentFromProgram(superadminId, programId, studentId)).ok).toBe(true);
  });
});
