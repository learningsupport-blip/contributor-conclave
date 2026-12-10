import { z } from "zod";

import { adminInvalid, type AdminError, type AdminSuccess } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { gsocOrganisationWhere } from "@/lib/student/program-organisations";
import type { OrganisationChangeView } from "@/lib/student/organisation-change";
import { requireSuperAdminActor } from "@/lib/superadmin/access";
import {
  archiveReplacedStudentOrganisations,
  organisationChangeSelect,
  presentOrganisationChanges,
} from "@/lib/superadmin/student-organisation-changes";

export type StudentProgramControl = {
  enrollmentId: string;
  programId: string;
  programName: string;
  programReselectionOpen: boolean;
  enrollmentReselectionOpen: boolean;
  primaryId: string | null;
  secondaryId: string | null;
  organisationsUnlocked: boolean;
  organisationChangeRequested: boolean;
  organisations: { id: string; name: string }[];
  organisationChanges: OrganisationChangeView[];
  months: { id: string; monthNumber: number; sprintName: string }[];
  submissions: { id: string; githubPrUrl: string; repository: string; merged: boolean }[];
};

async function enrolledStudent(userId: string) {
  if (!z.uuid().safeParse(userId).success) {
    return null;
  }
  return db.user.findFirst({
    where: { id: userId, role: "STUDENT" },
    select: { id: true, firstName: true, lastName: true, studentProfile: { select: { id: true } } },
  });
}

export async function getStudentProgramControl(
  actorId: string,
  studentUserId: string,
): Promise<AdminSuccess<{ name: string; programs: StudentProgramControl[] }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "students");
  if (!actor.ok) {
    return actor;
  }
  const student = await enrolledStudent(studentUserId);
  if (!student?.studentProfile) {
    return adminInvalid("Student not found.");
  }

  const [enrollments, submissions, prepSubmissions] = await Promise.all([
    db.programEnrollment.findMany({
      where: { studentId: student.studentProfile.id },
      orderBy: { program: { name: "asc" } },
      select: {
        id: true,
        reselectionOpen: true,
        organisationsUnlocked: true,
        organisationChangeRequested: true,
        program: {
          select: {
            id: true,
            name: true,
            reselectionOpen: true,
            organisations: {
              where: { organisation: gsocOrganisationWhere },
              select: { organisation: { select: { id: true, name: true } } },
            },
            months: { orderBy: { monthNumber: "asc" }, select: { id: true, monthNumber: true, sprintName: true } },
          },
        },
        organisations: { select: { role: true, organisationId: true } },
        organisationChanges: { orderBy: { changedAt: "desc" }, select: organisationChangeSelect },
      },
    }),
    db.pRSubmission.findMany({
      where: { studentId: student.studentProfile.id },
      orderBy: { submittedAt: "desc" },
      take: 100,
      select: { id: true, githubPrUrl: true, repository: true, mergedAt: true },
    }),
    db.prepSubmission.findMany({
      where: { studentId: student.studentProfile.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, programId: true, githubPrUrl: true, repository: true, mergedAt: true },
    }),
  ]);

  return {
    ok: true,
    data: {
      name: `${student.firstName} ${student.lastName}`,
      programs: enrollments.map((enrollment) => ({
        enrollmentId: enrollment.id,
        programId: enrollment.program.id,
        programName: enrollment.program.name,
        programReselectionOpen: enrollment.program.reselectionOpen,
        enrollmentReselectionOpen: enrollment.reselectionOpen,
        primaryId: enrollment.organisations.find((choice) => choice.role === "PRIMARY")?.organisationId ?? null,
        secondaryId: enrollment.organisations.find((choice) => choice.role === "SECONDARY")?.organisationId ?? null,
        organisationsUnlocked: enrollment.organisationsUnlocked,
        organisationChangeRequested: enrollment.organisationChangeRequested,
        organisations: enrollment.program.organisations
          .map((link) => link.organisation)
          .sort((left, right) => left.name.localeCompare(right.name)),
        organisationChanges: presentOrganisationChanges(enrollment.organisationChanges),
        months: enrollment.program.months,
        submissions: [
          ...submissions.map((submission) => ({
            id: submission.id,
            githubPrUrl: submission.githubPrUrl,
            repository: submission.repository,
            merged: submission.mergedAt !== null,
          })),
          ...prepSubmissions
            .filter((submission) => submission.programId === enrollment.program.id)
            .map((submission) => ({
              id: submission.id,
              githubPrUrl: submission.githubPrUrl,
              repository: `${submission.repository} · Pre Month Prep`,
              merged: submission.mergedAt !== null,
            })),
        ],
      })),
    },
  };
}

