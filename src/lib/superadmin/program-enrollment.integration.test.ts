import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { requestOrganisationChange, saveOrganisationChoices } from "@/lib/student/program-enrollment";
import { programStudentExport } from "@/lib/superadmin/enrollment-export";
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
    expect(updated?.organisationChanges).toEqual([]);

    expect((await setStudentOrganisationsUnlocked(superadminId, programId, studentId, false)).ok).toBe(true);
    expect((await setEnrolledStudentOrganisations(superadminId, programId, studentId, primary.id, secondary.id)).ok).toBe(false);
    expect((await removeStudentFromProgram(superadminId, programId, studentId)).ok).toBe(true);
  });

  it("removes a mentor from their pods and keeps them as the previous pod mentor", async () => {
    expect((await enrollStudentOnProgram(superadminId, programId, studentId)).ok).toBe(true);
    expect((await enrollMentorOnProgram(superadminId, programId, mentorId)).ok).toBe(true);
    const mentor = await db.user.findUniqueOrThrow({
      where: { id: mentorId },
      select: { mentorProfile: { select: { id: true } } },
    });
    const profileId = mentor.mentorProfile?.id;
    expect(profileId).toBeTruthy();
    if (!profileId) {
      return;
    }
    const enrollment = await db.programEnrollment.findFirstOrThrow({
      where: { programId, student: { userId: studentId } },
      select: { id: true },
    });
    const organisation = await db.organisation.create({
      data: {
        name: `Program enrollment pod ${randomUUID()}`,
        program: "GSOC",
        websiteUrl: "https://pod.example",
        repositoryUrl: "https://github.com/enrollment-pod",
        technologies: ["React"],
        approved: true,
        createdById: superadminId,
      },
      select: { id: true },
    });
    const month = await db.programMonth.create({
      data: {
        programId,
        monthNumber: 1,
        sprintName: "Foundation Sprint",
        calendarYear: 2026,
        calendarMonth: 12,
        startDay: 1,
      },
      select: { id: true },
    });
    const pod = await db.programPod.create({
      data: {
        programId,
        monthId: month.id,
        organisationId: organisation.id,
        name: "POD 1",
        weekNumber: 1,
        mentorId: profileId,
        createdById: superadminId,
        students: { create: [{ enrollmentId: enrollment.id }] },
      },
      select: { id: true },
    });
    const session = await db.programSession.create({
      data: {
        programId,
        monthId: month.id,
        podId: pod.id,
        audience: "POD",
        name: "session 1",
        startsAt: new Date("2026-12-02T10:00:00.000Z"),
        meetingUrl: "https://meet.example/session",
        createdById: superadminId,
        mentors: { create: [{ mentorId: profileId }] },
      },
      select: { id: true },
    });

    const listed = await getProgramEnrollment(superadminId, programId);
    const listedMentor = listed.ok ? listed.data.mentors.enrolled.find((person) => person.userId === mentorId) : undefined;
    expect(listedMentor?.pods).toEqual([{ name: "POD 1", sprintName: "Foundation Sprint", weekNumber: 1 }]);

    expect((await removeMentorFromProgram(superadminId, programId, mentorId)).ok).toBe(true);
    await expect(db.programPod.findUnique({ where: { id: pod.id }, select: { mentorId: true } })).resolves.toEqual({ mentorId: null });
    await expect(
      db.programPodStudent.findUnique({ where: { podId_enrollmentId: { podId: pod.id, enrollmentId: enrollment.id } } }),
    ).resolves.toMatchObject({ previousMentorId: profileId });
    await expect(db.programSessionMentor.count({ where: { sessionId: session.id } })).resolves.toBe(0);
    await expect(db.mentorProgramEnrollment.count({ where: { mentorId: profileId, programId } })).resolves.toBe(0);
    expect((await removeStudentFromProgram(superadminId, programId, studentId)).ok).toBe(true);
  });

  it("exports enrolled students with their organisations and students who are not enrolled", async () => {
    const product = await db.product.findFirst({
      where: { createdById: superadminId },
      select: { id: true },
    });
    expect(product).toBeTruthy();
    if (!product) {
      return;
    }
    const niatId = `NIAT-${randomUUID()}`;
    const phone = "+919811112222";
    const campus = await db.university.create({
      data: {
        name: `Program enrollment campus ${randomUUID()}`,
        location: "Hyderabad",
        createdById: superadminId,
      },
      select: { id: true, name: true },
    });
    const enrolledUser = await insertUser({
      role: "STUDENT",
      email: `export-enrolled${domain}`,
      firstName: "Nakul",
      lastName: "Sondh",
      niatId,
    });
    const waitingUser = await insertUser({
      role: "STUDENT",
      email: `export-waiting${domain}`,
      firstName: "Waiting",
      lastName: "Student",
      niatId: `NIAT-${randomUUID()}`,
    });
    await db.studentProfile.update({
      where: { userId: enrolledUser.id },
      data: { productId: product.id, mobileNumber: phone, universityId: campus.id },
    });
    await db.studentProfile.update({
      where: { userId: waitingUser.id },
      data: { productId: product.id, mobileNumber: "+919800000001" },
    });
    const [primary, secondary] = await Promise.all(
      ["AOSSIE", "FOSSASIA"].map((label) =>
        db.organisation.create({
          data: {
            name: `Program enrollment ${label} ${randomUUID()}`,
            program: "GSOC",
            websiteUrl: `https://${label.toLowerCase()}.example`,
            repositoryUrl: `https://github.com/${label.toLowerCase()}`,
            technologies: ["React"],
            approved: true,
            createdById: superadminId,
          },
          select: { id: true, name: true },
        }),
      ),
    );
    const program = await db.program.create({
      data: {
        name: `Program enrollment export ${randomUUID()}`,
        startsOn: new Date("2026-12-01"),
        endsOn: new Date("2027-04-30"),
        createdById: superadminId,
        products: { create: { productId: product.id } },
        organisations: { create: [{ organisationId: primary.id }, { organisationId: secondary.id }] },
      },
      select: { id: true },
    });
    const profileId = enrolledUser.studentProfile?.id;
    expect(profileId).toBeTruthy();
    if (!profileId) {
      return;
    }
    await db.programEnrollment.create({
      data: {
        studentId: profileId,
        programId: program.id,
        acknowledgedAt: new Date(),
        organisations: {
          create: [
            { organisationId: primary.id, role: "PRIMARY" },
            { organisationId: secondary.id, role: "SECONDARY" },
          ],
        },
      },
    });
    await db.prepSubmission.create({
      data: {
        programId: program.id,
        organisationId: primary.id,
        studentId: profileId,
        githubPrUrl: `https://github.com/export-count/site/pull/${randomUUID()}`,
        repository: "export-count/site",
        raisedOn: new Date("2026-11-10T00:00:00.000Z"),
      },
    });

    const enrolled = await programStudentExport(superadminId, program.id, "enrolled");
    expect(enrolled.ok).toBe(true);
    if (enrolled.ok) {
      expect(enrolled.data.filename).toBe("enrolled-students.csv");
      expect(enrolled.data.csv).toContain("Nakul Sondh");
      expect(enrolled.data.csv).toContain(niatId);
      expect(enrolled.data.csv).toContain(campus.name);
      expect(enrolled.data.csv).toContain(phone);
      expect(enrolled.data.csv).toContain("No of PR raised");
      expect(enrolled.data.csv).toContain(`,1,${primary.name}`);
      expect(enrolled.data.csv).not.toContain("export-enrolled@program-enrollment-admin.example");
      expect(enrolled.data.csv).toContain(primary.name);
      expect(enrolled.data.csv).toContain(secondary.name);
      expect(enrolled.data.csv).not.toContain("Waiting Student");
    }

    const waiting = await programStudentExport(superadminId, program.id, "available");
    expect(waiting.ok).toBe(true);
    if (waiting.ok) {
      expect(waiting.data.filename).toBe("not-enrolled-students.csv");
      expect(waiting.data.csv).toContain("Waiting Student");
      expect(waiting.data.csv).toContain("export-waiting@program-enrollment-admin.example");
      expect(waiting.data.csv).not.toContain("Nakul Sondh");
    }

    const refused = await programStudentExport(adminId, program.id, "enrolled");
    expect(refused.ok).toBe(false);
  });
});
