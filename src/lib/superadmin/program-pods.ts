import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";

import { adminInvalid, type AdminError, type AdminSuccess } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { gsocOrganisationWhere } from "@/lib/student/program-organisations";
import { requireSuperAdminActor } from "@/lib/superadmin/access";
import { parseSessionTime } from "@/lib/superadmin/session-time";

export type SprintEnrollment = {
  id: string;
  name: string;
  primaryOrganisationId: string | null;
};

export type PodStudentChoice = {
  enrollmentId: string;
  name: string;
  primaryName: string;
  secondaryName: string;
};

export async function listPodStudentChoices(actorId: string, programId: string): Promise<AdminSuccess<PodStudentChoice[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  const enrollments = await db.programEnrollment.findMany({
    where: {
      programId,
      organisations: { some: { role: "PRIMARY", organisation: gsocOrganisationWhere } },
      AND: [{ organisations: { some: { role: "SECONDARY", organisation: gsocOrganisationWhere } } }],
    },
    orderBy: { student: { user: { lastName: "asc" } } },
    take: 200,
    select: {
      id: true,
      student: { select: { user: { select: { firstName: true, lastName: true } } } },
      organisations: { select: { role: true, organisation: { select: { name: true } } } },
    },
  });
  return {
    ok: true,
    data: enrollments.map((enrollment) => ({
      enrollmentId: enrollment.id,
      name: `${enrollment.student.user.firstName} ${enrollment.student.user.lastName}`,
      primaryName: enrollment.organisations.find((choice) => choice.role === "PRIMARY")?.organisation.name ?? "",
      secondaryName: enrollment.organisations.find((choice) => choice.role === "SECONDARY")?.organisation.name ?? "",
    })),
  };
}

export async function listSprintEnrollments(actorId: string, programId: string): Promise<AdminSuccess<SprintEnrollment[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  const enrollments = await db.programEnrollment.findMany({
    where: { programId },
    orderBy: { student: { user: { firstName: "asc" } } },
    take: 200,
    select: {
      id: true,
      student: { select: { user: { select: { firstName: true, lastName: true } } } },
      organisations: { where: { role: "PRIMARY" }, select: { organisationId: true } },
    },
  });
  return {
    ok: true,
    data: enrollments.map((enrollment) => ({
      id: enrollment.id,
      name: `${enrollment.student.user.firstName} ${enrollment.student.user.lastName}`,
      primaryOrganisationId: enrollment.organisations[0]?.organisationId ?? null,
    })),
  };
}

function discordUrl(value: string): string | null {
  const link = httpsUrl(value);
  if (!link) {
    return null;
  }
  const host = new URL(link).hostname.toLowerCase();
  const allowed = host === "discord.gg" || host === "discord.com" || host === "www.discord.com" || host === "discordapp.com" || host === "www.discordapp.com";
  return allowed ? link : null;
}

