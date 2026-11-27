import { z } from "zod";

import { adminInvalid, type AdminError, type AdminSuccess } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { logError } from "@/lib/log";
import { requireSuperAdminActor } from "@/lib/superadmin/access";
import { parseSessionTime } from "@/lib/superadmin/session-time";

export type SessionMentorOption = {
  id: string;
  name: string;
  kind: "GSOC" | "EXTERNAL_GSOC" | "EX_GSOC";
  organisationIds: string[];
  organisationNames: string[];
};

const SESSION_LIMIT = 20;

function meetingUrl(value: string, maxLength = 500): string | null {
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > maxLength) {
    return null;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export async function listSessionMentors(actorId: string): Promise<AdminSuccess<SessionMentorOption[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }

  const mentors = await db.mentorProfile.findMany({
    where: { approvalStatus: "APPROVED" },
    orderBy: { user: { firstName: "asc" } },
    take: 100,
    select: {
      id: true,
      kind: true,
      user: { select: { firstName: true, lastName: true } },
      organisationAssignments: {
        where: { organisation: { approved: true } },
        select: { organisation: { select: { id: true, name: true } } },
      },
    },
  });

  return {
    ok: true,
    data: mentors.map((mentor) => ({
      id: mentor.id,
      name: `${mentor.user.firstName} ${mentor.user.lastName}`,
      kind: mentor.kind,
      organisationIds: mentor.organisationAssignments.map((assignment) => assignment.organisation.id),
      organisationNames: mentor.organisationAssignments.map((assignment) => assignment.organisation.name).sort((left, right) => left.localeCompare(right)),
    })),
  };
}

export async function saveProgramSession(
  actorId: string,
  input: {
    programId: string;
    monthId: string;
    sessionId?: string;
    name: string;
    startsAt: string;
    meetingUrl: string;
    mentorIds: string[];
  },
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(input.programId).success || !z.uuid().safeParse(input.monthId).success) {
    return adminInvalid("Choose a sprint in this program.");
  }
  const name = input.name.trim();
  if (name.length < 1 || name.length > 80) {
    return adminInvalid("Enter a session name.", { name: ["Enter a session name."] });
  }
  const startsAt = parseSessionTime(input.startsAt);
  if (!startsAt) {
    return adminInvalid("Choose a session date and time.", { startsAt: ["Choose a session date and time."] });
  }
  const link = meetingUrl(input.meetingUrl);
  if (!link) {
    return adminInvalid("Enter a meeting link starting with http:// or https://.", {
      meetingUrl: ["Enter a meeting link starting with http:// or https://."],
    });
  }
  const mentorIds = [...new Set(input.mentorIds)];
  if (mentorIds.length < 1 || mentorIds.length > 10 || mentorIds.some((id) => !z.uuid().safeParse(id).success)) {
    return adminInvalid("Assign a mentor who covers an organisation linked to this program.", {
      mentorIds: ["Assign a mentor who covers an organisation linked to this program."],
    });
  }

  const month = await db.programMonth.findFirst({
    where: { id: input.monthId, programId: input.programId },
    select: { id: true },
  });
  if (!month) {
    return adminInvalid("Choose a sprint in this program.");
  }

  const mentors = await db.mentorProfile.findMany({
    where: {
      id: { in: mentorIds },
      approvalStatus: "APPROVED",
      organisationAssignments: {
        some: { organisation: { approved: true, programs: { some: { programId: input.programId } } } },
      },
    },
    select: { id: true },
  });
  if (mentors.length !== mentorIds.length) {
    return adminInvalid("Assign a mentor who covers an organisation linked to this program.", {
      mentorIds: ["Assign a mentor who covers an organisation linked to this program."],
    });
  }

  try {
    if (input.sessionId) {
      if (!z.uuid().safeParse(input.sessionId).success) {
        return adminInvalid("Choose a session.");
      }
      const existing = await db.programSession.findFirst({
        where: { id: input.sessionId, programId: input.programId, monthId: input.monthId },
        select: { id: true },
      });
      if (!existing) {
        return adminInvalid("Choose a session.");
      }
      await db.$transaction(async (tx) => {
        await tx.programSession.update({
          where: { id: existing.id },
          data: { name, startsAt, meetingUrl: link },
        });
        await tx.programSessionMentor.deleteMany({ where: { sessionId: existing.id } });
        await tx.programSessionMentor.createMany({
          data: mentorIds.map((mentorId) => ({ sessionId: existing.id, mentorId })),
        });
      });
      return { ok: true, data: { id: existing.id } };
    }

    const count = await db.programSession.count({ where: { monthId: input.monthId } });
    if (count >= SESSION_LIMIT) {
      return adminInvalid(`This sprint already has ${SESSION_LIMIT} sessions.`);
    }
    const created = await db.programSession.create({
      data: {
        programId: input.programId,
        monthId: input.monthId,
        name,
        startsAt,
        meetingUrl: link,
        createdById: actor.data.id,
        mentors: { create: mentorIds.map((mentorId) => ({ mentorId })) },
      },
      select: { id: true },
    });
    return { ok: true, data: created };
  } catch (error) {
    logError("program_session_save_failed", { name: error instanceof Error ? error.name : "Error" });
    return adminInvalid("The session could not be saved.");
  }
}

