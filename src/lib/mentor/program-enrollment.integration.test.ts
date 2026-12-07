import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import {
  enrollMentorInProgram,
  listMentorPrograms,
  requestMentorOrganisationChange,
  saveMentorProgramOrganisations,
  setEnrolledMentorOrganisations,
  setMentorOrganisationsUnlocked,
  setMentorProgramOrganisations,
} from "@/lib/mentor/program-enrollment";
import { setMentorOrganisationCount } from "@/lib/superadmin/programs";
import { getManagedMentor } from "@/lib/superadmin/mentors";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@mentor-program-test.example";

let superadminId = "";
let mentorUserId = "";
let programId = "";
let approvedIds: string[] = [];
let unapprovedId = "";
let unlinkedId = "";

beforeAll(async () => {
  await removeFixtures(domain, "Mentor Program ");
  const superadmin = await insertUser({ role: "SUPERADMIN", email: `root${domain}`, firstName: "Root", lastName: "Admin" });
  const mentor = await insertUser({
    role: "MENTOR",
    email: `mentor${domain}`,
    firstName: "Grace",
    lastName: "Hopper",
    employeeId: `EMP-${randomUUID()}`,
    githubUsername: `grace-${randomUUID().slice(0, 8)}`,
    approvalStatus: "APPROVED",
  });
  superadminId = superadmin.id;
  mentorUserId = mentor.id;
  const organisations = await Promise.all(
    ["One", "Two", "Three"].map((label) =>
      db.organisation.create({
        data: {
          name: `${label} ${randomUUID()}`,
          program: "GSOC",
          websiteUrl: `https://${label.toLowerCase()}.example`,
          repositoryUrl: `https://github.com/example/${label.toLowerCase()}`,
          technologies: ["React"],
          approved: true,
          createdById: superadmin.id,
        },
        select: { id: true },
      }),
    ),
  );
  approvedIds = organisations.map((organisation) => organisation.id);
  const unapproved = await db.organisation.create({
    data: {
      name: `Hidden ${randomUUID()}`,
      program: "GSOC",
      websiteUrl: "https://hidden.example",
      repositoryUrl: "https://github.com/example/hidden",
      technologies: ["Go"],
      approved: false,
      createdById: superadmin.id,
    },
    select: { id: true },
  });
  const unlinked = await db.organisation.create({
    data: {
      name: `Loose ${randomUUID()}`,
      program: "GSOC",
      websiteUrl: "https://loose.example",
      repositoryUrl: "https://github.com/example/loose",
      technologies: ["Rust"],
      approved: true,
      createdById: superadmin.id,
    },
    select: { id: true },
  });
  unapprovedId = unapproved.id;
  unlinkedId = unlinked.id;
  const program = await db.program.create({
    data: {
      name: `Mentor fellowship ${randomUUID()}`,
      startsOn: new Date("2026-12-01"),
      endsOn: new Date("2027-04-30"),
      createdById: superadmin.id,
      active: true,
      organisations: { create: approvedIds.map((organisationId) => ({ organisationId })) },
    },
    select: { id: true },
  });
  programId = program.id;
});

afterAll(async () => {
  await removeFixtures(domain, "Mentor Program ");
});