function httpsUrl(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > 500) {
    return null;
  }
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function saveProgramPod(
  actorId: string,
  input: { programId: string; monthId: string; podId?: string; organisationId: string; name: string; mentorId: string; enrollmentIds: string[] },
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(input.programId).success || !z.uuid().safeParse(input.monthId).success || !z.uuid().safeParse(input.organisationId).success || !z.uuid().safeParse(input.mentorId).success) {
    return adminInvalid("Choose the sprint, organisation, and GSOC mentor.");
  }
  const month = await db.programMonth.findFirst({ where: { id: input.monthId, programId: input.programId }, select: { id: true } });
  const organisation = await db.organisation.findFirst({
    where: { id: input.organisationId, ...gsocOrganisationWhere, programs: { some: { programId: input.programId } } },
    select: { id: true, name: true },
  });
  const mentor = await db.mentorProfile.findFirst({
    where: {
      id: input.mentorId,
      approvalStatus: "APPROVED",
      kind: "GSOC",
      organisationAssignments: { some: { organisationId: input.organisationId } },
    },
    select: { id: true },
  });
  if (!month || !organisation || !mentor) {
    return adminInvalid("Choose a GSOC mentor who covers a GSOC organisation linked to this program.");
  }
  const name = input.name.trim() || `${organisation.name} - POD`;
  if (name.length > 80) {
    return adminInvalid("Enter a shorter pod name.");
  }
  const enrollmentIds = [...new Set(input.enrollmentIds)];
  if (enrollmentIds.length < 1 || enrollmentIds.length > 40 || enrollmentIds.some((id) => !z.uuid().safeParse(id).success)) {
    return adminInvalid("Enroll at least one student whose primary organisation is this organisation.");
  }
  const enrollments = await db.programEnrollment.findMany({
    where: {
      id: { in: enrollmentIds },
      programId: input.programId,
      organisations: { some: { role: "PRIMARY", organisationId: organisation.id } },
    },
    select: { id: true },
  });
  if (enrollments.length !== enrollmentIds.length) {
    return adminInvalid("Enroll students whose primary organisation is this organisation.");
  }

  if (input.podId) {
    if (!z.uuid().safeParse(input.podId).success) {
      return adminInvalid("Choose a pod.");
    }
    const existing = await db.programPod.findFirst({ where: { id: input.podId, programId: input.programId, monthId: input.monthId }, select: { id: true } });
    if (!existing) {
      return adminInvalid("Choose a pod.");
    }
    await db.$transaction(async (tx) => {
      await tx.programPod.update({ where: { id: existing.id }, data: { name, organisationId: organisation.id, mentorId: mentor.id } });
      await tx.programPodStudent.deleteMany({ where: { podId: existing.id } });
      await tx.programPodStudent.createMany({ data: enrollmentIds.map((enrollmentId) => ({ podId: existing.id, enrollmentId })) });
    });
    return { ok: true, data: { id: existing.id } };
  }

  const created = await db.programPod.create({
    data: {
      programId: input.programId,
      monthId: input.monthId,
      organisationId: organisation.id,
      name,
      mentorId: mentor.id,
      createdById: actor.data.id,
      students: { create: enrollmentIds.map((enrollmentId) => ({ enrollmentId })) },
    },
    select: { id: true },
  });
  return { ok: true, data: created };
}

export async function removeProgramPod(actorId: string, programId: string, podId: string): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(podId).success) {
    return adminInvalid("Choose a pod.");
  }
  const pod = await db.programPod.findFirst({
    where: { id: podId, programId },
    select: { id: true },
  });
  if (!pod) {
    return adminInvalid("Choose a pod.");
  }
  await db.programPod.delete({ where: { id: pod.id } });
  return { ok: true, data: { id: pod.id } };
}

export async function duplicateWeekPods(
  actorId: string,
  input: { programId: string; monthId: string; weekNumber: number },
): Promise<AdminSuccess<{ copied: number }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (
    !z.uuid().safeParse(input.programId).success ||
    !z.uuid().safeParse(input.monthId).success ||
    !Number.isInteger(input.weekNumber) ||
    input.weekNumber < 2 ||
    input.weekNumber > 4
  ) {
    return adminInvalid("Choose a later week.");
  }
  const month = await db.programMonth.findFirst({
    where: { id: input.monthId, programId: input.programId },
    select: { id: true },
  });
  if (!month) {
    return adminInvalid("Choose a sprint in this program.");
  }
  const previous = await db.programPod.findMany({
    where: { programId: input.programId, monthId: input.monthId, weekNumber: input.weekNumber - 1 },
    orderBy: { name: "asc" },
    take: 50,
    select: {
      name: true,
      discordUrl: true,
      mentorId: true,
      organisationId: true,
      students: { select: { enrollmentId: true } },
    },
  });
  if (previous.length === 0) {
    return adminInvalid("The previous week has no pods to copy.");
  }
  const current = await db.programPod.findMany({
    where: { programId: input.programId, monthId: input.monthId, weekNumber: input.weekNumber },
    select: { name: true, students: { select: { enrollmentId: true } } },
    take: 50,
  });
  const names = new Set(current.map((pod) => pod.name));
  const occupied = new Set(current.flatMap((pod) => pod.students.map((student) => student.enrollmentId)));
  const missing = previous.filter((pod) => !names.has(pod.name));
  if (missing.length === 0) {
    return adminInvalid("Those pods are already in this week.");
  }
  await db.$transaction(async (tx) => {
    for (const pod of missing) {
      const enrollmentIds = pod.students.map((student) => student.enrollmentId).filter((enrollmentId) => !occupied.has(enrollmentId));
      for (const enrollmentId of enrollmentIds) {
        occupied.add(enrollmentId);
      }
      await tx.programPod.create({
        data: {
          programId: input.programId,
          monthId: input.monthId,
          weekNumber: input.weekNumber,
          organisationId: pod.organisationId,
          name: pod.name,
          discordUrl: pod.discordUrl,
          mentorId: pod.mentorId,
          createdById: actor.data.id,
          ...(enrollmentIds.length > 0 ? { students: { create: enrollmentIds.map((enrollmentId) => ({ enrollmentId })) } } : {}),
        },
      });
    }
  });
  return { ok: true, data: { copied: missing.length } };
}

