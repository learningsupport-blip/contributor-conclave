import { z } from "zod";

import type { AdminError, AdminSuccess } from "@/lib/admin/access";
import { adminInvalid } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { logError } from "@/lib/log";
import { averageScore, formatScore, parseRaisedPullRequestScores, type RaisedPullRequestScores, type RaisedPullRequestStatus } from "@/lib/mentor/raised-pull-request-score";
import { requireSuperAdminActor } from "@/lib/superadmin/access";

export type StudentProgramPullRequest = {
  id: string;
  studentName: string;
  organisationName: string;
  title: string;
  url: string;
  repository: string;
  number: number;
  status: RaisedPullRequestStatus;
  clarity: number | null;
  scope: number | null;
  evidence: number | null;
  outcome: number | null;
  note: string;
  overall: string | null;
};

const scoreSelect = {
  clarityScore: true,
  scopeScore: true,
  evidenceScore: true,
  outcomeScore: true,
  scoreNote: true,
} as const;

function pullNumber(url: string): number {
  const match = /\/pull\/(\d+)\/?$/.exec(url);
  return match ? Number(match[1]) : 0;
}

function personName(user: { firstName: string; lastName: string }): string {
  return `${user.firstName} ${user.lastName}`;
}

function presented(input: {
  id: string;
  url: string;
  repository: string;
  mergedAt: Date | null;
  studentName: string;
  organisationName: string;
  clarityScore: number | null;
  scopeScore: number | null;
  evidenceScore: number | null;
  outcomeScore: number | null;
  scoreNote: string | null;
}): StudentProgramPullRequest {
  const number = pullNumber(input.url);
  const scores =
    input.clarityScore !== null && input.scopeScore !== null && input.evidenceScore !== null && input.outcomeScore !== null
      ? {
          clarity: input.clarityScore,
          scope: input.scopeScore,
          evidence: input.evidenceScore,
          outcome: input.outcomeScore,
        }
      : null;
  return {
    id: input.id,
    studentName: input.studentName,
    organisationName: input.organisationName,
    title: number > 0 ? `${input.repository}#${number}` : input.repository,
    url: input.url,
    repository: input.repository,
    number,
    status: input.mergedAt ? "Merged" : "Open",
    clarity: input.clarityScore,
    scope: input.scopeScore,
    evidence: input.evidenceScore,
    outcome: input.outcomeScore,
    note: input.scoreNote ?? "",
    overall: scores ? formatScore(averageScore(scores)) : null,
  };
}

export async function listStudentPullRequests(
  actorId: string,
  programId?: string,
): Promise<AdminSuccess<StudentProgramPullRequest[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }
  if (programId !== undefined && !z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  if (!programId) {
    return { ok: true, data: [] };
  }

  const [prepRows, sprintRows] = await Promise.all([
    db.prepSubmission.findMany({
      where: { programId, studentId: { not: null } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        githubPrUrl: true,
        repository: true,
        mergedAt: true,
        createdAt: true,
        ...scoreSelect,
        organisation: { select: { name: true } },
        student: { select: { user: { select: { firstName: true, lastName: true } } } },
      },
    }),
    db.sprintAssignment.findMany({
      where: { enrollment: { programId } },
      orderBy: { createdAt: "desc" },
      select: {
        createdAt: true,
        enrollment: {
          select: {
            organisations: {
              where: { role: "PRIMARY" },
              take: 1,
              select: { organisation: { select: { name: true } } },
            },
          },
        },
        submission: {
          select: {
            id: true,
            githubPrUrl: true,
            repository: true,
            mergedAt: true,
            ...scoreSelect,
            student: { select: { user: { select: { firstName: true, lastName: true } } } },
          },
        },
      },
    }),
  ]);

  const seen = new Set<string>();
  const rows: { createdAt: Date; view: StudentProgramPullRequest }[] = [];
  for (const row of sprintRows) {
    seen.add(row.submission.githubPrUrl);
    rows.push({
      createdAt: row.createdAt,
      view: presented({
        id: row.submission.id,
        url: row.submission.githubPrUrl,
        repository: row.submission.repository,
        mergedAt: row.submission.mergedAt,
        studentName: personName(row.submission.student.user),
        organisationName: row.enrollment.organisations[0]?.organisation.name ?? "Primary organisation",
        clarityScore: row.submission.clarityScore,
        scopeScore: row.submission.scopeScore,
        evidenceScore: row.submission.evidenceScore,
        outcomeScore: row.submission.outcomeScore,
        scoreNote: row.submission.scoreNote,
      }),
    });
  }
  for (const row of prepRows) {
    if (!row.student || seen.has(row.githubPrUrl)) {
      continue;
    }
    rows.push({
      createdAt: row.createdAt,
      view: presented({
        id: row.id,
        url: row.githubPrUrl,
        repository: row.repository,
        mergedAt: row.mergedAt,
        studentName: personName(row.student.user),
        organisationName: row.organisation.name,
        clarityScore: row.clarityScore,
        scopeScore: row.scopeScore,
        evidenceScore: row.evidenceScore,
        outcomeScore: row.outcomeScore,
        scoreNote: row.scoreNote,
      }),
    });
  }

  return {
    ok: true,
    data: rows.sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime()).map((row) => row.view),
  };
}

const scoreData = (scores: RaisedPullRequestScores, note: string, actorId: string) => ({
  clarityScore: scores.clarity,
  scopeScore: scores.scope,
  evidenceScore: scores.evidence,
  outcomeScore: scores.outcome,
  scoreNote: note.length > 0 ? note : null,
  scoredById: actorId,
  scoredAt: new Date(),
});

export async function scoreStudentPullRequest(
  actorId: string,
  pullRequestId: string,
  input: { clarity: string; scope: string; evidence: string; outcome: string; note: string },
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }
  const scores = parseRaisedPullRequestScores(input);
  if (!scores) {
    return adminInvalid("Score each metric with a whole number from 0 to 10.");
  }
  const note = input.note.trim();
  if (note.length > 500) {
    return adminInvalid("The note must be 500 characters or fewer.");
  }
  if (!z.uuid().safeParse(pullRequestId).success) {
    return adminInvalid("That pull request could not be found.");
  }

  const data = scoreData(scores, note, actor.data.id);
  try {
    const submission = await db.pRSubmission.findUnique({ where: { id: pullRequestId }, select: { id: true } });
    if (submission) {
      await db.pRSubmission.update({ where: { id: submission.id }, data });
      return { ok: true, data: { id: submission.id } };
    }
    const prep = await db.prepSubmission.findFirst({
      where: { id: pullRequestId, studentId: { not: null } },
      select: { id: true },
    });
    if (!prep) {
      return adminInvalid("That pull request could not be found.");
    }
    await db.prepSubmission.update({ where: { id: prep.id }, data });
    return { ok: true, data: { id: prep.id } };
  } catch (error) {
    logError("student_pull_request_score_failed", { name: error instanceof Error ? error.name : "Error" });
    return adminInvalid("The score could not be saved.");
  }
}
