import "server-only";

import { db } from "@/lib/db";
import { parseUuid } from "@/lib/mentor/access";
import { mentorOrganisationChangeSelect, presentMentorOrganisationChanges } from "@/lib/mentor/organisation-change-history";
import { adminInvalid } from "@/lib/superadmin/access";
import { requireSuperAdminActor } from "@/lib/superadmin/access";
import { setManagedAccountActive } from "@/lib/superadmin/users";
import type { AdminError, AdminSuccess } from "@/lib/admin/access";
import type { MentorApprovalStatus } from "@/generated/prisma/client";
import type { ManagedMentor } from "@/lib/superadmin/mentor-model";

export type { ManagedMentor };

const mentorSelect = {
  id: true,
  role: true,
  firstName: true,
  lastName: true,
  email: true,
  deactivatedAt: true,
  createdAt: true,
  githubAccount: { select: { username: true } },
  mentorProfile: {
    select: {
      id: true,
      employeeId: true,
      mobileNumber: true,
      approvalStatus: true,
      kind: true,
      organisationAssignments: {
        orderBy: { createdAt: "asc" },
        select: { organisation: { select: { id: true, name: true, approved: true } } },
      },
      programEnrollments: {
        orderBy: { program: { name: "asc" } },
        select: {
          organisationsUnlocked: true,
          organisationChangeRequested: true,
          organisations: {
            orderBy: { createdAt: "asc" },
            select: { organisation: { select: { id: true, name: true } } },
          },
          organisationChanges: { orderBy: { changedAt: "desc" }, select: mentorOrganisationChangeSelect },
          program: {
            select: {
              id: true,
              name: true,
              mentorOrganisationCount: true,
              organisations: {
                where: { organisation: { approved: true } },
                orderBy: { organisation: { name: "asc" } },
                select: { organisation: { select: { id: true, name: true } } },
              },
            },
          },
        },
      },
    },
  },
} as const;

function presentMentor(user: {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  deactivatedAt: Date | null;
  createdAt: Date;
  githubAccount: { username: string } | null;
  mentorProfile: {
    employeeId: string | null;
    mobileNumber: string | null;
    approvalStatus: MentorApprovalStatus;
    kind: "GSOC" | "EXTERNAL_GSOC" | "EX_GSOC";
    organisationAssignments: { organisation: { id: string; name: string; approved: boolean } }[];
    programEnrollments: {
      organisationsUnlocked: boolean;
      organisationChangeRequested: boolean;
      organisations: { organisation: { id: string; name: string } }[];
      organisationChanges: Parameters<typeof presentMentorOrganisationChanges>[0];
      program: {
        id: string;
        name: string;
        mentorOrganisationCount: number;
        organisations: { organisation: { id: string; name: string } }[];
      };
    }[];
  } | null;
}): ManagedMentor | null {
  if (!user.mentorProfile) {
    return null;
  }

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    employeeId: user.mentorProfile.employeeId,
    mobileNumber: user.mentorProfile.mobileNumber,
    githubUsername: user.githubAccount?.username ?? null,
    approvalStatus: user.mentorProfile.approvalStatus,
    kind: user.mentorProfile.kind,
    organisations: user.mentorProfile.organisationAssignments.map((assignment) => assignment.organisation),
    programs: user.mentorProfile.programEnrollments.map((enrollment) => ({
      programId: enrollment.program.id,
      programName: enrollment.program.name,
      choosesOrganisations: enrollment.program.mentorOrganisationCount > 0,
      organisationsUnlocked: enrollment.organisationsUnlocked,
      organisationChangeRequested: enrollment.organisationChangeRequested,
      organisationCount: enrollment.program.mentorOrganisationCount,
      selectedIds: enrollment.organisations.map((organisation) => organisation.organisation.id),
      organisations: enrollment.organisations.map((organisation) => organisation.organisation),
      options: enrollment.program.organisations.map((link) => link.organisation),
      organisationChanges: presentMentorOrganisationChanges(enrollment.organisationChanges),
    })),
    active: user.deactivatedAt === null,
    registeredAt: user.createdAt.toISOString(),
  };
}

export async function listMentors(
  actorId: string,
): Promise<AdminSuccess<ManagedMentor[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "mentors");
  if (!actor.ok) {
    return actor;
  }

  const rows = await db.user.findMany({
    where: { role: "MENTOR" },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: mentorSelect,
  });

  return {
    ok: true,
    data: rows.flatMap((row) => {
      const mentor = presentMentor(row);
      return mentor ? [mentor] : [];
    }),
  };
}

export async function getManagedMentor(
  actorId: string,
  userId: string,
): Promise<AdminSuccess<ManagedMentor> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "mentors");
  if (!actor.ok) {
    return actor;
  }
  const row = await findMentor(userId);
  const mentor = row && row.role === "MENTOR" ? presentMentor(row) : null;
  if (!mentor) {
    return adminInvalid("Mentor not found.");
  }
  return { ok: true, data: mentor };
}

async function findMentor(userId: string) {
  if (!parseUuid(userId)) {
    return null;
  }

  return db.user.findUnique({
    where: { id: userId },
    select: mentorSelect,
  });
}

export async function setMentorKind(
  actorId: string,
  userId: string,
  kind: "GSOC" | "EXTERNAL_GSOC" | "EX_GSOC",
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "mentors");
  if (!actor.ok) {
    return actor;
  }
  if (kind !== "GSOC" && kind !== "EXTERNAL_GSOC" && kind !== "EX_GSOC") {
    return adminInvalid("Choose a mentor kind.");
  }
  const mentor = await findMentor(userId);
  if (!mentor?.mentorProfile || mentor.role !== "MENTOR") {
    return adminInvalid("Mentor not found.");
  }
  await db.mentorProfile.update({ where: { id: mentor.mentorProfile.id }, data: { kind } });
  return { ok: true, data: { id: mentor.id } };
}

