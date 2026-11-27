import { z } from "zod";

import { adminInvalid, type AdminError, type AdminSuccess } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { requireSuperAdminActor } from "@/lib/superadmin/access";
import { formatDay, programDurationLabel } from "@/lib/superadmin/program-schedule";

export type PullRequestProgram = {
  id: string;
  name: string;
  active: boolean;
  startLabel: string;
  endLabel: string;
  durationLabel: string;
};

function toProgram(program: {
  id: string;
  name: string;
  active: boolean;
  startsOn: Date;
  endsOn: Date;
}): PullRequestProgram {
  return {
    id: program.id,
    name: program.name,
    active: program.active,
    startLabel: formatDay(program.startsOn),
    endLabel: formatDay(program.endsOn),
    durationLabel: programDurationLabel(program.startsOn, program.endsOn),
  };
}

const programSelect = {
  id: true,
  name: true,
  active: true,
  startsOn: true,
  endsOn: true,
} as const;

export async function listPullRequestPrograms(actorId: string): Promise<AdminSuccess<PullRequestProgram[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }

  const programs = await db.program.findMany({
    orderBy: { name: "asc" },
    take: 200,
    select: programSelect,
  });

  return { ok: true, data: programs.map(toProgram) };
}

export async function getPullRequestProgram(
  actorId: string,
  programId: string,
): Promise<AdminSuccess<PullRequestProgram> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }

  const program = await db.program.findUnique({ where: { id: programId }, select: programSelect });
  if (!program) {
    return adminInvalid("Program not found.");
  }

  return { ok: true, data: toProgram(program) };
}