export async function setStudentOrganisations(
  actorId: string,
  studentUserId: string,
  programId: string,
  primaryOrganisationId: string,
  secondaryOrganisationId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "students");
  if (!actor.ok) {
    return actor;
  }
  const student = await enrolledStudent(studentUserId);
  if (!student?.studentProfile || !z.uuid().safeParse(programId).success) {
    return adminInvalid("Student not found.");
  }
  if (primaryOrganisationId === secondaryOrganisationId || !z.uuid().safeParse(primaryOrganisationId).success || !z.uuid().safeParse(secondaryOrganisationId).success) {
    return adminInvalid("Choose two different GSOC-approved organisations.");
  }
  const enrollment = await db.programEnrollment.findUnique({
    where: { studentId_programId: { studentId: student.studentProfile.id, programId } },
    select: { id: true, organisationsUnlocked: true, organisationChangeRequested: true },
  });
  if (!enrollment) {
    return adminInvalid("This student is not enrolled in that program.");
  }
  if (!enrollment.organisationsUnlocked && !enrollment.organisationChangeRequested) {
    return adminInvalid("Organisation locked.");
  }
  const organisations = await db.organisation.findMany({
    where: { id: { in: [primaryOrganisationId, secondaryOrganisationId] }, ...gsocOrganisationWhere, programs: { some: { programId } } },
    select: { id: true },
  });
  if (organisations.length !== 2) {
    return adminInvalid("Choose two different GSOC-approved organisations linked to this program.");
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

export async function setStudentOrganisationsUnlocked(
  actorId: string,
  studentUserId: string,
  programId: string,
  unlocked: boolean,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "students");
  if (!actor.ok) {
    return actor;
  }
  const student = await enrolledStudent(studentUserId);
  if (!student?.studentProfile || !z.uuid().safeParse(programId).success) {
    return adminInvalid("Student not found.");
  }
  const enrollment = await db.programEnrollment.findUnique({
    where: { studentId_programId: { studentId: student.studentProfile.id, programId } },
    select: { id: true },
  });
  if (!enrollment) {
    return adminInvalid("This student is not enrolled in that program.");
  }
  await db.programEnrollment.update({ where: { id: enrollment.id }, data: { organisationsUnlocked: unlocked } });
  return { ok: true, data: { id: enrollment.id } };
}

export async function setReselectionOpen(
  actorId: string,
  input: { studentUserId: string; programId: string; scope: "student" | "program"; open: boolean },
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "students");
  if (!actor.ok) {
    return actor;
  }
  const student = await enrolledStudent(input.studentUserId);
  if (!student?.studentProfile || !z.uuid().safeParse(input.programId).success) {
    return adminInvalid("Student not found.");
  }
  const enrollment = await db.programEnrollment.findUnique({
    where: { studentId_programId: { studentId: student.studentProfile.id, programId: input.programId } },
    select: { id: true, programId: true },
  });
  if (!enrollment) {
    return adminInvalid("This student is not enrolled in that program.");
  }
  if (input.scope === "program") {
    await db.program.update({ where: { id: enrollment.programId }, data: { reselectionOpen: input.open } });
  } else {
    await db.programEnrollment.update({ where: { id: enrollment.id }, data: { reselectionOpen: input.open } });
  }
  return { ok: true, data: { id: enrollment.id } };
}

export async function grantSprintProgress(
  actorId: string,
  studentUserId: string,
  programId: string,
  monthId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "students");
  if (!actor.ok) {
    return actor;
  }
  const student = await enrolledStudent(studentUserId);
  if (!student?.studentProfile || !z.uuid().safeParse(programId).success || !z.uuid().safeParse(monthId).success) {
    return adminInvalid("Choose a later sprint.");
  }
  const enrollment = await db.programEnrollment.findUnique({
    where: { studentId_programId: { studentId: student.studentProfile.id, programId } },
    select: { id: true },
  });
  const month = await db.programMonth.findFirst({
    where: { id: monthId, programId, monthNumber: { gt: 1 } },
    select: { id: true },
  });
  if (!enrollment || !month) {
    return adminInvalid("Choose a later sprint in this program.");
  }
  await db.sprintProgressGrant.upsert({
    where: { enrollmentId_monthId: { enrollmentId: enrollment.id, monthId: month.id } },
    update: { grantedById: actor.data.id },
    create: { enrollmentId: enrollment.id, monthId: month.id, grantedById: actor.data.id },
  });
  return { ok: true, data: { id: month.id } };
}

export async function setSubmissionMerged(
  actorId: string,
  studentUserId: string,
  submissionId: string,
  merged: boolean,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "students");
  if (!actor.ok) {
    return actor;
  }
  const student = await enrolledStudent(studentUserId);
  if (!student?.studentProfile || !z.uuid().safeParse(submissionId).success) {
    return adminInvalid("Choose a pull request.");
  }
  const submission = await db.pRSubmission.findFirst({
    where: { id: submissionId, studentId: student.studentProfile.id },
    select: { id: true },
  });
  const prep = submission
    ? null
    : await db.prepSubmission.findFirst({
        where: { id: submissionId, studentId: student.studentProfile.id },
        select: { id: true },
      });
  if (!submission && !prep) {
    return adminInvalid("Choose a pull request.");
  }
  const mergedAt = merged ? new Date() : null;
  if (submission) {
    await db.pRSubmission.update({ where: { id: submission.id }, data: { mergedAt } });
    return { ok: true, data: { id: submission.id } };
  }
  if (!prep) {
    return adminInvalid("Choose a pull request.");
  }
  await db.prepSubmission.update({ where: { id: prep.id }, data: { mergedAt } });
  return { ok: true, data: { id: prep.id } };
}
