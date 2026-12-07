import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";

import { toFieldErrors } from "@/lib/auth/validation";
import { github as defaultGitHub } from "@/lib/github/service";
import type { GitHubPullRequestDetails, GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { canonicalSubmission, pullRequestAuthorMatches } from "@/lib/student/submission-schema";
import { db } from "@/lib/db";
import { logError } from "@/lib/log";
import { mentorInvalid, requireMentorActor, type MentorError, type MentorSuccess } from "@/lib/mentor/access";
import { organisationAcceptsRepository } from "@/lib/student/program-organisations";
import {
  averageScore,
  formatScore,
  raisedPullRequestSchema,
  raisedPullRequestStatus,
  type RaisedPullRequestStatus,
} from "@/lib/mentor/raised-pull-request-score";

export type RaisedPullRequestView = {
  id: string;
  organisationId: string;
  organisationName: string;
  title: string;
  url: string;
  repository: string;
  number: number;
  status: RaisedPullRequestStatus;
  authorLogin: string;
  body: string;
  additions: number | null;
  deletions: number | null;
  changedFiles: number | null;
  commits: number | null;
  fetchedAt: string;
  clarity: number | null;
  scope: number | null;
  evidence: number | null;
  outcome: number | null;
  note: string;
  overall: string | null;
};

type PullRequestCheck = {
  validatePullRequestUrl: (value: string) => Promise<GitHubResult<ValidatedPullRequest>>;
};

const duplicateUrl = mentorInvalid("This pull request has already been submitted.", {
  pullRequestUrl: ["This pull request has already been submitted."],
});

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function githubDate(value: string, fallback: Date): Date {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

function snapshot(pullRequest: GitHubPullRequestDetails, fetchedAt: Date) {
  return {
    title: pullRequest.title.slice(0, 300),
    body: (pullRequest.body ?? "").slice(0, 2000),
    state: pullRequest.state,
    merged: pullRequest.merged,
    draft: pullRequest.draft,
    authorLogin: pullRequest.authorLogin ?? "",
    additions: pullRequest.additions,
    deletions: pullRequest.deletions,
    changedFiles: pullRequest.changedFiles,
    commits: pullRequest.commits,
    githubCreatedAt: githubDate(pullRequest.createdAt, fetchedAt),
    githubUpdatedAt: githubDate(pullRequest.updatedAt, fetchedAt),
    fetchedAt,
  };
}

const rowSelect = {
  id: true,
  organisationId: true,
  githubPrUrl: true,
  repository: true,
  number: true,
  title: true,
  body: true,
  state: true,
  merged: true,
  draft: true,
  authorLogin: true,
  additions: true,
  deletions: true,
  changedFiles: true,
  commits: true,
  fetchedAt: true,
  clarityScore: true,
  scopeScore: true,
  evidenceScore: true,
  outcomeScore: true,
  scoreNote: true,
  organisation: { select: { name: true } },
} as const;

type StoredRow = {
  id: string;
  organisationId: string;
  githubPrUrl: string;
  repository: string;
  number: number;
  title: string;
  body: string;
  state: string;
  merged: boolean;
  draft: boolean;
  authorLogin: string;
  additions: number | null;
  deletions: number | null;
  changedFiles: number | null;
  commits: number | null;
  fetchedAt: Date;
  clarityScore: number | null;
  scopeScore: number | null;
  evidenceScore: number | null;
  outcomeScore: number | null;
  scoreNote: string | null;
  organisation: { name: string };
};

function toView(row: StoredRow): RaisedPullRequestView {
  const scores =
    row.clarityScore !== null && row.scopeScore !== null && row.evidenceScore !== null && row.outcomeScore !== null
      ? {
          clarity: row.clarityScore,
          scope: row.scopeScore,
          evidence: row.evidenceScore,
          outcome: row.outcomeScore,
        }
      : null;
  return {
    id: row.id,
    organisationId: row.organisationId,
    organisationName: row.organisation.name,
    title: row.title,
    url: row.githubPrUrl,
    repository: row.repository,
    number: row.number,
    status: raisedPullRequestStatus(row),
    authorLogin: row.authorLogin,
    body: row.body,
    additions: row.additions,
    deletions: row.deletions,
    changedFiles: row.changedFiles,
    commits: row.commits,
    fetchedAt: row.fetchedAt.toISOString(),
    clarity: row.clarityScore,
    scope: row.scopeScore,
    evidence: row.evidenceScore,
    outcome: row.outcomeScore,
    note: row.scoreNote ?? "",
    overall: scores ? formatScore(averageScore(scores)) : null,
  };
}

async function refreshRow(row: StoredRow, pullRequests: PullRequestCheck): Promise<StoredRow> {
  const validated = await pullRequests.validatePullRequestUrl(row.githubPrUrl);
  if (!validated.ok) {
    return row;
  }

  try {
    return await db.mentorRaisedPullRequest.update({
      where: { id: row.id },
      data: snapshot(validated.data.pullRequest, new Date()),
      select: rowSelect,
    });
  } catch (error) {
    logError("raised_pull_request_refresh_failed", { name: error instanceof Error ? error.name : "Error" });
    return row;
  }
}

export async function listMentorRaisedPullRequests(
  actorId: string,
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<MentorSuccess<RaisedPullRequestView[]> | MentorError> {
  const actor = await requireMentorActor(actorId);
  if (!actor.ok) {
    return actor;
  }

  const rows = await db.mentorRaisedPullRequest.findMany({
    where: { mentorId: actor.data.mentorId },
    orderBy: { createdAt: "desc" },
    select: rowSelect,
  });
  const refreshed = await Promise.all(rows.map((row) => refreshRow(row, pullRequests)));
  return { ok: true, data: refreshed.map((row) => toView(row)) };
}

export async function submitMentorRaisedPullRequest(
  actorId: string,
  input: { organisationId: string; pullRequestUrl: string },
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<MentorSuccess<{ id: string }> | MentorError> {
  const actor = await requireMentorActor(actorId);
  if (!actor.ok) {
    return actor;
  }

  const parsed = raisedPullRequestSchema.safeParse(input);
  if (!parsed.success) {
    return mentorInvalid("Check the pull request.", toFieldErrors(parsed.error));
  }

  const mentor = await db.mentorProfile.findUnique({
    where: { id: actor.data.mentorId },
    select: {
      id: true,
      approvalStatus: true,
      user: { select: { githubAccount: { select: { username: true } } } },
    },
  });
  if (!mentor || mentor.approvalStatus !== "APPROVED") {
    return mentorInvalid("An approved mentor account is required before submitting a pull request.");
  }

  const username = mentor.user.githubAccount?.username;
  if (!username) {
    return mentorInvalid("Link a GitHub username before submitting a pull request.");
  }

  const organisation = await db.organisation.findFirst({
    where: {
      id: parsed.data.organisationId,
      approved: true,
      mentorAssignments: { some: { mentorId: mentor.id } },
    },
    select: {
      id: true,
      name: true,
      websiteUrl: true,
      repositoryUrl: true,
      umbrella: true,
      githubLinks: { select: { repositoryUrl: true } },
    },
  });
  if (!organisation) {
    return mentorInvalid("Choose an approved organisation assigned to you.", {
      organisationId: ["Choose an approved organisation assigned to you."],
    });
  }

  const canonical = canonicalSubmission(parsed.data.pullRequestUrl);
  const matchesOrganisation = canonical !== null && organisationAcceptsRepository(canonical.repository, organisation);
  if (!matchesOrganisation || !canonical) {
    return mentorInvalid("Submit a pull request from the selected organisation's GitHub account.", {
      pullRequestUrl: ["Submit a pull request from the selected organisation's GitHub account."],
    });
  }

  const validated = await pullRequests.validatePullRequestUrl(parsed.data.pullRequestUrl);
  if (!validated.ok) {
    if (validated.code === "invalid_url" || validated.code === "not_found") {
      return mentorInvalid(validated.message, { pullRequestUrl: [validated.message] });
    }
    return mentorInvalid(validated.message);
  }

  if (!pullRequestAuthorMatches(validated.data.pullRequest.authorLogin, username)) {
    return mentorInvalid("Submit a pull request opened by your linked GitHub account.", {
      pullRequestUrl: ["Submit a pull request opened by your linked GitHub account."],
    });
  }

  try {
    const created = await db.mentorRaisedPullRequest.create({
      data: {
        mentorId: mentor.id,
        organisationId: organisation.id,
        githubPrUrl: canonical.url,
        repository: canonical.repository,
        number: canonical.number,
        ...snapshot(validated.data.pullRequest, new Date()),
      },
      select: { id: true },
    });
    return { ok: true, data: { id: created.id } };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateUrl;
    }
    logError("raised_pull_request_submit_failed", { name: error instanceof Error ? error.name : "Error" });
    return mentorInvalid("The pull request could not be submitted.");
  }
}

const mentorNameSelect = { user: { select: { id: true, firstName: true, lastName: true } } } as const;

function mentorName(mentor: { user: { firstName: string; lastName: string } }): string {
  return `${mentor.user.firstName} ${mentor.user.lastName}`;
}

function withMentor(view: RaisedPullRequestView, mentor: { user: { id: string; firstName: string; lastName: string } }) {
  return { ...view, mentorUserId: mentor.user.id, mentorName: mentorName(mentor) };
}

function pullNumber(url: string): number {
  const match = /\/pull\/(\d+)\/?$/.exec(url);
  return match ? Number(match[1]) : 0;
}

async function refreshedRow(row: StoredRow, pullRequests: PullRequestCheck): Promise<StoredRow> {
  try {
    return await refreshRow(row, pullRequests);
  } catch (error) {
    logError("raised_pull_request_refresh_failed", { name: error instanceof Error ? error.name : "Error" });
    return row;
  }
}

export async function loadRaisedPullRequestRows(pullRequests: PullRequestCheck = defaultGitHub) {
  const rows = await db.mentorRaisedPullRequest.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      ...rowSelect,
      mentor: { select: mentorNameSelect },
    },
  });
  return Promise.all(
    rows.map(async (row) => withMentor(toView(await refreshedRow(row, pullRequests)), row.mentor)),
  );
}

