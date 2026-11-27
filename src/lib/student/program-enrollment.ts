import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";

import { db } from "@/lib/db";
import { logError } from "@/lib/log";
import { gsocOrganisationWhere } from "@/lib/student/program-organisations";
import type { OrganisationChoice, ProgramOffer } from "@/lib/student/program-enrollment-shared";
import { enrollmentClosedMessage, formatRange, openEnrollmentDate } from "@/lib/superadmin/program-schedule";

export { enrollmentGuidelines, mergeRate, reselectionIsOpen } from "@/lib/student/program-enrollment-shared";
export type { OrganisationChoice, OrganisationRoleName, ProgramOffer } from "@/lib/student/program-enrollment-shared";

type EnrollmentResult = { ok: true } | { ok: false; message: string };

async function studentProduct(userId: string) {
  return db.studentProfile.findUnique({
    where: { userId },
    select: { id: true, productId: true },
  });
}

export async function listProgramOffers(userId: string): Promise<ProgramOffer[]> {
  const profile = await studentProduct(userId);
  if (!profile?.productId) {
    return [];
  }

  const programs = await db.program.findMany({
    where: {
      active: true,
      endsOn: { gte: openEnrollmentDate() },
      products: { some: { productId: profile.productId } },
      enrollments: { none: { studentId: profile.id } },
    },
    orderBy: { name: "asc" },
    take: 20,
    select: { id: true, name: true, active: true, startsOn: true, endsOn: true },
  });

  return programs.map((program) => ({
    id: program.id,
    name: program.name,
    spanLabel: formatRange(program.startsOn, program.endsOn),
    active: program.active,
  }));
}

export async function listOrganisationChoices(userId: string): Promise<OrganisationChoice[]> {
  const profile = await studentProduct(userId);
  if (!profile?.productId) {
    return [];
  }

  const enrollments = await db.programEnrollment.findMany({
    where: {
      studentId: profile.id,
      program: { active: true, products: { some: { productId: profile.productId } } },
      OR: [
        { organisations: { none: { role: "PRIMARY", organisation: gsocOrganisationWhere } } },
        { organisations: { none: { role: "SECONDARY", organisation: gsocOrganisationWhere } } },
      ],
    },
    orderBy: { program: { name: "asc" } },
    take: 20,
    select: {
      program: {
        select: {
          id: true,
          name: true,
          organisations: {
            where: { organisation: gsocOrganisationWhere },
            select: { organisation: { select: { id: true, name: true, repositoryUrl: true } } },
          },
        },
      },
    },
  });

  return enrollments.map((enrollment) => ({
    programId: enrollment.program.id,
    programName: enrollment.program.name,
    organisations: enrollment.program.organisations
      .map((link) => link.organisation)
      .sort((left, right) => left.name.localeCompare(right.name)),
  }));
}

