import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { listMentorProgramPods } from "@/lib/mentor/pods";
import { duplicateWeekPods, listPodStudentChoices, saveWeekPod } from "@/lib/superadmin/program-pods";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@mentor-pod-test.example";

let superadminId = "";
let mentorUserId = "";
let otherMentorUserId = "";
let studentUserId = "";
let programId = "";
let otherProgramId = "";

beforeAll(async () => {
  await removeFixtures(domain, "Mentor Pod ");
  const superadmin = await insertUser({ role: "SUPERADMIN", email: `root${domain}`, firstName: "Root", lastName: "Admin" });
  const mentor = await insertUser({
    role: "MENTOR",
    email: `mentor${domain}`,
    firstName: "Grace",
    lastName: "Hopper",
    employeeId: `EMP-${randomUUID()}`,
    approvalStatus: "APPROVED",
  });
  const otherMentor = await insertUser({
    role: "MENTOR",
    email: `other${domain}`,
    firstName: "Ada",
    lastName: "Lovelace",
    employeeId: `EMP-${randomUUID()}`,
    approvalStatus: "APPROVED",
  });
  const student = await insertUser({
    role: "STUDENT",
    email: `student${domain}`,
    firstName: "Alan",
    lastName: "Turing",
    batch: "2026",
    universityName: "Cambridge",
  });
  const outsider = await insertUser({
    role: "STUDENT",
    email: `outsider${domain}`,
    firstName: "Hidden",
    lastName: "Student",
  });
  superadminId = superadmin.id;
  mentorUserId = mentor.id;
  otherMentorUserId = otherMentor.id;
  studentUserId = student.id;
  if (!mentor.mentorProfile || !otherMentor.mentorProfile || !student.studentProfile || !outsider.studentProfile) {
    throw new Error("Fixture profiles were not created.");
  }

  const organisation = await db.organisation.create({
    data: {
      name: `Accord ${randomUUID()}`,
      program: "GSOC",
      websiteUrl: "https://accord.example",
      repositoryUrl: "https://github.com/example/accord",
      technologies: ["React"],
      approved: true,
      createdById: superadmin.id,
    },
    select: { id: true },
  });
  const program = await db.program.create({
    data: {
      name: `Pod fellowship ${randomUUID()}`,
      startsOn: new Date("2026-12-01"),
      endsOn: new Date("2027-04-30"),
      createdById: superadmin.id,
      organisations: { create: [{ organisationId: organisation.id }] },
    },
    select: { id: true },
  });
  const otherProgram = await db.program.create({
    data: {
      name: `Other fellowship ${randomUUID()}`,
      startsOn: new Date("2026-12-01"),
      endsOn: new Date("2027-04-30"),
      createdById: superadmin.id,
    },
    select: { id: true },
  });
  programId = program.id;
  otherProgramId = otherProgram.id;
  const month = await db.programMonth.create({
    data: {
      programId: program.id,
      monthNumber: 1,
      sprintName: "December sprint",
      calendarYear: 2026,
      calendarMonth: 12,
      startDay: 1,
    },
    select: { id: true },
  });
  const enrollment = await db.programEnrollment.create({
    data: { studentId: student.studentProfile.id, programId: program.id, acknowledgedAt: new Date("2026-12-01") },
    select: { id: true },
  });
  const hiddenEnrollment = await db.programEnrollment.create({
    data: { studentId: outsider.studentProfile.id, programId: program.id, acknowledgedAt: new Date("2026-12-01") },
    select: { id: true },
  });
  await db.mentorProgramEnrollment.create({ data: { mentorId: mentor.mentorProfile.id, programId: program.id } });
  await db.mentorProgramEnrollment.create({ data: { mentorId: mentor.mentorProfile.id, programId: otherProgram.id } });
  const pod = await db.programPod.create({
    data: {
      programId: program.id,
      monthId: month.id,
      organisationId: organisation.id,
      name: "Accord Pod",
      weekNumber: 1,
      discordUrl: "https://discord.com/channels/accord",
      mentorId: mentor.mentorProfile.id,
      createdById: superadmin.id,
      students: { create: [{ enrollmentId: enrollment.id }] },
    },
    select: { id: true },
  });
  await db.programSession.create({
    data: {
      programId: program.id,
      monthId: month.id,
      podId: pod.id,
      audience: "POD",
      name: "Pod meeting",
      startsAt: new Date("2026-11-20T12:30:00.000Z"),
      meetingUrl: "https://meet.example/pod",
      createdById: superadmin.id,
    },
  });
  const otherPod = await db.programPod.create({
    data: {
      programId: program.id,
      monthId: month.id,
      organisationId: organisation.id,
      name: "Other Pod",
      weekNumber: 2,
      mentorId: otherMentor.mentorProfile.id,
      createdById: superadmin.id,
      students: { create: [{ enrollmentId: hiddenEnrollment.id }] },
    },
    select: { id: true },
  });
  await db.programSession.create({
    data: {
      programId: program.id,
      monthId: month.id,
      podId: otherPod.id,
      audience: "POD",
      name: "Hidden meeting",
      startsAt: new Date("2026-11-21T12:30:00.000Z"),
      meetingUrl: "https://meet.example/hidden",
      createdById: superadmin.id,
    },
  });
});

