import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";

import { adminInvalid, type AdminError, type AdminSuccess } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { logError } from "@/lib/log";
import { requireSuperAdminActor } from "@/lib/superadmin/access";
import {
  DEFAULT_LINKED_ORGANISATION_LIMIT,
  LINKED_ORGANISATION_LIMIT_MAX,
  linkedOrganisationLimitMessage,
  parseLinkedOrganisationLimit,
  PROGRAM_ITEM_LIMIT,
  PROGRAM_WEEK_LIMIT,
  type ProgramInput,
} from "@/lib/superadmin/program-validation";

type ProgramWrite = Omit<ProgramInput, "organisationIds" | "linkedOrganisationLimit"> & {
  organisationIds?: string[];
  linkedOrganisationLimit?: number;
};
import { describeSprints, formatDay, formatIsoDate, formatRange, programDurationLabel, schedulesForRange, type SprintWeek } from "@/lib/superadmin/program-schedule";
import { formatSessionInput } from "@/lib/superadmin/session-time";
import { DEFAULT_MONTHLY_PULL_REQUESTS, DEFAULT_WEEKLY_PULL_REQUESTS } from "@/lib/student/sprint-qualification";

export type ProgramSummary = {
  id: string;
  name: string;
  active: boolean;
  durationLabel: string;
  rangeLabel: string;
  startLabel: string;
  endLabel: string;
  productNames: string[];
  organisationNames: string[];
};

export type ProgramSessionRecord = {
  id: string;
  name: string;
  audience: "ORGANISATION" | "INDIVIDUAL" | "GROUP" | "POD";
  startsAt: string;
  meetingUrl: string;
  recordingUrl: string | null;
  podId: string | null;
  createdAt: string;
  mentorIds: string[];
  mentorNames: string[];
};

export type ProgramPodRecord = {
  id: string;
  name: string;
  weekNumber: number;
  organisationId: string;
  organisationName: string;
  mentorId: string | null;
  mentorName: string;
  previousMentorNames: string[];
  discordUrl: string | null;
  enrollmentIds: string[];
};

export type ProgramMonthRecord = {
  id: string;
  monthNumber: number;
  sprintName: string;
  calendarYear: number;
  calendarMonth: number;
  startDay: number;
  monthlyPullRequests: number;
  weeklyPullRequests: number;
  mentorMonthlyPullRequests: number;
  mentorWeeklyPullRequests: number;
  rangeLabel: string;
  weeks: SprintWeek[];
  sessions: ProgramSessionRecord[];
  pods: ProgramPodRecord[];
};

export type ProgramTimeline = {
  id: string;
  name: string;
  productIds: string[];
  startsOn: string;
  endsOn: string;
  timelineError: string | null;
  organisationIds: string[];
  linkedOrganisationLimit: number;
  mentorOrganisationCount: number;
  months: ProgramMonthRecord[];
};

class ProductChoiceError extends Error {}
class OrganisationChoiceError extends Error {}

function savedNameError(error: unknown, event: string): AdminError | null {
  if (error instanceof ProductChoiceError) {
    return adminInvalid("Choose a product from Product Management.", {
      productIds: ["Choose a product from Product Management."],
    });
  }
  if (error instanceof OrganisationChoiceError) {
    return adminInvalid("Choose an organisation approved in Resource Management.", {
      organisationIds: ["Choose an organisation approved in Resource Management."],
    });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return adminInvalid("A program with this name already exists.", {
      name: ["A program with this name already exists."],
    });
  }
  logError(event, { name: error instanceof Error ? error.name : "Error" });
  return null;
}

async function knownProducts(productIds: string[], tx: Prisma.TransactionClient): Promise<boolean> {
  const found = await tx.product.findMany({ where: { id: { in: productIds } }, select: { id: true } });
  return found.length === productIds.length;
}

async function knownApprovedOrganisations(organisationIds: string[], tx: Prisma.TransactionClient): Promise<boolean> {
  if (organisationIds.length === 0) {
    return true;
  }
  const found = await tx.organisation.findMany({
    where: { id: { in: organisationIds }, approved: true },
    select: { id: true },
  });
  return found.length === organisationIds.length;
}

