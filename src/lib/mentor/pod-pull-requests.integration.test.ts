import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { listMentorProgramPullRequests } from "@/lib/mentor/pod-pull-requests";
import { getPullRequest, postReview } from "@/lib/mentor/reviews";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@mentor-pod-pr-test.example";
const stackPrefix = "Mentor Pod PR ";

let mentorUserId = "";
let otherMentorUserId = "";
let programId = "";
let submissionId = "";
let otherSubmissionId = "";

beforeAll(async () => {
  await removeFixtures(domain, stackPrefix);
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
  });
  const outsider = await insertUser({
    role: "STUDENT",
    email: `outsider${domain}`,
    firstName: "Hidden",
    lastName: "Student",
  });
  if (!mentor.mentorProfile || !otherMentor.mentorProfile || !student.studentProfile || !outsider.studentProfile) {
    throw new Error("Fixture profiles were not created.");
  }
  mentorUserId = mentor.id;
  otherMentorUserId = otherMentor.id;

  const organisation = await db.organisation.create({
    data: {
      name: `Accord ${randomUUID()}`,
      program: "GSOC",
      websiteUrl: "https://accord.example",
      repositoryUrl: "https://github.com/accord-project/site",
      technologies: ["React"],
      approved: true,
      createdById: superadmin.id,
    },
    select: { id: true, name: true },
  });
  const program = await db.program.create({
    data: {
      name: `Review fellowship ${randomUUID()}`,
      startsOn: new Date("2026-12-01"),
      endsOn: new Date("2027-04-30"),
      createdById: superadmin.id,
      organisations: { create: [{ organisationId: organisation.id }] },
    },
    select: { id: true },
  });
  programId = program.id;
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
  await db.mentorProgramEnrollment.create({ data: { mentorId: otherMentor.mentorProfile.id, programId: program.id } });
  await db.programPod.create({
    data: {
      programId: program.id,
      monthId: month.id,
      organisationId: organisation.id,
      name: "Accord Pod",
      mentorId: mentor.mentorProfile.id,
      createdById: superadmin.id,
      students: { create: [{ enrollmentId: enrollment.id }] },
    },
  });
  await db.programPod.create({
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
  });
  const stack = await db.techStack.create({ data: { name: `${stackPrefix}${randomUUID()}` }, select: { id: true } });
  const suffix = randomUUID();
  const matching = await db.pRSubmission.create({
    data: {
      studentId: student.studentProfile.id,
      githubPrUrl: `https://github.com/accord-project/site/pull/${suffix}`,
      repository: "accord-project/site",
      techStackId: stack.id,
    },
    select: { id: true },
  });
  const elsewhere = await db.pRSubmission.create({
    data: {
      studentId: student.studentProfile.id,
      githubPrUrl: `https://github.com/other-org/site/pull/${suffix}`,
      repository: "other-org/site",
      techStackId: stack.id,
    },
    select: { id: true },
  });
  const hidden = await db.pRSubmission.create({
    data: {
      studentId: outsider.studentProfile.id,
      githubPrUrl: `https://github.com/accord-project/site/pull/hidden-${suffix}`,
      repository: "accord-project/site",
      techStackId: stack.id,
    },
    select: { id: true },
  });
  submissionId = matching.id;
  otherSubmissionId = hidden.id;
  expect(elsewhere.id).not.toBe(matching.id);
});

afterAll(async () => {
  await removeFixtures(domain, stackPrefix);
});

describe("pod pull requests", () => {
  it("lists a pod student's pull request to that organisation", async () => {
    const result = await listMentorProgramPullRequests(mentorUserId, programId);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.data.items.map((item) => item.submissionId)).toEqual([submissionId]);
    expect(result.data.items[0]).toMatchObject({
      studentName: "Alan Turing",
      podName: "Accord Pod",
      organisationName: expect.stringContaining("Accord"),
      repository: "accord-project/site",
    });
  });

  it("lets the pod mentor evaluate that pull request and hides it from another mentor", async () => {
    expect((await getPullRequest(otherMentorUserId, submissionId, programId)).ok).toBe(false);
    expect((await postReview(mentorUserId, submissionId, { decision: "APPROVED", comment: "Looks good." })).ok).toBe(false);

    const reviewed = await postReview(mentorUserId, submissionId, { decision: "APPROVED", comment: "Looks good." }, programId);
    expect(reviewed.ok).toBe(true);
    const detail = await getPullRequest(mentorUserId, submissionId, programId);
    expect(detail.ok && detail.data.status).toBe("APPROVED");
    expect(detail.ok && detail.data.podName).toBe("Accord Pod");
    expect((await getPullRequest(mentorUserId, otherSubmissionId, programId)).ok).toBe(false);
  });
});