async function chosenPodStudents(programId: string, monthId: string, weekNumber: number, enrollmentIds: string[], podId?: string) {
  const uniqueIds = [...new Set(enrollmentIds)];
  if (uniqueIds.length > 40 || uniqueIds.some((id) => !z.uuid().safeParse(id).success)) {
    return adminInvalid("Choose students who have selected their organisations.");
  }
  if (uniqueIds.length === 0) {
    return { ok: true as const, data: [] as string[] };
  }
  const enrollments = await db.programEnrollment.findMany({
    where: {
      id: { in: uniqueIds },
      programId,
      organisations: { some: { role: "PRIMARY", organisation: gsocOrganisationWhere } },
      AND: [{ organisations: { some: { role: "SECONDARY", organisation: gsocOrganisationWhere } } }],
    },
    select: { id: true },
  });
  if (enrollments.length !== uniqueIds.length) {
    return adminInvalid("Choose students who have selected their organisations.");
  }
  const conflicts = await db.programPodStudent.findMany({
    where: {
      enrollmentId: { in: uniqueIds },
      pod: {
        programId,
        monthId,
        ...(weekNumber >= 4 ? { weekNumber: { gte: 4 } } : { weekNumber }),
        ...(podId ? { id: { not: podId } } : {}),
      },
    },
    select: { enrollmentId: true },
    take: 40,
  });
  if (conflicts.length > 0) {
    return adminInvalid("A student can belong to only one pod.");
  }
  return { ok: true as const, data: uniqueIds };
}

export async function saveWeekPod(
  actorId: string,
  input: { programId: string; monthId: string; weekNumber: number; name: string; mentorId: string; discordUrl: string; enrollmentIds: string[]; podId?: string },
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  const name = input.name.trim();
  const channel = discordUrl(input.discordUrl);
  if (!channel) {
    return adminInvalid("Enter a Discord link for the pod discussion channel.");
  }
  if (
    !z.uuid().safeParse(input.programId).success ||
    !z.uuid().safeParse(input.monthId).success ||
    !z.uuid().safeParse(input.mentorId).success ||
    !Number.isInteger(input.weekNumber) ||
    input.weekNumber < 1 ||
    input.weekNumber > 4 ||
    name.length < 1 ||
    name.length > 80
  ) {
    return adminInvalid("Name the pod and assign a mentor.");
  }
  const month = await db.programMonth.findFirst({ where: { id: input.monthId, programId: input.programId }, select: { id: true } });
  const mentor = await db.mentorProfile.findFirst({
    where: { id: input.mentorId, approvalStatus: "APPROVED" },
    select: {
      id: true,
      organisationAssignments: {
        where: { organisation: { ...gsocOrganisationWhere, programs: { some: { programId: input.programId } } } },
        select: { organisationId: true },
        take: 1,
      },
    },
  });
  const organisationId = mentor?.organisationAssignments[0]?.organisationId;
  if (!month || !mentor || !organisationId) {
    return adminInvalid("Assign a mentor who covers a GSOC organisation linked to this program.");
  }
  const students = await chosenPodStudents(input.programId, input.monthId, input.weekNumber, input.enrollmentIds, input.podId);
  if (!students.ok) {
    return students;
  }

  if (input.podId) {
    if (!z.uuid().safeParse(input.podId).success) {
      return adminInvalid("Choose a pod.");
    }
    const existing = await db.programPod.findFirst({
      where: { id: input.podId, programId: input.programId, monthId: input.monthId, weekNumber: input.weekNumber },
      select: { id: true, organisationId: true },
    });
    if (!existing) {
      return adminInvalid("Choose a pod.");
    }
    try {
      await db.$transaction(async (tx) => {
        await tx.programPod.update({
          where: { id: existing.id },
          data: { name, discordUrl: channel, mentorId: mentor.id, organisationId },
        });
        await tx.programPodStudent.deleteMany({ where: { podId: existing.id } });
        if (students.data.length > 0) {
          await tx.programPodStudent.createMany({
            data: students.data.map((enrollmentId) => ({ podId: existing.id, enrollmentId })),
          });
        }
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return adminInvalid("A pod with this name already exists in this week.");
      }
      throw error;
    }
    return { ok: true, data: { id: existing.id } };
  }

  try {
    const created = await db.programPod.create({
      data: {
        programId: input.programId,
        monthId: input.monthId,
        weekNumber: input.weekNumber,
        organisationId,
        name,
        discordUrl: channel,
        mentorId: mentor.id,
        createdById: actor.data.id,
        ...(students.data.length > 0 ? { students: { create: students.data.map((enrollmentId) => ({ enrollmentId })) } } : {}),
      },
      select: { id: true },
    });
    return { ok: true, data: created };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return adminInvalid("A pod with this name already exists in this week.");
    }
    throw error;
  }
}

