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

  it("moves pull requests from a replaced organisation into Other and only counts an empty replacement", async () => {
    const [kept, replaced, next] = approvedIds;
    expect(kept && replaced && next).toBeTruthy();
    if (!kept || !replaced || !next) {
      return;
    }
    const another = await db.organisation.create({
      data: {
        name: `Mentor change ${randomUUID()}`,
        program: "GSOC",
        websiteUrl: "https://mentor-change.example",
        repositoryUrl: "https://github.com/example/mentor-change",
        technologies: ["TypeScript"],
        approved: true,
        createdById: superadminId,
      },
      select: { id: true },
    });
    const program = await db.program.create({
      data: {
        name: `Mentor change ${randomUUID()}`,
        startsOn: new Date("2026-12-01"),
        endsOn: new Date("2027-04-30"),
        createdById: superadminId,
        active: true,
        mentorChoosesOrganisations: true,
        mentorOrganisationCount: 2,
        organisations: {
          create: [kept, replaced, next, another.id].map((organisationId) => ({ organisationId })),
        },
      },
      select: { id: true },
    });
    expect((await enrollMentorInProgram(mentorUserId, program.id, [kept, replaced], true)).ok).toBe(true);
    const profile = await db.mentorProfile.findUnique({
      where: { userId: mentorUserId },
      select: { id: true },
    });
    expect(profile?.id).toBeTruthy();
    if (!profile) {
      return;
    }
    const url = `https://github.com/mentor-org-change/site/pull/${randomUUID()}`;
    await db.prepSubmission.create({
      data: {
        programId: program.id,
        organisationId: replaced,
        mentorId: profile.id,
        githubPrUrl: url,
        repository: "mentor-org-change/site",
        raisedOn: new Date("2026-11-10T00:00:00.000Z"),
      },
    });

    expect((await setMentorProgramOrganisations(superadminId, mentorUserId, program.id, [kept, next])).ok).toBe(false);
    expect((await setEnrolledMentorOrganisations(superadminId, program.id, mentorUserId, [kept, next])).ok).toBe(false);
    expect((await requestMentorOrganisationChange(mentorUserId, program.id)).ok).toBe(true);
    expect((await setEnrolledMentorOrganisations(superadminId, program.id, mentorUserId, [kept, next])).ok).toBe(true);

    const moved = await db.mentorOrganisationChange.findMany({
      where: { enrollment: { programId: program.id } },
      orderBy: { changedAt: "asc" },
      select: {
        organisations: { select: { organisationId: true, removed: true } },
        pullRequests: { select: { githubPrUrl: true, organisationId: true } },
      },
    });
    expect(moved).toHaveLength(1);
    expect(moved[0]?.organisations.some((row) => row.removed && row.organisationId === replaced)).toBe(true);
    expect(moved[0]?.pullRequests).toEqual([{ githubPrUrl: url, organisationId: replaced }]);

    expect((await requestMentorOrganisationChange(mentorUserId, program.id)).ok).toBe(true);
    expect((await setEnrolledMentorOrganisations(superadminId, program.id, mentorUserId, [kept, another.id])).ok).toBe(true);
    const counted = await db.mentorOrganisationChange.findMany({
      where: { enrollment: { programId: program.id } },
      orderBy: { changedAt: "asc" },
      select: { pullRequests: { select: { githubPrUrl: true } } },
    });
    expect(counted).toHaveLength(2);
    expect(counted[0]?.pullRequests.map((row) => row.githubPrUrl)).toEqual([url]);
    expect(counted[1]?.pullRequests).toEqual([]);

    expect((await requestMentorOrganisationChange(mentorUserId, program.id)).ok).toBe(true);
    expect((await setEnrolledMentorOrganisations(superadminId, program.id, mentorUserId, [another.id, kept])).ok).toBe(true);
    expect(await db.mentorOrganisationChange.count({ where: { enrollment: { programId: program.id } } })).toBe(2);
  });
});