export async function listPrograms(actorId: string): Promise<AdminSuccess<ProgramSummary[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }

  const programs = await db.program.findMany({
    orderBy: { name: "asc" },
    take: 200,
    select: {
      id: true,
      name: true,
      active: true,
      startsOn: true,
      endsOn: true,
      products: { select: { product: { select: { name: true } } } },
      organisations: {
        where: { organisation: { approved: true } },
        select: { organisation: { select: { name: true } } },
      },
    },
  });

  return {
    ok: true,
    data: programs.map((program) => ({
      id: program.id,
      name: program.name,
      active: program.active,
      durationLabel: programDurationLabel(program.startsOn, program.endsOn),
      rangeLabel: formatRange(program.startsOn, program.endsOn),
      startLabel: formatDay(program.startsOn),
      endLabel: formatDay(program.endsOn),
      productNames: program.products.map((link) => link.product.name).sort((left, right) => left.localeCompare(right)),
      organisationNames: program.organisations
        .map((link) => link.organisation.name)
        .sort((left, right) => left.localeCompare(right)),
    })),
  };
}

export async function setProgramActive(
  actorId: string,
  programId: string,
  active: boolean,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  const program = await db.program.findUnique({ where: { id: programId }, select: { id: true } });
  if (!program) {
    return adminInvalid("Program not found.");
  }
  await db.program.update({ where: { id: program.id }, data: { active } });
  return { ok: true, data: { id: program.id } };
}

export async function setMentorOrganisationCount(
  actorId: string,
  programId: string,
  count: number,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  if (count !== 1 && count !== 2 && count !== 3) {
    return adminInvalid("Choose 1, 2, or 3 organisations.");
  }
  const program = await db.program.findUnique({ where: { id: programId }, select: { id: true } });
  if (!program) {
    return adminInvalid("Program not found.");
  }
  await db.program.update({
    where: { id: program.id },
    data: { mentorOrganisationCount: count, mentorChoosesOrganisations: true },
  });
  return { ok: true, data: { id: program.id } };
}

export async function setLinkedOrganisationLimit(
  actorId: string,
  programId: string,
  count: number,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  if (parseLinkedOrganisationLimit(count) === null) {
    return adminInvalid(`Enter a whole number from 1 to ${LINKED_ORGANISATION_LIMIT_MAX}.`);
  }
  const program = await db.program.findUnique({
    where: { id: programId },
    select: {
      id: true,
      organisations: { where: { organisation: { approved: true } }, select: { organisationId: true } },
    },
  });
  if (!program) {
    return adminInvalid("Program not found.");
  }
  if (count < program.organisations.length) {
    const chosen = program.organisations.length;
    return adminInvalid(
      `This program already has ${chosen} linked ${chosen === 1 ? "organisation" : "organisations"}.`,
    );
  }
  await db.program.update({ where: { id: program.id }, data: { linkedOrganisationLimit: count } });
  return { ok: true, data: { id: program.id } };
}

export async function setStudentOrganisationCount(
  actorId: string,
  programId: string,
  count: number,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  if (count !== 2) {
    return adminInvalid("Students choose a primary organisation and a secondary organisation.");
  }
  const program = await db.program.findUnique({ where: { id: programId }, select: { id: true } });
  if (!program) {
    return adminInvalid("Program not found.");
  }
  await db.program.update({ where: { id: program.id }, data: { studentOrganisationCount: count } });
  return { ok: true, data: { id: program.id } };
}

/** Products shown on the programs screen so they can be linked to a program. Guarded by the programs permission. */
export async function listLinkableProducts(
  actorId: string,
): Promise<AdminSuccess<{ id: string; name: string }[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }

  const products = await db.product.findMany({
    orderBy: { name: "asc" },
    take: 200,
    select: { id: true, name: true },
  });
  return { ok: true, data: products };
}

export async function listLinkableOrganisations(
  actorId: string,
): Promise<AdminSuccess<{ id: string; name: string; program: string }[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }

  const organisations = await db.organisation.findMany({
    where: { approved: true },
    orderBy: { name: "asc" },
    take: 200,
    select: { id: true, name: true, program: true },
  });
  return { ok: true, data: organisations };
}