/** Pull requests a mentor submitted for one program: Pre Month Prep, and raised pull requests for an organisation linked to that program. */
export async function loadProgramMentorPullRequests(
  programId: string,
  pullRequests: PullRequestCheck = defaultGitHub,
  mentorUserId?: string,
) {
  const mentorFilter = mentorUserId ? { userId: mentorUserId } : undefined;
  const [raisedRows, prepRows] = await Promise.all([
    db.mentorRaisedPullRequest.findMany({
      where: {
        organisation: { programs: { some: { programId } } },
        mentor: {
          programEnrollments: { some: { programId } },
          ...(mentorFilter ?? {}),
        },
      },
      orderBy: { createdAt: "desc" },
      select: {
        ...rowSelect,
        createdAt: true,
        mentor: { select: mentorNameSelect },
      },
    }),
    db.prepSubmission.findMany({
      where: {
        programId,
        mentorId: { not: null },
        ...(mentorFilter ? { mentor: mentorFilter } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        githubPrUrl: true,
        repository: true,
        organisationId: true,
        mentorId: true,
        raisedOn: true,
        mergedAt: true,
        createdAt: true,
        clarityScore: true,
        scopeScore: true,
        evidenceScore: true,
        outcomeScore: true,
        scoreNote: true,
        organisation: { select: { name: true } },
        mentor: { select: mentorNameSelect },
      },
    }),
  ]);

  const raised = await Promise.all(
    raisedRows.map(async (row) => ({
      createdAt: row.createdAt,
      view: withMentor(toView(await refreshedRow(row, pullRequests)), row.mentor),
    })),
  );
  const seen = new Set(raised.map((row) => row.view.url));
  const prep = (
    await Promise.all(
      prepRows.map(async (row) => {
        const mentorId = row.mentorId;
        if (!row.mentor || !mentorId || seen.has(row.githubPrUrl)) {
          return null;
        }
        const saved = await savePrepSnapshot(
          {
            githubPrUrl: row.githubPrUrl,
            organisationId: row.organisationId,
            mentorId,
            clarityScore: row.clarityScore,
            scopeScore: row.scopeScore,
            evidenceScore: row.evidenceScore,
            outcomeScore: row.outcomeScore,
            scoreNote: row.scoreNote,
          },
          pullRequests,
        );
        if (saved.ok) {
          return {
            createdAt: row.createdAt,
            view: withMentor(toView(saved.row), row.mentor),
          };
        }
        const number = pullNumber(row.githubPrUrl);
        const scores =
          row.clarityScore !== null && row.scopeScore !== null && row.evidenceScore !== null && row.outcomeScore !== null
            ? { clarity: row.clarityScore, scope: row.scopeScore, evidence: row.evidenceScore, outcome: row.outcomeScore }
            : null;
        return {
          createdAt: row.createdAt,
          view: withMentor(
            {
              id: row.id,
              organisationId: row.organisationId,
              organisationName: row.organisation.name,
              title: number > 0 ? `${row.repository}#${number}` : row.repository,
              url: row.githubPrUrl,
              repository: row.repository,
              number,
              status: row.mergedAt ? ("Merged" as const) : ("Open" as const),
              authorLogin: "",
              body: "",
              additions: null,
              deletions: null,
              changedFiles: null,
              commits: null,
              fetchedAt: row.raisedOn.toISOString(),
              clarity: row.clarityScore,
              scope: row.scopeScore,
              evidence: row.evidenceScore,
              outcome: row.outcomeScore,
              note: row.scoreNote ?? "",
              overall: scores ? formatScore(averageScore(scores)) : null,
            },
            row.mentor,
          ),
        };
      }),
    )
  ).flatMap((row) => (row ? [row] : []));

  return [...raised, ...prep]
    .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
    .map((row) => row.view);
}

type PrepSnapshot = {
  githubPrUrl: string;
  organisationId: string;
  mentorId: string;
  clarityScore: number | null;
  scopeScore: number | null;
  evidenceScore: number | null;
  outcomeScore: number | null;
  scoreNote: string | null;
};

async function savePrepSnapshot(
  prep: PrepSnapshot,
  pullRequests: PullRequestCheck,
): Promise<{ ok: true; row: StoredRow } | { ok: false; message: string }> {
  let validated: GitHubResult<ValidatedPullRequest>;
  try {
    validated = await pullRequests.validatePullRequestUrl(prep.githubPrUrl);
  } catch (error) {
    logError("raised_pull_request_refresh_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, message: "GitHub details could not be refreshed. The saved details are still available." };
  }
  if (!validated.ok) {
    return { ok: false, message: validated.message };
  }

  const fetchedAt = new Date();
  const canonical = canonicalSubmission(validated.data.url);
  const data = {
    githubPrUrl: canonical?.url ?? validated.data.url,
    repository: canonical?.repository ?? `${validated.data.owner}/${validated.data.repo}`,
    number: canonical?.number ?? validated.data.number,
    ...snapshot(validated.data.pullRequest, fetchedAt),
  };
  if (validated.data.pullRequest.merged) {
    await db.prepSubmission.updateMany({
      where: { githubPrUrl: prep.githubPrUrl, mergedAt: null },
      data: { mergedAt: fetchedAt },
    });
  }

  try {
    const existing = await db.mentorRaisedPullRequest.findUnique({
      where: { githubPrUrl: data.githubPrUrl },
      select: { id: true },
    });
    if (existing) {
      const row = await db.mentorRaisedPullRequest.update({
        where: { id: existing.id },
        data: snapshot(validated.data.pullRequest, fetchedAt),
        select: rowSelect,
      });
      return { ok: true, row };
    }
    const row = await db.mentorRaisedPullRequest.create({
      data: {
        mentorId: prep.mentorId,
        organisationId: prep.organisationId,
        ...data,
        clarityScore: prep.clarityScore,
        scopeScore: prep.scopeScore,
        evidenceScore: prep.evidenceScore,
        outcomeScore: prep.outcomeScore,
        scoreNote: prep.scoreNote,
      },
      select: rowSelect,
    });
    return { ok: true, row };
  } catch (error) {
    if (isUniqueViolation(error)) {
      const row = await db.mentorRaisedPullRequest.findUnique({
        where: { githubPrUrl: data.githubPrUrl },
        select: rowSelect,
      });
      if (row) {
        return { ok: true, row };
      }
    }
    logError("raised_pull_request_refresh_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, message: "GitHub details could not be refreshed. The saved details are still available." };
  }
}

/** Uses a raised pull request when one exists. A mentor Pre Month Prep row is saved from GitHub so status, scoring, and analysis can use it. */
export async function ensureMentorRaisedPullRequest(
  id: string,
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const raised = await db.mentorRaisedPullRequest.findUnique({ where: { id }, select: { id: true } });
  if (raised) {
    return { ok: true, id: raised.id };
  }
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, message: "That pull request could not be found." };
  }
  const prep = await db.prepSubmission.findFirst({
    where: { id, mentorId: { not: null } },
    select: {
      githubPrUrl: true,
      organisationId: true,
      mentorId: true,
      clarityScore: true,
      scopeScore: true,
      evidenceScore: true,
      outcomeScore: true,
      scoreNote: true,
    },
  });
  if (!prep?.mentorId) {
    return { ok: false, message: "That pull request could not be found." };
  }
  const saved = await savePrepSnapshot({ ...prep, mentorId: prep.mentorId }, pullRequests);
  if (!saved.ok) {
    return saved;
  }
  return { ok: true, id: saved.row.id };
}

export async function refreshRaisedPullRequest(
  id: string,
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const row = await db.mentorRaisedPullRequest.findUnique({ where: { id }, select: rowSelect });
  if (!row) {
    return { ok: false, message: "That pull request could not be found." };
  }
  let validated: GitHubResult<ValidatedPullRequest>;
  try {
    validated = await pullRequests.validatePullRequestUrl(row.githubPrUrl);
  } catch (error) {
    logError("raised_pull_request_refresh_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, message: "GitHub details could not be refreshed. The saved details are still available." };
  }
  if (!validated.ok) {
    return { ok: false, message: validated.message };
  }
  try {
    await db.mentorRaisedPullRequest.update({
      where: { id: row.id },
      data: snapshot(validated.data.pullRequest, new Date()),
    });
    return { ok: true };
  } catch (error) {
    logError("raised_pull_request_refresh_failed", { name: error instanceof Error ? error.name : "Error" });
    return { ok: false, message: "GitHub details could not be refreshed. The saved details are still available." };
  }
}
