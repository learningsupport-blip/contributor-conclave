import "server-only";

import { z } from "zod";

import type { AdminError, AdminSuccess } from "@/lib/admin/access";
import { adminInvalid } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { requireMentorActor } from "@/lib/mentor/access";
import { enrollmentClosedMessage, formatRange, openEnrollmentDate } from "@/lib/superadmin/program-schedule";
import { requireSuperAdminActor } from "@/lib/superadmin/access";
import {
  mentorOrganisationChangeSelect,
  presentMentorOrganisationChanges,
  archiveReplacedMentorOrganisations,
} from "@/lib/mentor/organisation-change-history";
import { MENTOR_PROGRAM_ORGANISATION_COUNT, type MentorProgramChoice, type MentorProgramOffer } from "@/lib/mentor/program-enrollment-shared";

export { MENTOR_PROGRAM_ORGANISATION_COUNT, type MentorProgramChoice, type MentorProgramOffer };

function spanLabel(startsOn: Date, endsOn: Date): string {
  return formatRange(startsOn, endsOn);
}

export async function listMentorPrograms(userId: string): Promise<AdminSuccess<{ offers: MentorProgramOffer[]; enrolled: MentorProgramChoice[] }> | AdminError> {
  const actor = await requireMentorActor(userId);
  if (!actor.ok) {
    return actor;
  }

  const [programs, enrollments] = await Promise.all([
    db.program.findMany({
      where: {
        active: true,
        endsOn: { gte: openEnrollmentDate() },
        mentorEnrollments: { none: { mentorId: actor.data.mentorId } },
      },
      orderBy: { name: "asc" },
      take: 20,
      select: {
        id: true,
        name: true,
        startsOn: true,
        endsOn: true,
        mentorOrganisationCount: true,
        organisations: {
          where: { organisation: { approved: true } },
          select: { organisation: { select: { id: true, name: true } } },
          orderBy: { organisation: { name: "asc" } },
        },
      },
    }),
    db.mentorProgramEnrollment.findMany({
      where: { mentorId: actor.data.mentorId },
      orderBy: { program: { name: "asc" } },
      take: 20,
      select: {
        program: {
          select: {
            id: true,
            name: true,
            startsOn: true,
            endsOn: true,
            mentorOrganisationCount: true,
            organisations: {
              where: { organisation: { approved: true } },
              select: { organisation: { select: { id: true, name: true } } },
              orderBy: { organisation: { name: "asc" } },
            },
          },
        },
        organisationsUnlocked: true,
        organisationChangeRequested: true,
        organisations: { select: { organisationId: true } },
        organisationChanges: { orderBy: { changedAt: "desc" }, select: mentorOrganisationChangeSelect },
      },
    }),
  ]);

  return {
    ok: true,
    data: {
      offers: programs.map((program) => ({
        id: program.id,
        name: program.name,
        spanLabel: spanLabel(program.startsOn, program.endsOn),
        choosesOrganisations: program.mentorOrganisationCount > 0,
        organisationCount: program.mentorOrganisationCount,
        options: program.organisations.map((link) => link.organisation),
      })),
      enrolled: enrollments.map((enrollment) => ({
        id: enrollment.program.id,
        name: enrollment.program.name,
        spanLabel: spanLabel(enrollment.program.startsOn, enrollment.program.endsOn),
        choosesOrganisations: enrollment.program.mentorOrganisationCount > 0,
        organisationsUnlocked: enrollment.organisationsUnlocked,
        organisationChangeRequested: enrollment.organisationChangeRequested,
        organisationCount: enrollment.program.mentorOrganisationCount,
        selectedIds: enrollment.organisations.map((organisation) => organisation.organisationId),
        options: enrollment.program.organisations.map((link) => link.organisation),
        organisationChanges: presentMentorOrganisationChanges(enrollment.organisationChanges),
      })),
    },
  };
}