export async function approveMentor(
  actorId: string,
  userId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "mentors");
  if (!actor.ok) {
    return actor;
  }

  const mentor = await findMentor(userId);
  if (!mentor?.mentorProfile || mentor.role !== "MENTOR") {
    return adminInvalid("Mentor not found.");
  }

  if (mentor.mentorProfile.approvalStatus === "APPROVED") {
    return adminInvalid("This mentor is already approved.");
  }

  await db.$transaction([
    db.mentorProfile.update({
      where: { id: mentor.mentorProfile.id },
      data: { approvalStatus: "APPROVED" },
    }),
    db.auditLog.create({
      data: {
        actorId: actor.data.id,
        action: "MENTOR_APPROVED",
        targetType: "USER",
        targetId: mentor.id,
        detail: "Approved by super admin",
      },
    }),
  ]);

  return { ok: true, data: { id: mentor.id } };
}

export async function setMentorActive(
  actorId: string,
  userId: string,
  active: boolean,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const mentor = await findMentor(userId);
  if (!mentor?.mentorProfile || mentor.role !== "MENTOR") {
    const actor = await requireSuperAdminActor(actorId, "mentors");
    if (!actor.ok) {
      return actor;
    }
    return adminInvalid("Mentor not found.");
  }

  return setManagedAccountActive(actorId, userId, active, "mentors");
}

export async function deleteMentor(
  actorId: string,
  userId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "mentors");
  if (!actor.ok) {
    return actor;
  }

  const mentor = await findMentor(userId);
  if (!mentor?.mentorProfile || mentor.role !== "MENTOR") {
    return adminInvalid("Mentor not found.");
  }

  if (!mentor.deactivatedAt) {
    return adminInvalid("Disable this mentor before deleting the account.");
  }

  const profileId = mentor.mentorProfile.id;

  try {
    await db.$transaction(async (tx) => {
      await tx.pRReview.deleteMany({ where: { mentorId: profileId } });
      await tx.mentorAssignment.deleteMany({
        where: { OR: [{ mentorId: profileId }, { assignedById: mentor.id }] },
      });
      await tx.message.deleteMany({ where: { senderId: mentor.id } });
      await tx.auditLog.deleteMany({ where: { actorId: mentor.id } });
      await tx.user.delete({ where: { id: mentor.id } });
    });
  } catch {
    return adminInvalid("This mentor could not be deleted.");
  }

  return { ok: true, data: { id: mentor.id } };
}

export async function assignMentorOrganisation(
  actorId: string,
  userId: string,
  organisationId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  return assignMentorOrganisations(actorId, userId, [organisationId]);
}

export async function assignMentorOrganisations(
  actorId: string,
  userId: string,
  organisationIds: string[],
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "mentors");
  if (!actor.ok) {
    return actor;
  }

  const mentor = await findMentor(userId);
  const profile = mentor?.mentorProfile;
  if (!mentor || !profile || mentor.role !== "MENTOR") {
    return adminInvalid("Mentor not found.");
  }

  if (profile.approvalStatus !== "APPROVED") {
    return adminInvalid("Approve this mentor before assigning an organisation.");
  }

  const requested = [...new Set(organisationIds.map((id) => id.trim()).filter(Boolean))];
  if (requested.length === 0 || requested.some((id) => !parseUuid(id))) {
    return adminInvalid("Choose an approved organisation.");
  }

  const organisations = await db.organisation.findMany({
    where: { id: { in: requested }, approved: true },
    select: { id: true },
  });
  if (organisations.length !== requested.length) {
    return adminInvalid("Choose an approved organisation.");
  }

  const assigned = new Set(profile.organisationAssignments.map((assignment) => assignment.organisation.id));
  const additions = organisations.filter((organisation) => !assigned.has(organisation.id));
  if (additions.length === 0) {
    return adminInvalid(
      requested.length === 1
        ? "This organisation is already assigned to this mentor."
        : "These organisations are already assigned to this mentor.",
    );
  }

  await db.mentorOrganisation.createMany({
    data: additions.map((organisation) => ({
      mentorId: profile.id,
      organisationId: organisation.id,
      assignedById: actor.data.id,
    })),
  });

  return { ok: true, data: { id: mentor.id } };
}

export async function listAssignableOrganisations(
  actorId: string,
): Promise<AdminSuccess<{ id: string; name: string }[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "mentors");
  if (!actor.ok) {
    return actor;
  }

  const organisations = await db.organisation.findMany({
    where: { approved: true },
    orderBy: { name: "asc" },
    take: 200,
    select: { id: true, name: true },
  });

  return { ok: true, data: organisations };
}

export async function unassignMentorOrganisation(
  actorId: string,
  userId: string,
  organisationId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "mentors");
  if (!actor.ok) {
    return actor;
  }

  const mentor = await findMentor(userId);
  if (!mentor?.mentorProfile || mentor.role !== "MENTOR" || !parseUuid(organisationId)) {
    return adminInvalid("Mentor not found.");
  }

  const assigned = mentor.mentorProfile.organisationAssignments.some(
    (assignment) => assignment.organisation.id === organisationId,
  );
  if (!assigned) {
    return adminInvalid("That organisation is not assigned to this mentor.");
  }

  await db.mentorOrganisation.delete({
    where: {
      mentorId_organisationId: {
        mentorId: mentor.mentorProfile.id,
        organisationId,
      },
    },
  });

  return { ok: true, data: { id: mentor.id } };
}