export async function removeProgramSession(
  actorId: string,
  programId: string,
  sessionId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(sessionId).success) {
    return adminInvalid("Choose a session.");
  }
  const session = await db.programSession.findFirst({
    where: { id: sessionId, programId },
    select: { id: true },
  });
  if (!session) {
    return adminInvalid("Choose a session.");
  }
  await db.programSession.delete({ where: { id: session.id } });
  return { ok: true, data: { id: session.id } };
}

export async function saveDirectedSession(
  actorId: string,
  input: {
    programId: string;
    monthId: string;
    sessionId?: string;
    name: string;
    startsAt: string;
    meetingUrl: string;
    audience: "INDIVIDUAL" | "GROUP";
    mentorIds: string[];
    enrollmentIds: string[];
  },
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  const name = input.name.trim();
  const startsAt = parseSessionTime(input.startsAt);
  const link = meetingUrl(input.meetingUrl);
  const mentorIds = [...new Set(input.mentorIds)];
  const enrollmentIds = [...new Set(input.enrollmentIds)];
  if (!z.uuid().safeParse(input.programId).success || !z.uuid().safeParse(input.monthId).success || name.length < 1 || name.length > 80 || !startsAt || !link) {
    return adminInvalid("Enter the session name, time, and meeting link.");
  }
  const individual = input.audience === "INDIVIDUAL";
  if ((individual && enrollmentIds.length !== 1) || (!individual && (enrollmentIds.length < 1 || enrollmentIds.length > 40))) {
    return adminInvalid(individual ? "Choose one student." : "Choose the students in this group.");
  }
  if (mentorIds.length < 1 || mentorIds.length > 10 || enrollmentIds.some((id) => !z.uuid().safeParse(id).success) || mentorIds.some((id) => !z.uuid().safeParse(id).success)) {
    return adminInvalid("Choose a mentor for this session.");
  }
  const month = await db.programMonth.findFirst({ where: { id: input.monthId, programId: input.programId }, select: { id: true } });
  const enrollments = await db.programEnrollment.findMany({ where: { id: { in: enrollmentIds }, programId: input.programId }, select: { id: true } });
  const mentors = await db.mentorProfile.findMany({
    where: { id: { in: mentorIds }, approvalStatus: "APPROVED", ...(individual ? { kind: { in: ["GSOC", "EX_GSOC"] } } : {}) },
    select: { id: true, kind: true },
  });
  if (!month || enrollments.length !== enrollmentIds.length || mentors.length !== mentorIds.length) {
    return adminInvalid("Choose students enrolled in this program and an approved mentor.");
  }
  if (!individual && !mentors.some((mentor) => mentor.kind === "GSOC")) {
    return adminInvalid("A group session needs a GSOC mentor.");
  }
  if (individual && mentors.length !== 1) {
    return adminInvalid("Choose one GSOC or Ex GSOC mentor.");
  }

  const data = { name, startsAt, meetingUrl: link, audience: input.audience };
  if (input.sessionId) {
    const existing = await db.programSession.findFirst({
      where: { id: input.sessionId, programId: input.programId, monthId: input.monthId, audience: input.audience },
      select: { id: true },
    });
    if (!existing || !z.uuid().safeParse(input.sessionId).success) {
      return adminInvalid("Choose a session.");
    }
    await db.$transaction(async (tx) => {
      await tx.programSession.update({ where: { id: existing.id }, data });
      await tx.programSessionMentor.deleteMany({ where: { sessionId: existing.id } });
      await tx.programSessionStudent.deleteMany({ where: { sessionId: existing.id } });
      await tx.programSessionMentor.createMany({ data: mentorIds.map((mentorId) => ({ sessionId: existing.id, mentorId })) });
      await tx.programSessionStudent.createMany({ data: enrollmentIds.map((enrollmentId) => ({ sessionId: existing.id, enrollmentId })) });
    });
    return { ok: true, data: { id: existing.id } };
  }
  const created = await db.programSession.create({
    data: {
      ...data,
      programId: input.programId,
      monthId: input.monthId,
      createdById: actor.data.id,
      mentors: { create: mentorIds.map((mentorId) => ({ mentorId })) },
      students: { create: enrollmentIds.map((enrollmentId) => ({ enrollmentId })) },
    },
    select: { id: true },
  });
  return { ok: true, data: created };
}

export async function saveSessionRecording(
  actorId: string,
  programId: string,
  sessionId: string,
  recordingUrl: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(sessionId).success) {
    return adminInvalid("Choose a session.");
  }
  const trimmed = recordingUrl.trim();
  const link = trimmed.length === 0 ? null : meetingUrl(trimmed);
  if (trimmed.length > 0 && !link) {
    return adminInvalid("Enter a recording link starting with http:// or https://.");
  }
  const session = await db.programSession.findFirst({ where: { id: sessionId, programId }, select: { id: true } });
  if (!session) {
    return adminInvalid("Choose a session.");
  }
  await db.programSession.update({ where: { id: session.id }, data: { recordingUrl: link } });
  return { ok: true, data: { id: session.id } };
}