export async function savePodSession(
  actorId: string,
  input: { programId: string; podId: string; sessionId?: string; name: string; startsAt: string; meetingUrl: string; externalMentorIds: string[] },
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  const name = input.name.trim();
  const startsAt = parseSessionTime(input.startsAt);
  const link = httpsUrl(input.meetingUrl);
  const externalMentorIds = [...new Set(input.externalMentorIds)];
  if (!z.uuid().safeParse(input.programId).success || !z.uuid().safeParse(input.podId).success || name.length < 1 || name.length > 80 || !startsAt || !link) {
    return adminInvalid("Enter the session name, time, and meeting link.");
  }
  if (input.sessionId) {
    if (!z.uuid().safeParse(input.sessionId).success) {
      return adminInvalid("Choose a session.");
    }
    const existing = await db.programSession.findFirst({
      where: { id: input.sessionId, programId: input.programId, podId: input.podId, audience: "POD" },
      select: { id: true },
    });
    if (!existing) {
      return adminInvalid("Choose a session.");
    }
    await db.programSession.update({
      where: { id: existing.id },
      data: { name, startsAt, meetingUrl: link },
    });
    return { ok: true, data: { id: existing.id } };
  }
  if (externalMentorIds.length > 10 || externalMentorIds.some((id) => !z.uuid().safeParse(id).success)) {
    return adminInvalid("Choose an External GSOC mentor for this session.");
  }
  const pod = await db.programPod.findFirst({
    where: { id: input.podId, programId: input.programId },
    select: { id: true, monthId: true, mentorId: true },
  });
  const externals =
    externalMentorIds.length === 0
      ? []
      : await db.mentorProfile.findMany({
          where: { id: { in: externalMentorIds }, approvalStatus: "APPROVED", kind: "EXTERNAL_GSOC" },
          select: { id: true },
        });
  if (!pod || externals.length !== externalMentorIds.length) {
    return adminInvalid("Choose an External GSOC mentor for this pod session.");
  }
  const created = await db.programSession.create({
    data: {
      programId: input.programId,
      monthId: pod.monthId,
      podId: pod.id,
      audience: "POD",
      name,
      startsAt,
      meetingUrl: link,
      createdById: actor.data.id,
      mentors: { create: [...new Set([pod.mentorId, ...externalMentorIds].filter((mentorId): mentorId is string => mentorId !== null))].map((mentorId) => ({ mentorId })) },
    },
    select: { id: true },
  });
  return { ok: true, data: created };
}