afterAll(async () => {
  await removeFixtures(domain, "Mentor Pod ");
});

describe("mentor assigned pods", () => {
  it("shows only the pods a super admin assigned to this mentor, with their students", async () => {
    const result = await listMentorProgramPods(mentorUserId, programId);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.data.programName).toContain("Pod fellowship");
    expect(result.data.pods.map((pod) => pod.name)).toEqual(["Accord Pod"]);
    expect(result.data.pods[0]).toMatchObject({
      organisationName: expect.stringContaining("Accord"),
      sprintName: "December sprint",
      weekNumber: 1,
      discordUrl: "https://discord.com/channels/accord",
      meetings: [
        {
          id: expect.any(String),
          name: "Pod meeting",
          startsAt: new Date("2026-11-20T12:30:00.000Z"),
          meetingUrl: "https://meet.example/pod",
        },
      ],
    });
    expect(result.data.pods[0]?.students).toEqual([
      { enrollmentId: expect.any(String), name: "Alan Turing", batch: "2026", university: "Cambridge" },
    ]);
  });

  it("returns an empty list for an enrolled program with no assigned pods", async () => {
    const result = await listMentorProgramPods(mentorUserId, otherProgramId);
    expect(result.ok && result.data.pods).toEqual([]);
  });

  it("hides a program the mentor has not enrolled in", async () => {
    const result = await listMentorProgramPods(otherMentorUserId, programId);
    expect(result.ok).toBe(false);
  });

  it("copies the previous week's pods without their sessions", async () => {
    const month = await db.programMonth.findFirst({ where: { programId }, select: { id: true } });
    expect(month).toBeTruthy();
    if (!month) {
      return;
    }
    expect((await duplicateWeekPods(superadminId, { programId, monthId: month.id, weekNumber: 1 })).ok).toBe(false);
    const copied = await duplicateWeekPods(superadminId, { programId, monthId: month.id, weekNumber: 2 });
    expect(copied.ok).toBe(true);
    const replica = await db.programPod.findFirst({
      where: { programId, monthId: month.id, weekNumber: 2, name: "Accord Pod" },
      select: { id: true, discordUrl: true, students: { select: { enrollmentId: true } }, sessions: { select: { id: true } } },
    });
    expect(replica?.discordUrl).toBe("https://discord.com/channels/accord");
    expect(replica?.students).toHaveLength(1);
    expect(replica?.sessions).toHaveLength(0);
    expect((await duplicateWeekPods(superadminId, { programId, monthId: month.id, weekNumber: 2 })).ok).toBe(false);
    if (replica) {
      await db.programPod.delete({ where: { id: replica.id } });
    }
  });

  it("assigns chosen students to one pod in a week", async () => {
    const month = await db.programMonth.findFirst({ where: { programId }, select: { id: true } });
    const mentor = await db.mentorProfile.findUnique({ where: { userId: otherMentorUserId }, select: { id: true } });
    const organisation = await db.organisation.findFirst({
      where: { createdById: superadminId, programs: { some: { programId } } },
      select: { id: true, name: true },
    });
    const enrollment = await db.programEnrollment.findFirst({
      where: { programId, student: { userId: studentUserId } },
      select: { id: true },
    });
    expect(month && mentor && organisation && enrollment).toBeTruthy();
    if (!month || !mentor || !organisation || !enrollment) {
      return;
    }
    const secondary = await db.organisation.create({
      data: {
        name: `Side ${randomUUID()}`,
        program: "GSOC",
        websiteUrl: "https://side.example",
        repositoryUrl: "https://github.com/example/side",
        technologies: ["React"],
        approved: true,
        createdById: superadminId,
      },
      select: { id: true },
    });
    await db.programOrganisation.create({ data: { programId, organisationId: secondary.id } });
    await db.studentProgramOrganisation.createMany({
      data: [
        { enrollmentId: enrollment.id, organisationId: organisation.id, role: "PRIMARY" },
        { enrollmentId: enrollment.id, organisationId: secondary.id, role: "SECONDARY" },
      ],
    });
    await db.mentorOrganisation.create({ data: { mentorId: mentor.id, organisationId: organisation.id, assignedById: superadminId } });

    const choices = await listPodStudentChoices(superadminId, programId);
    expect(choices.ok).toBe(true);
    if (!choices.ok) {
      return;
    }
    expect(choices.data.some((student) => student.name === "Alan Turing" && student.primaryName === organisation.name)).toBe(true);
    expect(choices.data.some((student) => student.name === "Hidden Student")).toBe(false);

    const blocked = await saveWeekPod(superadminId, {
      programId,
      monthId: month.id,
      weekNumber: 1,
      name: "Second Pod",
      mentorId: mentor.id,
      discordUrl: "https://discord.gg/secondpod",
      enrollmentIds: [enrollment.id],
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.message).toBe("A student can belong to only one pod.");
    }

    const extra = await insertUser({ role: "STUDENT", email: `pod-only${domain}`, firstName: "Pod", lastName: "Only" });
    if (!extra.studentProfile) {
      throw new Error("Fixture profile was not created.");
    }
    const extraEnrollment = await db.programEnrollment.create({
      data: { studentId: extra.studentProfile.id, programId, acknowledgedAt: new Date("2026-12-01") },
      select: { id: true },
    });
    await db.studentProgramOrganisation.createMany({
      data: [
        { enrollmentId: extraEnrollment.id, organisationId: organisation.id, role: "PRIMARY" },
        { enrollmentId: extraEnrollment.id, organisationId: secondary.id, role: "SECONDARY" },
      ],
    });
    const created = await saveWeekPod(superadminId, {
      programId,
      monthId: month.id,
      weekNumber: 3,
      name: "Solo Pod",
      mentorId: mentor.id,
      discordUrl: "https://discord.gg/solopod",
      enrollmentIds: [extraEnrollment.id],
    });
    expect(created.ok).toBe(true);
    const again = await saveWeekPod(superadminId, {
      programId,
      monthId: month.id,
      weekNumber: 3,
      name: "Another Pod",
      mentorId: mentor.id,
      discordUrl: "https://discord.gg/anotherpod",
      enrollmentIds: [extraEnrollment.id],
    });
    expect(again.ok).toBe(false);
    if (created.ok) {
      await db.programPod.delete({ where: { id: created.data.id } });
    }
  });

  it("rejects a student and an unknown program", async () => {
    expect((await listMentorProgramPods(studentUserId, programId)).ok).toBe(false);
    expect((await listMentorProgramPods(mentorUserId, "not-a-program")).ok).toBe(false);
    expect(superadminId).not.toBe("");
  });
});