describe("mentor program enrollment", () => {
  it("shows approved linked organisations and keeps the mentor's three choices overridable", async () => {
    const before = await listMentorPrograms(mentorUserId);
    expect(before.ok && before.data.offers.some((offer) => offer.id === programId && !offer.choosesOrganisations)).toBe(true);

    const gated = await db.program.create({
      data: {
        name: `Mentor choice ${randomUUID()}`,
        startsOn: new Date("2026-12-01"),
        endsOn: new Date("2027-04-30"),
        createdById: superadminId,
        active: true,
        mentorChoosesOrganisations: true,
        mentorOrganisationCount: 3,
        organisations: { create: approvedIds.map((organisationId) => ({ organisationId })) },
      },
      select: { id: true },
    });
    const [firstChoice, secondChoice] = approvedIds;
    expect(firstChoice && secondChoice).toBeTruthy();
    expect((await enrollMentorInProgram(mentorUserId, gated.id, [], true)).ok).toBe(false);
    if (firstChoice && secondChoice) {
      expect((await enrollMentorInProgram(mentorUserId, gated.id, [firstChoice, secondChoice], true)).ok).toBe(false);
    }
    expect((await enrollMentorInProgram(mentorUserId, gated.id, approvedIds, true)).ok).toBe(true);

    expect((await enrollMentorInProgram(mentorUserId, programId, [], true)).ok).toBe(true);
    const enrolled = await getManagedMentor(superadminId, mentorUserId);
    expect(enrolled.ok && enrolled.data.programs.some((program) => program.programId === programId && program.organisations.length === 0)).toBe(true);
    expect((await saveMentorProgramOrganisations(mentorUserId, programId, approvedIds)).ok).toBe(false);

    expect((await setMentorOrganisationCount(superadminId, programId, 3)).ok).toBe(true);
    const [first, second, third] = approvedIds;
    expect(first && second && third).toBeTruthy();
    if (!first || !second || !third) {
      return;
    }
    expect((await saveMentorProgramOrganisations(mentorUserId, programId, [first, second])).ok).toBe(false);
    expect((await saveMentorProgramOrganisations(mentorUserId, programId, [first, second, unapprovedId])).ok).toBe(false);
    expect((await saveMentorProgramOrganisations(mentorUserId, programId, [first, second, unlinkedId])).ok).toBe(false);
    expect((await saveMentorProgramOrganisations(mentorUserId, programId, approvedIds)).ok).toBe(false);
    expect((await setMentorOrganisationsUnlocked(superadminId, mentorUserId, programId, true)).ok).toBe(true);

    expect((await saveMentorProgramOrganisations(mentorUserId, programId, approvedIds)).ok).toBe(true);
    const chosen = await listMentorPrograms(mentorUserId);
    expect(chosen.ok && chosen.data.enrolled.find((program) => program.id === programId)?.selectedIds.sort()).toEqual([...approvedIds].sort());

    expect((await saveMentorProgramOrganisations(mentorUserId, programId, [first, second, first])).ok).toBe(false);
    const swapped = [third, first, second];
    expect((await setMentorProgramOrganisations(superadminId, mentorUserId, programId, swapped)).ok).toBe(true);
    const mentor = await db.mentorProfile.findUnique({
      where: { userId: mentorUserId },
      select: { organisationAssignments: { select: { organisationId: true } } },
    });
    expect(mentor?.organisationAssignments.map((assignment) => assignment.organisationId).sort()).toEqual([...swapped].sort());
    const managed = await getManagedMentor(superadminId, mentorUserId);
    const shown = managed.ok ? managed.data.programs.find((program) => program.programId === programId) : undefined;
    expect(shown?.choosesOrganisations).toBe(true);
    expect(shown?.organisationsUnlocked).toBe(true);
    expect(shown?.organisations.map((organisation) => organisation.id).sort()).toEqual([...swapped].sort());

    expect((await setMentorOrganisationsUnlocked(superadminId, mentorUserId, programId, false)).ok).toBe(true);
    expect((await setEnrolledMentorOrganisations(superadminId, programId, mentorUserId, approvedIds)).ok).toBe(false);
    expect((await requestMentorOrganisationChange(mentorUserId, programId)).ok).toBe(true);
    const requested = await db.mentorProgramEnrollment.findFirst({
      where: { programId, mentor: { userId: mentorUserId } },
      select: { organisationChangeRequested: true },
    });
    expect(requested?.organisationChangeRequested).toBe(true);
    const nextChoice = [second, third, first];
    expect((await setEnrolledMentorOrganisations(superadminId, programId, mentorUserId, nextChoice)).ok).toBe(true);
    const fulfilled = await db.mentorProgramEnrollment.findFirst({
      where: { programId, mentor: { userId: mentorUserId } },
      select: { organisationChangeRequested: true, organisations: { select: { organisationId: true } } },
    });
    expect(fulfilled?.organisationChangeRequested).toBe(false);
    expect(fulfilled?.organisations.map((organisation) => organisation.organisationId).sort()).toEqual([...nextChoice].sort());
    expect((await setEnrolledMentorOrganisations(superadminId, programId, mentorUserId, approvedIds)).ok).toBe(false);
  });
});
