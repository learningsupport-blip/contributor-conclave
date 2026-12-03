import { z } from "zod";

import type { AdminError, AdminSuccess } from "@/lib/admin/access";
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
import { parseRaisedPullRequestScores, type RaisedPullRequestScores } from "@/lib/mentor/raised-pull-request-score";

export type SuperadminRaisedPullRequest = RaisedPullRequestView & { mentorName: string };

type PullRequestCheck = {
  validatePullRequestUrl: (value: string) => Promise<GitHubResult<ValidatedPullRequest>>;
};

export async function listRaisedPullRequests(
  actorId: string,
  pullRequests: PullRequestCheck = defaultGitHub,
  programId?: string,
): Promise<AdminSuccess<SuperadminRaisedPullRequest[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "prs");
  if (!actor.ok) {
    return actor;
  }
  if (programId !== undefined && !z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }

  return {
    ok: true,
    data: programId ? await loadProgramMentorPullRequests(programId, pullRequests) : await loadRaisedPullRequestRows(pullRequests),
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