export async function enrollInProgram(userId: string, programId: string, acknowledged: boolean): Promise<EnrollmentResult> {
  if (!acknowledged) {
    return { ok: false, message: "Acknowledge the guidelines before enrolling." };
  }
  if (!z.uuid().safeParse(programId).success) {
    return { ok: false, message: "This program is not open for you." };
  }

  const profile = await studentProduct(userId);
  if (!profile?.productId) {
    return { ok: false, message: "This program is not open for you." };
  }

  const program = await db.program.findFirst({
    where: { id: programId, products: { some: { productId: profile.productId } } },
    select: { id: true, active: true, endsOn: true },
  });
  if (!program) {
    return { ok: false, message: "This program is not open for you." };
  }
  const closed = enrollmentClosedMessage(program);
  if (closed) {
    return { ok: false, message: closed };
  }

  try {
    await db.programEnrollment.create({
      data: { studentId: profile.id, programId, acknowledgedAt: new Date() },
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, message: "You are already enrolled in this program." };
    }
    logError("program_enrollment_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, message: "The enrollment could not be saved." };
  }
}

async function gsocPair(programId: string, primaryOrganisationId: string, secondaryOrganisationId: string): Promise<boolean> {
  if (primaryOrganisationId === secondaryOrganisationId) {
    return false;
  }
  if (!z.uuid().safeParse(primaryOrganisationId).success || !z.uuid().safeParse(secondaryOrganisationId).success) {
    return false;
  }
  const organisations = await db.organisation.findMany({
    where: {
      id: { in: [primaryOrganisationId, secondaryOrganisationId] },
      ...gsocOrganisationWhere,
      programs: { some: { programId } },
    },
    select: { id: true },
  });
  return organisations.length === 2;
}

export async function saveOrganisationChoices(
  userId: string,
  programId: string,
  primaryOrganisationId: string,
  secondaryOrganisationId: string,
): Promise<EnrollmentResult> {
  const profile = await studentProduct(userId);
  if (!profile) {
    return { ok: false, message: "Choose a primary organisation and a secondary organisation." };
  }
  const enrollment = await db.programEnrollment.findUnique({
    where: { studentId_programId: { studentId: profile.id, programId } },
    select: {
      id: true,
      organisationsUnlocked: true,
      program: { select: { active: true } },
      organisations: { select: { role: true } },
    },
  });
  if (!enrollment) {
    return { ok: false, message: "Enroll in the program before choosing organisations." };
  }
  if (!enrollment.program.active) {
    return { ok: false, message: "This program is inactive." };
  }
  const chosen = new Set(enrollment.organisations.map((choice) => choice.role));
  if (chosen.has("PRIMARY") && chosen.has("SECONDARY")) {
    if (!enrollment.organisationsUnlocked) {
      return { ok: false, message: "Organisation locked." };
    }
    return { ok: false, message: "Only an administrator can change these organisations." };
  }
  if (primaryOrganisationId === secondaryOrganisationId) {
    return { ok: false, message: "Primary organisation and secondary organisation must be different." };
  }
  if (!(await gsocPair(programId, primaryOrganisationId, secondaryOrganisationId))) {
    return { ok: false, message: "Choose two different GSOC-approved organisations for this program." };
  }

  await db.$transaction(async (tx) => {
    await tx.studentProgramOrganisation.deleteMany({ where: { enrollmentId: enrollment.id } });
    await tx.studentProgramOrganisation.createMany({
      data: [
        { enrollmentId: enrollment.id, organisationId: primaryOrganisationId, role: "PRIMARY" },
        { enrollmentId: enrollment.id, organisationId: secondaryOrganisationId, role: "SECONDARY" },
      ],
    });
  });
  return { ok: true };
}

export async function requestOrganisationChange(userId: string, programId: string): Promise<EnrollmentResult> {
  const profile = await studentProduct(userId);
  if (!profile || !z.uuid().safeParse(programId).success) {
    return { ok: false, message: "Choose a primary organisation and a secondary organisation before requesting a change." };
  }
  const enrollment = await db.programEnrollment.findUnique({
    where: { studentId_programId: { studentId: profile.id, programId } },
    select: { id: true, organisationChangeRequested: true, organisations: { select: { role: true } } },
  });
  if (!enrollment) {
    return { ok: false, message: "Enroll in the program before requesting a change." };
  }
  const roles = new Set(enrollment.organisations.map((choice) => choice.role));
  if (!roles.has("PRIMARY") || !roles.has("SECONDARY")) {
    return { ok: false, message: "Choose a primary organisation and a secondary organisation before requesting a change." };
  }
  if (!enrollment.organisationChangeRequested) {
    await db.programEnrollment.update({ where: { id: enrollment.id }, data: { organisationChangeRequested: true } });
  }
  return { ok: true };
}

export async function saveOrganisationReselection(
  userId: string,
  programId: string,
  primaryOrganisationId: string,
): Promise<EnrollmentResult> {
  const profile = await studentProduct(userId);
  if (!profile || !z.uuid().safeParse(programId).success || !z.uuid().safeParse(primaryOrganisationId).success) {
    return { ok: false, message: "Choose your primary organisation from the two you already selected." };
  }
  const enrollment = await db.programEnrollment.findUnique({
    where: { studentId_programId: { studentId: profile.id, programId } },
    select: {
      id: true,
      organisationsUnlocked: true,
      organisations: { select: { organisationId: true } },
    },
  });
  if (!enrollment || enrollment.organisations.length !== 2) {
    return { ok: false, message: "Choose your primary organisation from the two you already selected." };
  }
  if (!enrollment.organisations.map((choice) => choice.organisationId).includes(primaryOrganisationId)) {
    return { ok: false, message: "Choose your primary organisation from the two you already selected." };
  }
  if (!enrollment.organisationsUnlocked) {
    return { ok: false, message: "Organisation locked." };
  }
  return { ok: false, message: "Only an administrator can change these organisations." };
}
