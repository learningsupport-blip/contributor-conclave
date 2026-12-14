import { z } from "zod";

import type { AdminError, AdminSuccess } from "@/lib/admin/access";
import type { OrganisationChangeView } from "@/lib/student/organisation-change";
import {
  mentorOrganisationChangeSelect,
  presentMentorOrganisationChanges,
} from "@/lib/mentor/organisation-change-history";
import { adminInvalid, requireSuperAdminActor } from "@/lib/superadmin/access";
import { db } from "@/lib/db";
import { logError } from "@/lib/log";
import type { GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { github as defaultGitHub } from "@/lib/github/service";
import {
  ensureMentorRaisedPullRequest,
  loadProgramMentorPullRequests,
  loadRaisedPullRequestRows,
  refreshRaisedPullRequest,
  type RaisedPullRequestView,
} from "@/lib/mentor/raised-pull-requests";
import {
  parseRaisedPullRequestScores,
  raisedPullRequestStatus,
  type RaisedPullRequestScores,
  type RaisedPullRequestStatus,
} from "@/lib/mentor/raised-pull-request-score";
import { syncProgramContributionStatus } from "@/lib/github/contribution-status";
import { summariseStudentPullRequests } from "@/lib/superadmin/student-pull-requests";

export type SuperadminRaisedPullRequest = RaisedPullRequestView & { mentorUserId: string; mentorName: string };

export type MentorProgramPullRequestSummary = {
  mentorUserId: string;
  mentorName: string;
  programName: string;
  raised: number;
  merged: number;
  closed: number;
};

export type MentorPullRequestOrganisation = {
  id: string;
  name: string;
  label: string;
};

export type MentorPullRequestDetail = {
  programId: string;
  programName: string;
  mentorUserId: string;
  mentorName: string;
  githubUsername: string | null;
  organisations: MentorPullRequestOrganisation[];
  submissions: SuperadminRaisedPullRequest[];
  organisationChanges: OrganisationChangeView[];
};

type PullRequestCheck = {
  validatePullRequestUrl: (value: string) => Promise<GitHubResult<ValidatedPullRequest>>;
};

export async function listMentorPullRequestSummaries(
  actorId: string,
  programId: string,
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<AdminSuccess<MentorProgramPullRequestSummary[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }

  const program = await db.program.findUnique({ where: { id: programId }, select: { id: true, name: true } });
  if (!program) {
    return adminInvalid("Program not found.");
  }

  await syncProgramContributionStatus(program.id, pullRequests);
  const [raisedRows, prepRows] = await Promise.all([
    db.mentorRaisedPullRequest.findMany({
      where: {
        organisation: { programs: { some: { programId } } },
        mentor: { programEnrollments: { some: { programId } } },
      },
      select: {
        state: true,
        merged: true,
        draft: true,
        githubPrUrl: true,
        mentor: { select: { user: { select: { id: true, firstName: true, lastName: true } } } },
      },
    }),
    db.prepSubmission.findMany({
      where: { programId, mentorId: { not: null } },
      select: {
        githubPrUrl: true,
        mergedAt: true,
        closedAt: true,
        mentor: { select: { user: { select: { id: true, firstName: true, lastName: true } } } },
      },
    }),
  ]);

  const seen = new Set<string>();
  const byMentor = new Map<string, { mentorName: string; statuses: RaisedPullRequestStatus[] }>();

  function add(mentorUserId: string, mentorName: string, status: RaisedPullRequestStatus, url: string) {
    if (seen.has(url)) {
      return;
    }
    seen.add(url);
    const current = byMentor.get(mentorUserId) ?? { mentorName, statuses: [] };
    current.statuses.push(status);
    byMentor.set(mentorUserId, current);
  }

  for (const row of raisedRows) {
    add(
      row.mentor.user.id,
      `${row.mentor.user.firstName} ${row.mentor.user.lastName}`,
      raisedPullRequestStatus({ state: row.state, merged: row.merged, draft: row.draft }),
      row.githubPrUrl,
    );
  }
  for (const row of prepRows) {
    if (!row.mentor) {
      continue;
    }
    add(
      row.mentor.user.id,
      `${row.mentor.user.firstName} ${row.mentor.user.lastName}`,
      row.mergedAt ? "Merged" : row.closedAt ? "Closed" : "Open",
      row.githubPrUrl,
    );
  }

  return {
    ok: true,
    data: [...byMentor.entries()]
      .map(([mentorUserId, mentor]) => {
        const stats = summariseStudentPullRequests(mentor.statuses.map((status) => ({ status })));
        return {
          mentorUserId,
          mentorName: mentor.mentorName,
          programName: program.name,
          ...stats,
        };
      })
      .sort((left, right) => right.raised - left.raised || left.mentorName.localeCompare(right.mentorName)),
  };
}

export async function listRaisedPullRequests(
  actorId: string,
  pullRequests: PullRequestCheck = defaultGitHub,
  programId?: string,
  mentorUserId?: string,
): Promise<AdminSuccess<SuperadminRaisedPullRequest[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }
  if (programId !== undefined && !z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  if (mentorUserId !== undefined && !z.uuid().safeParse(mentorUserId).success) {
    return adminInvalid("Mentor not found.");
  }

  return {
    ok: true,
    data: programId
      ? await loadProgramMentorPullRequests(programId, pullRequests, mentorUserId)
      : await loadRaisedPullRequestRows(pullRequests),
  };
}

function organisationLabel(index: number): string {
  if (index === 0) {
    return "Primary organisation";
  }
  if (index === 1) {
    return "Secondary organisation";
  }
  return `Organisation ${index + 1}`;
}

export async function getMentorPullRequestDetail(
  actorId: string,
  programId: string,
  mentorUserId: string,
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<AdminSuccess<MentorPullRequestDetail> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  if (!z.uuid().safeParse(mentorUserId).success) {
    return adminInvalid("Mentor not found.");
  }

  const [program, mentor, enrollment, submissions] = await Promise.all([
    db.program.findUnique({ where: { id: programId }, select: { id: true, name: true } }),
    db.user.findFirst({
      where: { id: mentorUserId, mentorProfile: { isNot: null } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        githubAccount: { select: { username: true } },
      },
    }),
    db.mentorProgramEnrollment.findFirst({
      where: { programId, mentor: { userId: mentorUserId } },
      select: {
        organisations: {
          orderBy: { createdAt: "asc" },
          select: { organisation: { select: { id: true, name: true } } },
        },
        organisationChanges: { orderBy: { changedAt: "desc" }, select: mentorOrganisationChangeSelect },
      },
    }),
    loadProgramMentorPullRequests(programId, pullRequests, mentorUserId),
  ]);

  if (!program) {
    return adminInvalid("Program not found.");
  }
  if (!mentor || submissions.length === 0) {
    return adminInvalid("Mentor not found.");
  }

  const organisations = new Map<string, string>();
  for (const choice of enrollment?.organisations ?? []) {
    organisations.set(choice.organisation.id, choice.organisation.name);
  }
  for (const submission of submissions) {
    if (!organisations.has(submission.organisationId)) {
      organisations.set(submission.organisationId, submission.organisationName);
    }
  }

  return {
    ok: true,
    data: {
      programId: program.id,
      programName: program.name,
      mentorUserId: mentor.id,
      mentorName: `${mentor.firstName} ${mentor.lastName}`,
      githubUsername: mentor.githubAccount?.username ?? null,
      organisations: [...organisations.entries()].map(([id, name], index) => ({
        id,
        name,
        label: organisationLabel(index),
      })),
      submissions,
      organisationChanges: presentMentorOrganisationChanges(enrollment?.organisationChanges ?? []),
    },
  };
}

export async function refreshRaisedPullRequestDetails(
  actorId: string,
  pullRequestId: string,
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<AdminSuccess<{ id: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }

  const ensured = await ensureMentorRaisedPullRequest(pullRequestId, pullRequests);
  if (!ensured.ok) {
    return adminInvalid(ensured.message);
  }

  const refreshed = await refreshRaisedPullRequest(ensured.id, pullRequests);
  if (!refreshed.ok) {
    return adminInvalid(refreshed.message);
  }

  return { ok: true, data: { id: ensured.id } };
}

export async function scoreRaisedPullRequest(
  actorId: string,
  pullRequestId: string,
  input: { clarity: string; scope: string; evidence: string; outcome: string; note: string },
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<AdminSuccess<{ id: string; scores: RaisedPullRequestScores }> | AdminError> {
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

  const scoreData = {
    clarityScore: scores.clarity,
    scopeScore: scores.scope,
    evidenceScore: scores.evidence,
    outcomeScore: scores.outcome,
    scoreNote: note.length > 0 ? note : null,
    scoredById: actor.data.id,
    scoredAt: new Date(),
  };

  try {
    const ensured = await ensureMentorRaisedPullRequest(pullRequestId, pullRequests);
    if (ensured.ok) {
      await db.mentorRaisedPullRequest.update({ where: { id: ensured.id }, data: scoreData });
      return { ok: true, data: { id: ensured.id, scores } };
    }

    if (!z.uuid().safeParse(pullRequestId).success) {
      return adminInvalid(ensured.message);
    }
    const prep = await db.prepSubmission.updateMany({
      where: { id: pullRequestId, mentorId: { not: null } },
      data: scoreData,
    });
    if (prep.count === 0) {
      return adminInvalid(ensured.message);
    }
    return { ok: true, data: { id: pullRequestId, scores } };
  } catch (error) {
    logError("raised_pull_request_score_failed", { name: error instanceof Error ? error.name : "Error" });
    return adminInvalid("The score could not be saved.");
  }
}