export async function enrollMentorInProgram(
  userId: string,
  programId: string,
  organisationIds: string[] = [],
  acknowledged = false,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireMentorActor(userId);
  if (!actor.ok) {
    return actor;
  }
  if (!acknowledged) {
    return adminInvalid("Acknowledge the guidelines before enrolling.");
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Choose a program.");
  }
  const program = await db.program.findFirst({
    where: { id: programId },
    select: { id: true, active: true, endsOn: true, mentorOrganisationCount: true },
  });
  if (!program) {
    return adminInvalid("Choose a program.");
  }
  const closed = enrollmentClosedMessage(program);
  if (closed) {
    return adminInvalid(closed);
  }
  const existing = await db.mentorProgramEnrollment.findUnique({
    where: { mentorId_programId: { mentorId: actor.data.mentorId, programId } },
    select: { id: true },
  });
  if (existing) {
    return adminInvalid("You are already enrolled in this program.");
  }
  if (program.mentorOrganisationCount < 1) {
    const created = await db.mentorProgramEnrollment.create({
      data: { mentorId: actor.data.mentorId, programId },
      select: { id: true },
    });
    return { ok: true, data: created };
  }
  const accepted = await acceptedOrganisations(programId, organisationIds);
  if (!accepted.ok) {
    return accepted;
  }
  const unique = [...new Set(organisationIds)];
  const created = await db.$transaction(async (tx) => {
    const enrollment = await tx.mentorProgramEnrollment.create({
      data: { mentorId: actor.data.mentorId, programId },
      select: { id: true },
    });
    await tx.mentorProgramOrganisation.createMany({
      data: unique.map((organisationId) => ({ enrollmentId: enrollment.id, organisationId })),
    });
    await tx.mentorOrganisation.createMany({
      data: unique.map((organisationId) => ({ mentorId: actor.data.mentorId, organisationId, assignedById: actor.data.userId })),
      skipDuplicates: true,
    });
    return enrollment;
  });
  return { ok: true, data: created };
}

async function replaceOrganisations(input: {
  mentorId: string;
  enrollmentId: string;
  previousIds: string[];
  organisationIds: string[];
  assignedById: string;
}): Promise<void> {
  const next = new Set(input.organisationIds);
  const removed = input.previousIds.filter((id) => !next.has(id));
  const added = input.organisationIds.filter((id) => !input.previousIds.includes(id));
  await db.$transaction(async (tx) => {
    await archiveReplacedMentorOrganisations(tx, {
      enrollmentId: input.enrollmentId,
      changedById: input.assignedById,
      previousOrganisationIds: input.previousIds,
      nextOrganisationIds: input.organisationIds,
    });
    await tx.mentorProgramOrganisation.deleteMany({ where: { enrollmentId: input.enrollmentId } });
    await tx.mentorProgramOrganisation.createMany({
      data: input.organisationIds.map((organisationId) => ({ enrollmentId: input.enrollmentId, organisationId })),
    });
    if (removed.length > 0) {
      await tx.mentorOrganisation.deleteMany({ where: { mentorId: input.mentorId, organisationId: { in: removed } } });
    }
    if (added.length > 0) {
      await tx.mentorOrganisation.createMany({
        data: added.map((organisationId) => ({ mentorId: input.mentorId, organisationId, assignedById: input.assignedById })),
        skipDuplicates: true,
      });
    }
  });
}

async function acceptedOrganisations(programId: string, organisationIds: string[]): Promise<AdminError | { ok: true }> {
  const program = await db.program.findUnique({ where: { id: programId }, select: { mentorOrganisationCount: true } });
  const required = program?.mentorOrganisationCount ?? 0;
  if (required < 1) {
    return adminInvalid("This program does not ask mentors to choose organisations.");
  }
  const unique = [...new Set(organisationIds)];
  if (unique.length !== required || unique.some((id) => !z.uuid().safeParse(id).success)) {
    return adminInvalid(required === 1 ? "Choose one organisation." : `Choose ${required} different organisations.`);
  }
  const matches = await db.organisation.findMany({
    where: { id: { in: unique }, approved: true, programs: { some: { programId } } },
    select: { id: true },
  });
  if (matches.length !== unique.length) {
    return adminInvalid(
      required === 1
        ? "Choose an organisation approved in Resource Management and linked to this program."
        : `Choose ${required} organisations approved in Resource Management and linked to this program.`,
    );
  }
  return { ok: true };
}

export async function saveMentorProgramOrganisations(
  userId: string,
  programId: string,
  organisationIds: string[],
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireMentorActor(userId);
  if (!actor.ok) {
    return actor;
  }
  return writeOrganisations(actor.data.mentorId, programId, organisationIds, actor.data.userId, "mentor");
}

export async function requestMentorOrganisationChange(
  userId: string,
  programId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireMentorActor(userId);
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Choose a program.");
  }
  const enrollment = await db.mentorProgramEnrollment.findUnique({
    where: { mentorId_programId: { mentorId: actor.data.mentorId, programId } },
    select: {
      id: true,
      organisationChangeRequested: true,
      organisations: { select: { organisationId: true } },
      program: { select: { mentorOrganisationCount: true } },
    },
  });
  if (!enrollment) {
    return adminInvalid("Enroll in the program before requesting a change.");
  }
  const required = enrollment.program.mentorOrganisationCount;
  if (required < 1 || enrollment.organisations.length !== required) {
    return adminInvalid("Choose your organisations before requesting a change.");
  }
  if (!enrollment.organisationChangeRequested) {
    await db.mentorProgramEnrollment.update({
      where: { id: enrollment.id },
      data: { organisationChangeRequested: true },
    });
  }
  return { ok: true, data: { id: enrollment.id } };
}

