import "server-only";

import { z } from "zod";

import type { AdminError, AdminSuccess } from "@/lib/admin/access";
import { adminInvalid } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { gsocOrganisationWhere } from "@/lib/student/program-organisations";
import { requireSuperAdminActor } from "@/lib/superadmin/access";
import type { OrganisationChangeView } from "@/lib/student/organisation-change";
import { LINKED_ORGANISATION_LIMIT_MAX } from "@/lib/superadmin/program-validation";
import { enrollmentClosedMessage } from "@/lib/superadmin/program-schedule";
import {
  mentorOrganisationChangeSelect,
  presentMentorOrganisationChanges,
} from "@/lib/mentor/organisation-change-history";
import {
  archiveReplacedStudentOrganisations,
  organisationChangeSelect,
  presentOrganisationChanges,
} from "@/lib/superadmin/student-organisation-changes";

export type EnrollmentPerson = {
  userId: string;
  name: string;
  email: string;
};

export type EnrolledMentor = EnrollmentPerson & {
  organisationsUnlocked: boolean;
  organisationChangeRequested: boolean;
  selectedIds: string[];
  organisationNames: string[];
  organisationChanges: OrganisationChangeView[];
  pods: { name: string; sprintName: string; weekNumber: number }[];
};

export type EnrolledStudent = EnrollmentPerson & {
  organisationsUnlocked: boolean;
  organisationChangeRequested: boolean;
  primaryId: string | null;
  primaryName: string | null;
  secondaryId: string | null;
  secondaryName: string | null;
  organisationChanges: OrganisationChangeView[];
};

export type ProgramEnrollmentBoard = {
  programName: string;
  mentorOrganisationCount: number;
  studentOrganisationCount: number;
  organisations: { id: string; name: string }[];
  enrollmentClosed: string | null;
  students: { enrolled: EnrolledStudent[]; available: EnrollmentPerson[] };
  mentors: { enrolled: EnrolledMentor[]; available: EnrollmentPerson[] };
};

