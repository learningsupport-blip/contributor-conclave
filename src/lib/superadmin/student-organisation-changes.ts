import "server-only";

import { Prisma } from "@/generated/prisma/client";

import { db } from "@/lib/db";
import { formatDay } from "@/lib/student/labels";
import {
  contributionStatus,
  departedOrganisationIds,
  type OrganisationChangeStatus,
  type OrganisationChangeView,
} from "@/lib/student/organisation-change";

type ArchivedPullRequest = {
  organisationId: string;
  githubPrUrl: string;
  repository: string;
  status: OrganisationChangeStatus;
  prepSubmissionId?: string;
  prSubmissionId?: string;
};

export async function archiveReplacedStudentOrganisations(
  tx: Prisma.TransactionClient,
  input: {
    enrollmentId: string;
    changedById: string;
    nextPrimaryOrganisationId: string;
    nextSecondaryOrganisationId: string;
  },
): Promise<void> {
  const enrollment = await tx.programEnrollment.findUnique({
    where: { id: input.enrollmentId },
    select: {
      id: true,
      studentId: true,
      programId: true,
      organisations: { select: { role: true, organisationId: true } },
    },
  });
  if (!enrollment) {
    return;
  }
  const departed = departedOrganisationIds(
    {
      primaryId: enrollment.organisations.find((choice) => choice.role === "PRIMARY")?.organisationId ?? null,
      secondaryId: enrollment.organisations.find((choice) => choice.role === "SECONDARY")?.organisationId ?? null,
    },
    { primaryId: input.nextPrimaryOrganisationId, secondaryId: input.nextSecondaryOrganisationId },
  );
  if (!departed.primaryId && !departed.secondaryId) {
    return;
  }

  const removedIds = [departed.primaryId, departed.secondaryId].filter((id): id is string => id !== null);
  const already = await tx.studentOrganisationChangePullRequest.findMany({
    where: { change: { enrollmentId: enrollment.id } },
    select: { githubPrUrl: true, prepSubmissionId: true, prSubmissionId: true },
  });
  const archivedUrls = new Set(already.map((row) => row.githubPrUrl));
  const archivedPrep = new Set(already.map((row) => row.prepSubmissionId).filter((id): id is string => id !== null));
  const archivedSprint = new Set(already.map((row) => row.prSubmissionId).filter((id): id is string => id !== null));

  const prepRows = await tx.prepSubmission.findMany({
    where: {
      programId: enrollment.programId,
      studentId: enrollment.studentId,
      organisationId: { in: removedIds },
      id: { notIn: [...archivedPrep] },
    },
    select: { id: true, organisationId: true, githubPrUrl: true, repository: true, mergedAt: true, closedAt: true },
  });
  const sprintRows = await tx.sprintAssignment.findMany({
    where: { enrollmentId: enrollment.id, submissionId: { notIn: [...archivedSprint] } },
    select: {
      organisationId: true,
      submission: { select: { id: true, githubPrUrl: true, repository: true, mergedAt: true, status: true } },
    },
  });

  const pullRequests: ArchivedPullRequest[] = [];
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
  for (const row of sprintRows) {
    const organisationId = row.organisationId ?? departed.primaryId;
    if (!organisationId || !removedIds.includes(organisationId) || archivedUrls.has(row.submission.githubPrUrl)) {
      continue;
    }
    archivedUrls.add(row.submission.githubPrUrl);
    pullRequests.push({
      organisationId,
      githubPrUrl: row.submission.githubPrUrl,
      repository: row.submission.repository,
      status: contributionStatus({ mergedAt: row.submission.mergedAt, status: row.submission.status }),
      prSubmissionId: row.submission.id,
    });
  }

  const change = await tx.studentOrganisationChange.create({
    data: {
      enrollmentId: enrollment.id,
      changedById: input.changedById,
      removedPrimaryOrganisationId: departed.primaryId,
      removedSecondaryOrganisationId: departed.secondaryId,
      nextPrimaryOrganisationId: input.nextPrimaryOrganisationId,
      nextSecondaryOrganisationId: input.nextSecondaryOrganisationId,
    },
    select: { id: true },
  });
  if (pullRequests.length === 0) {
    return;
  }
  await tx.studentOrganisationChangePullRequest.createMany({
    data: pullRequests.map((row) => ({
      changeId: change.id,
      organisationId: row.organisationId,
      githubPrUrl: row.githubPrUrl,
      repository: row.repository,
      status: row.status,
      prepSubmissionId: row.prepSubmissionId ?? null,
      prSubmissionId: row.prSubmissionId ?? null,
    })),
  });
}

export const organisationChangeSelect = {
  id: true,
  changedAt: true,
  removedPrimary: { select: { name: true } },
  removedSecondary: { select: { name: true } },
  nextPrimary: { select: { name: true } },
  nextSecondary: { select: { name: true } },
  pullRequests: {
    orderBy: { createdAt: "asc" as const },
    select: {
      githubPrUrl: true,
      repository: true,
      status: true,
      organisation: { select: { name: true } },
      prepSubmission: { select: { mergedAt: true, closedAt: true } },
      prSubmission: { select: { mergedAt: true, status: true } },
    },
  },
};

type OrganisationChangeRow = {
  id: string;
  changedAt: Date;
  removedPrimary: { name: string } | null;
  removedSecondary: { name: string } | null;
  nextPrimary: { name: string };
  nextSecondary: { name: string };
  pullRequests: {
    githubPrUrl: string;
    repository: string;
    status: string;
    organisation: { name: string };
    prepSubmission: { mergedAt: Date | null; closedAt: Date | null } | null;
    prSubmission: { mergedAt: Date | null; status: string } | null;
  }[];
};

export function presentOrganisationChanges(changes: OrganisationChangeRow[]): OrganisationChangeView[] {
  return changes.map((change) => ({
    id: change.id,
    changedAt: formatDay(change.changedAt),
    removedNames: [change.removedPrimary?.name, change.removedSecondary?.name].filter((name): name is string => Boolean(name)),
    primaryChanged: change.removedPrimary !== null,
    secondaryChanged: change.removedSecondary !== null,
    nextPrimaryName: change.nextPrimary.name,
    nextSecondaryName: change.nextSecondary.name,
    pullRequests: change.pullRequests.map((row) => ({
      url: row.githubPrUrl,
      repository: row.repository,
      organisationName: row.organisation.name,
      status: row.prepSubmission
        ? contributionStatus({ mergedAt: row.prepSubmission.mergedAt, closedAt: row.prepSubmission.closedAt })
        : row.prSubmission
          ? contributionStatus({ mergedAt: row.prSubmission.mergedAt, status: row.prSubmission.status })
          : storedStatus(row.status),
    })),
  }));
}

export async function listStudentOrganisationChanges(enrollmentId: string): Promise<OrganisationChangeView[]> {
  const changes = await db.studentOrganisationChange.findMany({
    where: { enrollmentId },
    orderBy: { changedAt: "desc" },
    select: organisationChangeSelect,
  });
  return presentOrganisationChanges(changes);
}

function storedStatus(status: string): OrganisationChangeStatus {
  if (status === "Merged" || status === "Closed" || status === "Open") {
    return status;
  }
  return "Open";
}