export async function getProgram(actorId: string, programId: string): Promise<AdminSuccess<ProgramTimeline> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }

  const program = await db.program.findUnique({
    where: { id: programId },
    select: {
      id: true,
      name: true,
      startsOn: true,
      endsOn: true,
      mentorOrganisationCount: true,
      linkedOrganisationLimit: true,
      products: { select: { productId: true } },
      organisations: {
        where: { organisation: { approved: true } },
        select: { organisationId: true },
      },
      months: {
        orderBy: { monthNumber: "asc" },
        select: {
          id: true,
          monthNumber: true,
          sprintName: true,
          calendarYear: true,
          calendarMonth: true,
          startDay: true,
          monthlyPullRequests: true,
          weeklyPullRequests: true,
          mentorMonthlyPullRequests: true,
          mentorWeeklyPullRequests: true,
          pods: {
            orderBy: { name: "asc" },
            select: {
              id: true,
              name: true,
              weekNumber: true,
              discordUrl: true,
              organisationId: true,
              mentorId: true,
              organisation: { select: { name: true } },
              mentor: { select: { user: { select: { firstName: true, lastName: true } } } },
              students: {
                select: {
                  enrollmentId: true,
                  previousMentor: { select: { user: { select: { firstName: true, lastName: true } } } },
                },
              },
            },
          },
          sessions: {
            orderBy: { startsAt: "asc" },
            select: {
              id: true,
              name: true,
              audience: true,
              startsAt: true,
              meetingUrl: true,
              recordingUrl: true,
              podId: true,
              createdAt: true,
              mentors: {
                select: {
                  mentorId: true,
                  mentor: { select: { user: { select: { firstName: true, lastName: true } } } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!program) {
    return adminInvalid("Program not found.");
  }

  const described = describeSprints(program.months, program.endsOn);
  return {
    ok: true,
    data: {
      id: program.id,
      name: program.name,
      productIds: program.products.map((link) => link.productId),
      organisationIds: program.organisations.map((link) => link.organisationId),
      linkedOrganisationLimit: program.linkedOrganisationLimit,
      startsOn: formatIsoDate(program.startsOn),
      endsOn: formatIsoDate(program.endsOn),
      mentorOrganisationCount: program.mentorOrganisationCount,
      timelineError: described.ok ? null : described.message,
      months: program.months.map((month, index) => ({
        ...month,
        rangeLabel: described.ok ? (described.sprints[index]?.rangeLabel ?? "") : "",
        weeks: described.ok ? (described.sprints[index]?.weeks ?? []) : [],
        sessions: month.sessions.map((session) => ({
          id: session.id,
          name: session.name,
          audience: session.audience,
          startsAt: formatSessionInput(session.startsAt),
          meetingUrl: session.meetingUrl,
          recordingUrl: session.recordingUrl,
          podId: session.podId,
          createdAt: session.createdAt.toISOString(),
          mentorIds: session.mentors.map((link) => link.mentorId),
          mentorNames: session.mentors.map((link) => `${link.mentor.user.firstName} ${link.mentor.user.lastName}`),
        })),
        pods: month.pods.map((pod) => ({
          id: pod.id,
          name: pod.name,
          weekNumber: pod.weekNumber,
          organisationId: pod.organisationId,
          organisationName: pod.organisation.name,
          mentorId: pod.mentorId,
          mentorName: pod.mentor ? `${pod.mentor.user.firstName} ${pod.mentor.user.lastName}` : "No mentor assigned",
          previousMentorNames: [
            ...new Set(
              pod.students.flatMap((student) =>
                student.previousMentor ? [`${student.previousMentor.user.firstName} ${student.previousMentor.user.lastName}`] : [],
              ),
            ),
          ],
          discordUrl: pod.discordUrl,
          enrollmentIds: pod.students.map((student) => student.enrollmentId),
        })),
      })),
    },
  };
}

export async function createProgram(
  actorId: string,
  input: ProgramWrite,
): Promise<AdminSuccess<{ id: string; name: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }

  try {
    const range = schedulesForRange(input.startsOn, input.endsOn);
    if (!range.ok) {
      return adminInvalid(range.message, { endsOn: [range.message] });
    }
    const organisationIds = input.organisationIds ?? [];
    const linkedOrganisationLimit = input.linkedOrganisationLimit ?? DEFAULT_LINKED_ORGANISATION_LIMIT;
    if (organisationIds.length > linkedOrganisationLimit) {
      const message = linkedOrganisationLimitMessage(linkedOrganisationLimit);
      return adminInvalid(message, { organisationIds: [message] });
    }
    const program = await db.$transaction(async (tx) => {
      if (!(await knownProducts(input.productIds, tx))) {
        throw new ProductChoiceError();
      }
      if (!(await knownApprovedOrganisations(organisationIds, tx))) {
        throw new OrganisationChoiceError();
      }
      return tx.program.create({
        data: {
          name: input.name,
          startsOn: input.startsOn,
          endsOn: input.endsOn,
          createdById: actor.data.id,
          linkedOrganisationLimit,
          products: { create: input.productIds.map((productId) => ({ productId })) },
          organisations: { create: organisationIds.map((organisationId) => ({ organisationId })) },
          months: {
            create: range.schedules.map((schedule, index) => ({
              monthNumber: index + 1,
              sprintName: schedule.sprintName,
              calendarYear: schedule.calendarYear,
              calendarMonth: schedule.calendarMonth,
              startDay: schedule.startDay,
              monthlyPullRequests: DEFAULT_MONTHLY_PULL_REQUESTS,
              weeklyPullRequests: DEFAULT_WEEKLY_PULL_REQUESTS,
            })),
          },
        },
        select: { id: true, name: true },
      });
    });
    return { ok: true, data: program };
  } catch (error) {
    return savedNameError(error, "program_create_failed") ?? adminInvalid("The program could not be saved.");
  }
}

export async function updateProgram(
  actorId: string,
  programId: string,
  input: ProgramWrite,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  const range = schedulesForRange(input.startsOn, input.endsOn);
  if (!range.ok) {
    return adminInvalid(range.message, { endsOn: [range.message] });
  }
  const current = await db.program.findUnique({
    where: { id: programId },
    select: { linkedOrganisationLimit: true },
  });
  if (!current) {
    return adminInvalid("Program not found.");
  }
  if ((input.organisationIds?.length ?? 0) > current.linkedOrganisationLimit) {
    const message = linkedOrganisationLimitMessage(current.linkedOrganisationLimit);
    return adminInvalid(message, { organisationIds: [message] });
  }

  try {
    await db.$transaction(async (tx) => {
      const existing = await tx.program.findUnique({
        where: { id: programId },
        select: {
          id: true,
          months: {
            orderBy: { monthNumber: "asc" },
            select: { id: true, sprintName: true },
          },
        },
      });
      if (!existing) {
        throw new Error("missing");
      }
      if (!(await knownProducts(input.productIds, tx))) {
        throw new ProductChoiceError();
      }
      if (input.organisationIds && !(await knownApprovedOrganisations(input.organisationIds, tx))) {
        throw new OrganisationChoiceError();
      }
      await tx.programProduct.deleteMany({ where: { programId } });
      if (input.organisationIds) {
        await tx.programOrganisation.deleteMany({ where: { programId } });
      }
      await tx.program.update({
        where: { id: programId },
        data: {
          name: input.name,
          startsOn: input.startsOn,
          endsOn: input.endsOn,
          products: { create: input.productIds.map((productId) => ({ productId })) },
          ...(input.organisationIds
            ? { organisations: { create: input.organisationIds.map((organisationId) => ({ organisationId })) } }
            : {}),
        },
      });
      for (const [index, schedule] of range.schedules.entries()) {
        const current = existing.months[index];
        if (current) {
          await tx.programMonth.update({
            where: { id: current.id },
            data: {
              calendarYear: schedule.calendarYear,
              calendarMonth: schedule.calendarMonth,
              startDay: schedule.startDay,
            },
          });
          continue;
        }
        await tx.programMonth.create({
          data: {
            programId,
            monthNumber: index + 1,
            sprintName: schedule.sprintName,
            calendarYear: schedule.calendarYear,
            calendarMonth: schedule.calendarMonth,
            startDay: schedule.startDay,
            monthlyPullRequests: DEFAULT_MONTHLY_PULL_REQUESTS,
            weeklyPullRequests: DEFAULT_WEEKLY_PULL_REQUESTS,
          },
        });
      }
      if (existing.months.length > range.schedules.length) {
        await tx.programMonth.deleteMany({ where: { programId, monthNumber: { gt: range.schedules.length } } });
      }
    });
    return { ok: true, data: { id: programId } };
  } catch (error) {
    if (error instanceof Error && error.message === "missing") {
      return adminInvalid("Program not found.");
    }
    return savedNameError(error, "program_update_failed") ?? adminInvalid("The program could not be saved.");
  }
}

export async function updateProgramSprint(
  actorId: string,
  programId: string,
  monthId: string,
  input: {
    sprintName: string;
    monthlyPullRequests: number;
    weeklyPullRequests: number;
    mentorMonthlyPullRequests: number;
    mentorWeeklyPullRequests: number;
  },
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(monthId).success) {
    return adminInvalid("Choose a month in this program.");
  }
  const studentCounts =
    Number.isInteger(input.monthlyPullRequests) &&
    Number.isInteger(input.weeklyPullRequests) &&
    input.monthlyPullRequests >= 1 &&
    input.monthlyPullRequests <= 100 &&
    input.weeklyPullRequests >= 1 &&
    input.weeklyPullRequests <= input.monthlyPullRequests;
  const mentorCounts =
    Number.isInteger(input.mentorMonthlyPullRequests) &&
    Number.isInteger(input.mentorWeeklyPullRequests) &&
    input.mentorMonthlyPullRequests >= 1 &&
    input.mentorMonthlyPullRequests <= 100 &&
    input.mentorWeeklyPullRequests >= 1 &&
    input.mentorWeeklyPullRequests <= input.mentorMonthlyPullRequests;
  if (!studentCounts || !mentorCounts) {
    return adminInvalid("The weekly number cannot be higher than the number for the sprint.", {
      ...(!studentCounts ? { weeklyPullRequests: ["The weekly number cannot be higher than the number for the sprint."] } : {}),
      ...(!mentorCounts ? { mentorWeeklyPullRequests: ["The weekly number cannot be higher than the number for the sprint."] } : {}),
    });
  }

  const month = await db.programMonth.findFirst({ where: { id: monthId, programId }, select: { id: true } });
  if (!month) {
    return adminInvalid("Choose a month in this program.");
  }

  await db.programMonth.update({
    where: { id: monthId },
    data: {
      sprintName: input.sprintName,
      monthlyPullRequests: input.monthlyPullRequests,
      weeklyPullRequests: input.weeklyPullRequests,
      mentorMonthlyPullRequests: input.mentorMonthlyPullRequests,
      mentorWeeklyPullRequests: input.mentorWeeklyPullRequests,
    },
  });
  return { ok: true, data: { id: monthId } };
}

async function monthInProgram(programId: string, monthId: string) {
  return db.programMonth.findFirst({ where: { id: monthId, programId }, select: { id: true } });
}

async function weekInProgram(programId: string, weekId: string) {
  return db.programWeek.findFirst({
    where: { id: weekId, month: { programId } },
    select: { id: true, monthId: true },
  });
}

export async function addProgramWeek(
  actorId: string,
  programId: string,
  monthId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(monthId).success) {
    return adminInvalid("Choose a month in this program.");
  }

  const month = await monthInProgram(programId, monthId);
  if (!month) {
    return adminInvalid("Choose a month in this program.");
  }

  const weekCount = await db.programWeek.count({ where: { monthId } });
  if (weekCount >= PROGRAM_WEEK_LIMIT) {
    return adminInvalid(`This month already has ${PROGRAM_WEEK_LIMIT} weeks.`);
  }

  const week = await db.programWeek.create({
    data: { monthId, weekNumber: weekCount + 1 },
    select: { id: true },
  });
  return { ok: true, data: week };
}

export async function removeProgramWeek(
  actorId: string,
  programId: string,
  weekId: string,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(weekId).success) {
    return adminInvalid("Choose a week in this program.");
  }

  const week = await weekInProgram(programId, weekId);
  if (!week) {
    return adminInvalid("Choose a week in this program.");
  }

  await db.$transaction(async (tx) => {
    await tx.programWeek.delete({ where: { id: weekId } });
    const remaining = await tx.programWeek.findMany({
      where: { monthId: week.monthId },
      orderBy: { weekNumber: "asc" },
      select: { id: true },
    });
    for (const [index, item] of remaining.entries()) {
      await tx.programWeek.update({ where: { id: item.id }, data: { weekNumber: index + 1 } });
    }
  });
  return { ok: true, data: { id: weekId } };
}

type TimelinePlacement = {
  programId: string;
  name: string;
  monthId?: string;
  weekId?: string;
};

async function placeItem(input: TimelinePlacement, kind: "milestone" | "sprint"): Promise<AdminSuccess<{ id: string }> | AdminError> {
  let monthId: string | null = null;
  let weekId: string | null = null;
  if (input.monthId) {
    const month = await monthInProgram(input.programId, input.monthId);
    if (!month) {
      return adminInvalid("Choose a month in this program.");
    }
    monthId = input.monthId;
  } else if (input.weekId) {
    const week = await weekInProgram(input.programId, input.weekId);
    if (!week) {
      return adminInvalid("Choose a week in this program.");
    }
    weekId = input.weekId;
  } else {
    return adminInvalid("Choose a month or a week.");
  }

  const scope = monthId !== null ? { monthId } : { weekId: weekId ?? "" };
  const place = monthId ? "month" : "week";
  const label = kind === "milestone" ? "milestones" : "sprints";
  if (kind === "milestone") {
    const count = await db.programMilestone.count({ where: scope });
    if (count >= PROGRAM_ITEM_LIMIT) {
      return adminInvalid(`This ${place} already has ${PROGRAM_ITEM_LIMIT} ${label}.`);
    }
    const created = await db.programMilestone.create({
      data: { programId: input.programId, monthId, weekId, name: input.name, position: count + 1 },
      select: { id: true },
    });
    return { ok: true, data: created };
  }

  const count = await db.programSprint.count({ where: scope });
  if (count >= PROGRAM_ITEM_LIMIT) {
    return adminInvalid(`This ${place} already has ${PROGRAM_ITEM_LIMIT} ${label}.`);
  }
  const created = await db.programSprint.create({
    data: { programId: input.programId, monthId, weekId, name: input.name, position: count + 1 },
    select: { id: true },
  });
  return { ok: true, data: created };
}

export async function addProgramMilestone(actorId: string, input: TimelinePlacement): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  return placeItem(input, "milestone");
}

export async function addProgramSprint(actorId: string, input: TimelinePlacement): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  return placeItem(input, "sprint");
}

async function removeItem(
  actorId: string,
  programId: string,
  itemId: string,
  kind: "milestone" | "sprint",
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success || !z.uuid().safeParse(itemId).success) {
    return adminInvalid(kind === "milestone" ? "Choose a milestone." : "Choose a sprint.");
  }

  const item =
    kind === "milestone"
      ? await db.programMilestone.findFirst({ where: { id: itemId, programId }, select: { id: true, monthId: true, weekId: true } })
      : await db.programSprint.findFirst({ where: { id: itemId, programId }, select: { id: true, monthId: true, weekId: true } });
  if (!item) {
    return adminInvalid(kind === "milestone" ? "Choose a milestone." : "Choose a sprint.");
  }

  await db.$transaction(async (tx) => {
    const where = item.weekId ? { weekId: item.weekId } : { monthId: item.monthId };
    if (kind === "milestone") {
      await tx.programMilestone.delete({ where: { id: itemId } });
      const remaining = await tx.programMilestone.findMany({ where, orderBy: { position: "asc" }, select: { id: true } });
      for (const [index, entry] of remaining.entries()) {
        await tx.programMilestone.update({ where: { id: entry.id }, data: { position: index + 1 } });
      }
      return;
    }
    await tx.programSprint.delete({ where: { id: itemId } });
    const remaining = await tx.programSprint.findMany({ where, orderBy: { position: "asc" }, select: { id: true } });
    for (const [index, entry] of remaining.entries()) {
      await tx.programSprint.update({ where: { id: entry.id }, data: { position: index + 1 } });
    }
  });
  return { ok: true, data: { id: itemId } };
}

export async function removeProgramMilestone(actorId: string, programId: string, milestoneId: string) {
  return removeItem(actorId, programId, milestoneId, "milestone");
}

export async function removeProgramSprint(actorId: string, programId: string, sprintId: string) {
  return removeItem(actorId, programId, sprintId, "sprint");
}