function personName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`;
}

async function programForEnrollment(programId: string) {
  if (!z.uuid().safeParse(programId).success) {
    return null;
  }
  return db.program.findUnique({
    where: { id: programId },
    select: {
      id: true,
      name: true,
      active: true,
      endsOn: true,
      mentorOrganisationCount: true,
      studentOrganisationCount: true,
      products: { select: { productId: true } },
    },
  });
}

export async function getProgramEnrollment(
  actorId: string,
  programId: string,
): Promise<AdminSuccess<ProgramEnrollmentBoard> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  const program = await programForEnrollment(programId);
  if (!program) {
    return adminInvalid("Program not found.");
  }
  const productIds = program.products.map((link) => link.productId);

  const [studentEnrollments, availableStudents, mentorEnrollments, availableMentors, organisations] = await Promise.all([
    db.programEnrollment.findMany({
      where: { programId },
      orderBy: { student: { user: { lastName: "asc" } } },
      take: 200,
      select: {
        organisationsUnlocked: true,
        organisationChangeRequested: true,
        id: true,
        organisations: { select: { role: true, organisation: { select: { id: true, name: true } } } },
        student: { select: { user: { select: { id: true, firstName: true, lastName: true, email: true } } } },
        organisationChanges: { orderBy: { changedAt: "desc" }, select: organisationChangeSelect },
      },
    }),
    productIds.length === 0
      ? Promise.resolve([])
      : db.user.findMany({
      where: {
        role: "STUDENT",
        deactivatedAt: null,
        studentProfile: {
          productId: { in: productIds },
          enrollments: { none: { programId } },
        },
      },
      orderBy: { lastName: "asc" },
      take: 200,
      select: { id: true, firstName: true, lastName: true, email: true },
    }),
    db.mentorProgramEnrollment.findMany({
      where: { programId },
      orderBy: { mentor: { user: { lastName: "asc" } } },
      take: 200,
      select: {
        organisationsUnlocked: true,
        organisationChangeRequested: true,
        organisations: {
          orderBy: { createdAt: "asc" },
          select: { organisationId: true, organisation: { select: { name: true } } },
        },
        organisationChanges: { orderBy: { changedAt: "desc" }, select: mentorOrganisationChangeSelect },
        mentor: {
          select: {
            user: { select: { id: true, firstName: true, lastName: true, email: true } },
            pods: {
              where: { programId },
              orderBy: [{ month: { monthNumber: "asc" } }, { weekNumber: "asc" }, { name: "asc" }],
              select: { name: true, weekNumber: true, month: { select: { sprintName: true } } },
            },
          },
        },
      },
    }),
    db.user.findMany({
      where: {
        role: "MENTOR",
        deactivatedAt: null,
        mentorProfile: { approvalStatus: "APPROVED", programEnrollments: { none: { programId } } },
      },
      orderBy: { lastName: "asc" },
      take: 200,
      select: { id: true, firstName: true, lastName: true, email: true },
    }),
    db.organisation.findMany({
      where: { ...gsocOrganisationWhere, programs: { some: { programId } } },
      orderBy: { name: "asc" },
      take: LINKED_ORGANISATION_LIMIT_MAX,
      select: { id: true, name: true },
    }),
  ]);

  return {
    ok: true,
    data: {
      programName: program.name,
      mentorOrganisationCount: program.mentorOrganisationCount,
      studentOrganisationCount: program.studentOrganisationCount,
      organisations,
      enrollmentClosed: enrollmentClosedMessage(program),
      students: {
        enrolled: studentEnrollments.map((enrollment) => {
          const primary = enrollment.organisations.find((choice) => choice.role === "PRIMARY");
          const secondary = enrollment.organisations.find((choice) => choice.role === "SECONDARY");
          return {
            userId: enrollment.student.user.id,
            name: personName(enrollment.student.user.firstName, enrollment.student.user.lastName),
            email: enrollment.student.user.email,
            organisationsUnlocked: enrollment.organisationsUnlocked,
            organisationChangeRequested: enrollment.organisationChangeRequested,
            primaryId: primary?.organisation.id ?? null,
            primaryName: primary?.organisation.name ?? null,
            secondaryId: secondary?.organisation.id ?? null,
            secondaryName: secondary?.organisation.name ?? null,
            organisationChanges: presentOrganisationChanges(enrollment.organisationChanges),
          };
        }),
        available: availableStudents.map((student) => ({
          userId: student.id,
          name: personName(student.firstName, student.lastName),
          email: student.email,
        })),
      },
      mentors: {
        enrolled: mentorEnrollments.map((enrollment) => ({
          userId: enrollment.mentor.user.id,
          name: personName(enrollment.mentor.user.firstName, enrollment.mentor.user.lastName),
          email: enrollment.mentor.user.email,
          organisationsUnlocked: enrollment.organisationsUnlocked,
          organisationChangeRequested: enrollment.organisationChangeRequested,
          selectedIds: enrollment.organisations.map((choice) => choice.organisationId),
          organisationNames: enrollment.organisations.map((choice) => choice.organisation.name),
          organisationChanges: presentMentorOrganisationChanges(enrollment.organisationChanges),
          pods: enrollment.mentor.pods.map((pod) => ({
            name: pod.name,
            sprintName: pod.month.sprintName,
            weekNumber: pod.weekNumber,
          })),
        })),
        available: availableMentors.map((mentor) => ({
          userId: mentor.id,
          name: personName(mentor.firstName, mentor.lastName),
          email: mentor.email,
        })),
      },
    },
  };
}

export async function enrollStudentOnProgram(
  actorId: string,
  programId: string,
  studentUserId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  const program = await programForEnrollment(programId);
  if (!program || !z.uuid().safeParse(studentUserId).success) {
    return adminInvalid("Program not found.");
  }
  const closed = enrollmentClosedMessage(program);
  if (closed) {
    return adminInvalid(closed);
  }
  const student = await db.studentProfile.findUnique({
    where: { userId: studentUserId },
    select: { id: true, productId: true, user: { select: { role: true, deactivatedAt: true } } },
  });
  if (!student || student.user.role !== "STUDENT" || student.user.deactivatedAt) {
    return adminInvalid("Choose a student.");
  }
  if (!student.productId || !program.products.some((link) => link.productId === student.productId)) {
    return adminInvalid("This student is not in a product opened for this program.");
  }
  const existing = await db.programEnrollment.findUnique({
    where: { studentId_programId: { studentId: student.id, programId } },
    select: { id: true },
  });
  if (existing) {
    return adminInvalid("This student is already enrolled.");
  }
  const created = await db.programEnrollment.create({
    data: { studentId: student.id, programId, acknowledgedAt: new Date() },
    select: { id: true },
  });
  return { ok: true, data: created };
}

export async function removeStudentFromProgram(
  actorId: string,
  programId: string,
  studentUserId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(studentUserId).success) {
    return adminInvalid("Choose a student.");
  }
  const enrollment = await db.programEnrollment.findFirst({
    where: { programId, student: { userId: studentUserId } },
    select: { id: true },
  });
  if (!enrollment) {
    return adminInvalid("This student is not enrolled in this program.");
  }
  await db.programEnrollment.delete({ where: { id: enrollment.id } });
  return { ok: true, data: { id: enrollment.id } };
}

export async function enrollMentorOnProgram(
  actorId: string,
  programId: string,
  mentorUserId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  const program = await programForEnrollment(programId);
  if (!program || !z.uuid().safeParse(mentorUserId).success) {
    return adminInvalid("Program not found.");
  }
  const closed = enrollmentClosedMessage(program);
  if (closed) {
    return adminInvalid(closed);
  }
  const mentor = await db.mentorProfile.findUnique({
    where: { userId: mentorUserId },
    select: { id: true, approvalStatus: true, user: { select: { role: true, deactivatedAt: true } } },
  });
  if (!mentor || mentor.user.role !== "MENTOR" || mentor.user.deactivatedAt) {
    return adminInvalid("Choose a mentor.");
  }
  if (mentor.approvalStatus !== "APPROVED") {
    return adminInvalid("Approve this mentor before enrolling them.");
  }
  const existing = await db.mentorProgramEnrollment.findUnique({
    where: { mentorId_programId: { mentorId: mentor.id, programId } },
    select: { id: true },
  });
  if (existing) {
    return adminInvalid("This mentor is already enrolled.");
  }
  const created = await db.mentorProgramEnrollment.create({
    data: { mentorId: mentor.id, programId },
    select: { id: true },
  });
  return { ok: true, data: created };
}

export async function removeMentorFromProgram(
  actorId: string,
  programId: string,
  mentorUserId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(mentorUserId).success) {
    return adminInvalid("Choose a mentor.");
  }
  const enrollment = await db.mentorProgramEnrollment.findFirst({
    where: { programId, mentor: { userId: mentorUserId } },
    select: { id: true, mentorId: true, organisations: { select: { organisationId: true } } },
  });
  if (!enrollment) {
    return adminInvalid("This mentor is not enrolled in this program.");
  }
  const organisationIds = enrollment.organisations.map((organisation) => organisation.organisationId);
  const pods = await db.programPod.findMany({
    where: { programId, mentorId: enrollment.mentorId },
    select: { id: true },
  });
  const podIds = pods.map((pod) => pod.id);
  await db.$transaction(async (tx) => {
    if (podIds.length > 0) {
      await tx.programPodStudent.updateMany({
        where: { podId: { in: podIds } },
        data: { previousMentorId: enrollment.mentorId },
      });
      await tx.programPod.updateMany({ where: { id: { in: podIds } }, data: { mentorId: null } });
    }
    await tx.programSessionMentor.deleteMany({
      where: { mentorId: enrollment.mentorId, session: { programId } },
    });
    if (organisationIds.length > 0) {
      await tx.mentorOrganisation.deleteMany({ where: { mentorId: enrollment.mentorId, organisationId: { in: organisationIds } } });
    }
    await tx.mentorProgramEnrollment.delete({ where: { id: enrollment.id } });
  });
  return { ok: true, data: { id: enrollment.id } };
}

export async function setStudentOrganisationsUnlocked(
  actorId: string,
  programId: string,
  studentUserId: string,
  unlocked: boolean,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(studentUserId).success) {
    return adminInvalid("Choose a student.");
  }
  const enrollment = await db.programEnrollment.findFirst({
    where: { programId, student: { userId: studentUserId } },
    select: { id: true },
  });
  if (!enrollment) {
    return adminInvalid("This student is not enrolled in this program.");
  }
  await db.programEnrollment.update({ where: { id: enrollment.id }, data: { organisationsUnlocked: unlocked } });
  return { ok: true, data: { id: enrollment.id } };
}

export async function setEnrolledStudentOrganisations(
  actorId: string,
  programId: string,
  studentUserId: string,
  primaryOrganisationId: string,
  secondaryOrganisationId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(studentUserId).success) {
    return adminInvalid("Choose a student.");
  }
  if (
    primaryOrganisationId === secondaryOrganisationId ||
    !z.uuid().safeParse(primaryOrganisationId).success ||
    !z.uuid().safeParse(secondaryOrganisationId).success
  ) {
    return adminInvalid("Choose two different approved organisations linked to this program.");
  }
  const enrollment = await db.programEnrollment.findFirst({
    where: { programId, student: { userId: studentUserId } },
    select: { id: true, organisationsUnlocked: true, organisationChangeRequested: true },
  });
  if (!enrollment) {
    return adminInvalid("This student is not enrolled in this program.");
  }
  if (!enrollment.organisationsUnlocked && !enrollment.organisationChangeRequested) {
    return adminInvalid("Organisation locked.");
  }
  const organisations = await db.organisation.findMany({
    where: {
      id: { in: [primaryOrganisationId, secondaryOrganisationId] },
      ...gsocOrganisationWhere,
      programs: { some: { programId } },
    },
    select: { id: true },
  });
  if (organisations.length !== 2) {
    return adminInvalid("Choose two different approved organisations linked to this program.");
  }
  await db.$transaction(async (tx) => {
    await archiveReplacedStudentOrganisations(tx, {
      enrollmentId: enrollment.id,
      changedById: actorId,
      nextPrimaryOrganisationId: primaryOrganisationId,
      nextSecondaryOrganisationId: secondaryOrganisationId,
    });
    await tx.studentProgramOrganisation.deleteMany({ where: { enrollmentId: enrollment.id } });
    await tx.studentProgramOrganisation.createMany({
      data: [
        { enrollmentId: enrollment.id, organisationId: primaryOrganisationId, role: "PRIMARY" },
        { enrollmentId: enrollment.id, organisationId: secondaryOrganisationId, role: "SECONDARY" },
      ],
    });
    await tx.programEnrollment.update({ where: { id: enrollment.id }, data: { organisationChangeRequested: false } });
  });
  return { ok: true, data: { id: enrollment.id } };
}
