import { z } from "zod";

import type { AdminError, AdminSuccess } from "@/lib/admin/access";
import { adminInvalid } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { github as defaultGitHub } from "@/lib/github/service";
import type { GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { logError } from "@/lib/log";
import { averageScore, formatScore, parseRaisedPullRequestScores, type RaisedPullRequestScores, type RaisedPullRequestStatus } from "@/lib/mentor/raised-pull-request-score";
import { requireSuperAdminActor } from "@/lib/superadmin/access";

type PullRequestCheck = {
  validatePullRequestUrl: (value: string) => Promise<GitHubResult<ValidatedPullRequest>>;
};

type StudentPullRequestSource = "prep" | "sprint";

export type StudentProgramPullRequest = {
  id: string;
  studentUserId: string;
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

export type StudentProgramPullRequestSummary = {
  studentUserId: string;
  studentName: string;
  programName: string;
  campusName: string;
  raised: number;
  merged: number;
  closed: number;
};

export type StudentPullRequestOrganisation = {
  id: string;
  name: string;
  role: "PRIMARY" | "SECONDARY";
};

export type StudentPullRequestDetail = {
  programId: string;
  programName: string;
  studentUserId: string;
  studentName: string;
  githubUsername: string | null;
  organisations: StudentPullRequestOrganisation[];
  submissions: StudentProgramPullRequest[];
};

export function contributionStatsLabel(input: { raised: number; merged: number; closed: number }): string {
  return `${input.raised} Raised ${input.merged} merged ${input.closed} closed`;
}

/** Counts raised / merged / closed for one student's program pull requests. */
export function summariseStudentPullRequests(
  submissions: { status: RaisedPullRequestStatus }[],
): { raised: number; merged: number; closed: number } {
  let merged = 0;
  let closed = 0;
  for (const submission of submissions) {
    if (submission.status === "Merged") {
      merged += 1;
    } else if (submission.status === "Closed") {
      closed += 1;
    }
  }
  return { raised: submissions.length, merged, closed };
}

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

function submissionStatus(mergedAt: Date | null, status?: string | null): RaisedPullRequestStatus {
  if (mergedAt) {
    return "Merged";
  }
  if (status === "CLOSED") {
    return "Closed";
  }
  return "Open";
}

function presented(input: {
  id: string;
  studentUserId: string;
  url: string;
  repository: string;
  mergedAt: Date | null;
  submissionStatus?: string | null;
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
    studentUserId: input.studentUserId,
    studentName: input.studentName,
    organisationName: input.organisationName,
    title: number > 0 ? `${input.repository}#${number}` : input.repository,
    url: input.url,
    repository: input.repository,
    number,
    status: submissionStatus(input.mergedAt, input.submissionStatus),
    clarity: input.clarityScore,
    scope: input.scopeScore,
    evidence: input.evidenceScore,
    outcome: input.outcomeScore,
    note: input.scoreNote ?? "",
    overall: scores ? formatScore(averageScore(scores)) : null,
  };
}

async function programStudentPullRequests(
  programId: string,
  studentUserId?: string,
): Promise<{
  programName: string;
  rows: { createdAt: Date; campusName: string; source: StudentPullRequestSource; view: StudentProgramPullRequest }[];
} | null> {
  const program = await db.program.findUnique({
    where: { id: programId },
    select: { id: true, name: true },
  });
  if (!program) {
    return null;
  }

  const studentFilter = studentUserId ? { userId: studentUserId } : undefined;
  const [prepRows, sprintRows] = await Promise.all([
    db.prepSubmission.findMany({
      where: {
        programId,
        studentId: { not: null },
        ...(studentFilter ? { student: studentFilter } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        githubPrUrl: true,
        repository: true,
        mergedAt: true,
        createdAt: true,
        ...scoreSelect,
        organisation: { select: { name: true } },
        student: {
          select: {
            universityName: true,
            universityRef: { select: { name: true } },
            user: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    }),
    db.sprintAssignment.findMany({
      where: {
        enrollment: {
          programId,
          ...(studentFilter ? { student: studentFilter } : {}),
        },
      },
      orderBy: { createdAt: "desc" },
      select: {
        createdAt: true,
        enrollment: {
          select: {
            student: {
              select: {
                universityName: true,
                universityRef: { select: { name: true } },
              },
            },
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
            status: true,
            ...scoreSelect,
            student: { select: { user: { select: { id: true, firstName: true, lastName: true } } } },
          },
        },
      },
    }),
  ]);

  const seen = new Set<string>();
  const rows: { createdAt: Date; campusName: string; source: StudentPullRequestSource; view: StudentProgramPullRequest }[] = [];
  for (const row of sprintRows) {
    seen.add(row.submission.githubPrUrl);
    rows.push({
      createdAt: row.createdAt,
      campusName: row.enrollment.student.universityRef?.name ?? row.enrollment.student.universityName ?? "",
      source: "sprint",
      view: presented({
        id: row.submission.id,
        studentUserId: row.submission.student.user.id,
        url: row.submission.githubPrUrl,
        repository: row.submission.repository,
        mergedAt: row.submission.mergedAt,
        submissionStatus: row.submission.status,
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
      campusName: row.student.universityRef?.name ?? row.student.universityName ?? "",
      source: "prep",
      view: presented({
        id: row.id,
        studentUserId: row.student.user.id,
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
    programName: program.name,
    rows: rows.sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime()),
  };
}

export async function listStudentPullRequestSummaries(
  actorId: string,
  programId: string,
): Promise<AdminSuccess<StudentProgramPullRequestSummary[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }

  const listed = await programStudentPullRequests(programId);
  if (!listed) {
    return adminInvalid("Program not found.");
  }

  const byStudent = new Map<
    string,
    { studentName: string; campusName: string; statuses: RaisedPullRequestStatus[] }
  >();
  for (const row of listed.rows) {
    const current = byStudent.get(row.view.studentUserId) ?? {
      studentName: row.view.studentName,
      campusName: row.campusName,
      statuses: [],
    };
    if (!current.campusName && row.campusName) {
      current.campusName = row.campusName;
    }
    current.statuses.push(row.view.status);
    byStudent.set(row.view.studentUserId, current);
  }

  return {
    ok: true,
    data: [...byStudent.entries()]
      .map(([studentUserId, student]) => {
        const stats = summariseStudentPullRequests(student.statuses.map((status) => ({ status })));
        return {
          studentUserId,
          studentName: student.studentName,
          programName: listed.programName,
          campusName: student.campusName,
          ...stats,
        };
      })
      .sort((left, right) => right.raised - left.raised || left.studentName.localeCompare(right.studentName)),
  };
}

export async function listStudentPullRequests(
  actorId: string,
  programId?: string,
  studentUserId?: string,
): Promise<AdminSuccess<StudentProgramPullRequest[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }
  if (programId !== undefined && !z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  if (studentUserId !== undefined && !z.uuid().safeParse(studentUserId).success) {
    return adminInvalid("Student not found.");
  }
  if (!programId) {
    return { ok: true, data: [] };
  }

  const listed = await programStudentPullRequests(programId, studentUserId);
  if (!listed) {
    return adminInvalid("Program not found.");
  }
  return { ok: true, data: listed.rows.map((row) => row.view) };
}

async function refreshStudentPullRequestStatuses(
  rows: { source: StudentPullRequestSource; view: StudentProgramPullRequest }[],
  pullRequests: PullRequestCheck,
): Promise<void> {
  await Promise.all(
    rows.map(async (row) => {
      if (row.view.status === "Merged" || row.view.status === "Closed") {
        return;
      }
      let validated: GitHubResult<ValidatedPullRequest>;
      try {
        validated = await pullRequests.validatePullRequestUrl(row.view.url);
      } catch (error) {
        logError("student_pull_request_refresh_failed", { name: error instanceof Error ? error.name : "Error" });
        return;
      }
      if (!validated.ok) {
        return;
      }
      const pull = validated.data.pullRequest;
      const fetchedAt = new Date();
      if (pull.merged) {
        if (row.source === "prep") {
          await db.prepSubmission.updateMany({ where: { id: row.view.id, mergedAt: null }, data: { mergedAt: fetchedAt } });
        } else {
          await db.pRSubmission.updateMany({ where: { id: row.view.id, mergedAt: null }, data: { mergedAt: fetchedAt } });
        }
        row.view.status = "Merged";
        return;
      }
      if (pull.state.toLowerCase() === "closed") {
        if (row.source === "sprint") {
          await db.pRSubmission.updateMany({
            where: { id: row.view.id, status: "PENDING", mergedAt: null },
            data: { status: "CLOSED" },
          });
        }
        row.view.status = "Closed";
      }
    }),
  );
}

export async function getStudentPullRequestDetail(
  actorId: string,
  programId: string,
  studentUserId: string,
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<AdminSuccess<StudentPullRequestDetail> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  if (!z.uuid().safeParse(studentUserId).success) {
    return adminInvalid("Student not found.");
  }

  const [listed, enrollment, studentUser] = await Promise.all([
    programStudentPullRequests(programId, studentUserId),
    db.programEnrollment.findFirst({
      where: { programId, student: { userId: studentUserId } },
      select: {
        organisations: {
          where: { role: { in: ["PRIMARY", "SECONDARY"] } },
          select: { role: true, organisation: { select: { id: true, name: true } } },
        },
      },
    }),
    db.user.findFirst({
      where: { id: studentUserId, studentProfile: { isNot: null } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        githubAccount: { select: { username: true } },
      },
    }),
  ]);

  if (!listed) {
    return adminInvalid("Program not found.");
  }

  await refreshStudentPullRequestStatuses(listed.rows, pullRequests);
  const submissions = listed.rows.map((row) => row.view);
  if (!studentUser || submissions.length === 0) {
    return adminInvalid("Student not found.");
  }

  const organisations = (enrollment?.organisations ?? [])
    .map((choice) => ({
      id: choice.organisation.id,
      name: choice.organisation.name,
      role: choice.role as "PRIMARY" | "SECONDARY",
    }))
    .sort((left, right) => left.role.localeCompare(right.role));

  return {
    ok: true,
    data: {
      programId,
      programName: listed.programName,
      studentUserId: studentUser.id,
      studentName: personName(studentUser),
      githubUsername: studentUser.githubAccount?.username ?? null,
      organisations,
      submissions,
    },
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