export async function setMentorOrganisationsUnlocked(
  actorId: string,
  mentorUserId: string,
  programId: string,
  unlocked: boolean,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "mentors");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(mentorUserId).success || !z.uuid().safeParse(programId).success) {
    return adminInvalid("Choose a mentor and a program.");
  }
  const enrollment = await db.mentorProgramEnrollment.findFirst({
    where: { programId, mentor: { userId: mentorUserId } },
    select: { id: true },
  });
  if (!enrollment) {
    return adminInvalid("This mentor is not enrolled in that program.");
  }
  await db.mentorProgramEnrollment.update({ where: { id: enrollment.id }, data: { organisationsUnlocked: unlocked } });
  return { ok: true, data: { id: enrollment.id } };
}

export async function setMentorProgramOrganisations(
  actorId: string,
  mentorUserId: string,
  programId: string,
  organisationIds: string[],
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "mentors");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(mentorUserId).success) {
    return adminInvalid("Choose a mentor.");
  }
  const mentor = await db.mentorProfile.findUnique({ where: { userId: mentorUserId }, select: { id: true } });
  if (!mentor) {
    return adminInvalid("Choose a mentor.");
  }
  return writeOrganisations(mentor.id, programId, organisationIds, actor.data.id, "override");
}

export async function setEnrolledMentorOrganisations(
  actorId: string,
  programId: string,
  mentorUserId: string,
  organisationIds: string[],
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(mentorUserId).success) {
    return adminInvalid("Choose a mentor.");
  }
  const mentor = await db.mentorProfile.findUnique({ where: { userId: mentorUserId }, select: { id: true } });
  if (!mentor) {
    return adminInvalid("Choose a mentor.");
  }
  return writeOrganisations(mentor.id, programId, organisationIds, actor.data.id, "requested");
}

export async function setEnrolledMentorOrganisationsUnlocked(
  actorId: string,
  programId: string,
  mentorUserId: string,
  unlocked: boolean,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(mentorUserId).success || !z.uuid().safeParse(programId).success) {
    return adminInvalid("Choose a mentor and a program.");
  }
  const enrollment = await db.mentorProgramEnrollment.findFirst({
    where: { programId, mentor: { userId: mentorUserId } },
    select: { id: true },
  });
  if (!enrollment) {
    return adminInvalid("This mentor is not enrolled in that program.");
  }
  await db.mentorProgramEnrollment.update({ where: { id: enrollment.id }, data: { organisationsUnlocked: unlocked } });
  return { ok: true, data: { id: enrollment.id } };
}

async function writeOrganisations(
  mentorId: string,
  programId: string,
  organisationIds: string[],
  assignedById: string,
  mode: "mentor" | "override" | "requested",
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Choose a program.");
  }
  const program = await db.program.findUnique({
    where: { id: programId },
    select: { id: true, mentorOrganisationCount: true },
  });
  if (!program) {
    return adminInvalid("Choose a program.");
  }
  if (program.mentorOrganisationCount < 1) {
    return adminInvalid("This program does not ask mentors to choose organisations.");
  }
  const accepted = await acceptedOrganisations(programId, organisationIds);
  if (!accepted.ok) {
    return accepted;
  }
  const enrollment = await db.mentorProgramEnrollment.findUnique({
    where: { mentorId_programId: { mentorId, programId } },
    select: {
      id: true,
      organisationsUnlocked: true,
      organisationChangeRequested: true,
      organisations: { select: { organisationId: true } },
    },
  });
  if (!enrollment) {
    return adminInvalid("Enroll in this program before choosing organisations.");
  }
  if (mode === "mentor" && !enrollment.organisationsUnlocked) {
    return adminInvalid("Organisation locked.");
  }
  if (mode !== "mentor" && !enrollment.organisationsUnlocked && !enrollment.organisationChangeRequested) {
    return adminInvalid("Organisation locked.");
  }
  await replaceOrganisations({
    mentorId,
    enrollmentId: enrollment.id,
    previousIds: enrollment.organisations.map((organisation) => organisation.organisationId),
    organisationIds: [...new Set(organisationIds)],
    assignedById,
  });
  if (mode !== "mentor") {
    await db.mentorProgramEnrollment.update({
      where: { id: enrollment.id },
      data: { organisationChangeRequested: false },
    });
  }
  return { ok: true, data: { id: enrollment.id } };
}
