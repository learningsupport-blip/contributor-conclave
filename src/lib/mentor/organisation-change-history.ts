import "server-only";

import { Prisma } from "@/generated/prisma/client";

import { db } from "@/lib/db";
import { departedMentorOrganisationIds } from "@/lib/mentor/organisation-change";
import { formatDay } from "@/lib/student/labels";
import { contributionStatus, type OrganisationChangeStatus, type OrganisationChangeView } from "@/lib/student/organisation-change";

type ArchivedPullRequest = {
  organisationId: string;
  githubPrUrl: string;
  repository: string;
  status: OrganisationChangeStatus;
  raisedPullRequestId?: string;
  prepSubmissionId?: string;
};

export async function archiveReplacedMentorOrganisations(
  tx: Prisma.TransactionClient,
  input: {
    enrollmentId: string;
    changedById: string;
    previousOrganisationIds: readonly string[];
    nextOrganisationIds: readonly string[];
  },
): Promise<void> {
  const departed = departedMentorOrganisationIds(input.previousOrganisationIds, input.nextOrganisationIds);
  if (departed.length === 0) {
    return;
  }
  const enrollment = await tx.mentorProgramEnrollment.findUnique({
    where: { id: input.enrollmentId },
    select: { id: true, mentorId: true, programId: true },
  });
  if (!enrollment) {
    return;
  }

  const already = await tx.mentorOrganisationChangePullRequest.findMany({
    where: { change: { enrollmentId: enrollment.id } },
    select: { githubPrUrl: true },
  });
  const archivedUrls = new Set(already.map((row) => row.githubPrUrl));
  const [raisedRows, prepRows] = await Promise.all([
    tx.mentorRaisedPullRequest.findMany({
      where: { mentorId: enrollment.mentorId, organisationId: { in: departed } },
      select: { id: true, organisationId: true, githubPrUrl: true, repository: true, merged: true, state: true },
    }),
    tx.prepSubmission.findMany({
      where: { programId: enrollment.programId, mentorId: enrollment.mentorId, organisationId: { in: departed } },
      select: { id: true, organisationId: true, githubPrUrl: true, repository: true, mergedAt: true, closedAt: true },
    }),
  ]);

  const pullRequests: ArchivedPullRequest[] = [];
  for (const row of raisedRows) {
    if (archivedUrls.has(row.githubPrUrl)) {
      continue;
    }
    archivedUrls.add(row.githubPrUrl);
    pullRequests.push({
      organisationId: row.organisationId,
      githubPrUrl: row.githubPrUrl,
      repository: row.repository,
      status: raisedStatus(row),
      raisedPullRequestId: row.id,
    });
  }
  for (const row of prepRows) {
    if (archivedUrls.has(row.githubPrUrl)) {
      continue;
    }
    archivedUrls.add(row.githubPrUrl);
    pullRequests.push({
      organisationId: row.organisationId,
      githubPrUrl: row.githubPrUrl,
      repository: row.repository,
      status: contributionStatus({ mergedAt: row.mergedAt, closedAt: row.closedAt }),
      prepSubmissionId: row.id,
    });
  }

  await tx.mentorOrganisationChange.create({
    data: {
      enrollmentId: enrollment.id,
      changedById: input.changedById,
      organisations: {
        create: [
          ...departed.map((organisationId) => ({ organisationId, removed: true })),
          ...input.nextOrganisationIds.map((organisationId) => ({ organisationId, removed: false })),
        ],
      },
      pullRequests: {
        create: pullRequests.map((row) => ({
          organisationId: row.organisationId,
          githubPrUrl: row.githubPrUrl,
          repository: row.repository,
          status: row.status,
          raisedPullRequestId: row.raisedPullRequestId ?? null,
          prepSubmissionId: row.prepSubmissionId ?? null,
        })),
      },
    },
  });
}

export const mentorOrganisationChangeSelect = {
  id: true,
  changedAt: true,
  organisations: { select: { removed: true, organisation: { select: { name: true } } } },
  pullRequests: {
    orderBy: { createdAt: "asc" as const },
    select: {
      githubPrUrl: true,
      repository: true,
      status: true,
      organisation: { select: { name: true } },
      prepSubmission: { select: { mergedAt: true, closedAt: true } },
      raisedPullRequest: { select: { merged: true, state: true } },
    },
  },
};

export type MentorOrganisationChangeRow = {
  id: string;
  changedAt: Date;
  organisations: { removed: boolean; organisation: { name: string } }[];
  pullRequests: {
    githubPrUrl: string;
    repository: string;
    status: string;
    organisation: { name: string };
    prepSubmission: { mergedAt: Date | null; closedAt: Date | null } | null;
    raisedPullRequest: { merged: boolean; state: string } | null;
  }[];
};

export function presentMentorOrganisationChanges(changes: MentorOrganisationChangeRow[]): OrganisationChangeView[] {
  return changes.map((change) => {
    const removedNames = namesFor(change, true);
    const nextNames = namesFor(change, false);
    return {
      id: change.id,
      changedAt: formatDay(change.changedAt),
      removedNames,
      primaryChanged: removedNames.length > 0,
      secondaryChanged: false,
      nextPrimaryName: nextNames[0] ?? "",
      nextSecondaryName: nextNames[1] ?? "",
      nextSummary: `Organisations are now ${nextNames.join(", ")}.`,
      pullRequests: change.pullRequests.map((row) => ({
        url: row.githubPrUrl,
        repository: row.repository,
        organisationName: row.organisation.name,
        status: row.prepSubmission
          ? contributionStatus({ mergedAt: row.prepSubmission.mergedAt, closedAt: row.prepSubmission.closedAt })
          : row.raisedPullRequest
            ? raisedStatus(row.raisedPullRequest)
            : storedStatus(row.status),
      })),
    };
  });
}

export async function listMentorOrganisationChanges(enrollmentId: string): Promise<OrganisationChangeView[]> {
  const changes = await db.mentorOrganisationChange.findMany({
    where: { enrollmentId },
    orderBy: { changedAt: "desc" },
    select: mentorOrganisationChangeSelect,
  });
  return presentMentorOrganisationChanges(changes);
}

function namesFor(change: MentorOrganisationChangeRow, removed: boolean): string[] {
  return change.organisations
    .filter((row) => row.removed === removed)
    .map((row) => row.organisation.name)
    .sort((left, right) => left.localeCompare(right));
}

function raisedStatus(row: { merged: boolean; state: string }): OrganisationChangeStatus {
  if (row.merged) {
    return "Merged";
  }
  if (row.state.toLowerCase() === "closed") {
    return "Closed";
  }
  return "Open";
}

function storedStatus(status: string): OrganisationChangeStatus {
  if (status === "Merged" || status === "Closed" || status === "Open") {
    return status;
  }
  return "Open";
}
