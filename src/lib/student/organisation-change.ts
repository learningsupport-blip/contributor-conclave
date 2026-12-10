export type OrganisationChangeStatus = "Open" | "Merged" | "Closed";

export type OrganisationChangePullRequestView = {
  url: string;
  repository: string;
  organisationName: string;
  status: OrganisationChangeStatus;
};

export type OrganisationChangeView = {
  id: string;
  changedAt: string;
  removedNames: string[];
  nextPrimaryName: string;
  nextSecondaryName: string;
  pullRequests: OrganisationChangePullRequestView[];
};

export type OrganisationChoiceIds = {
  primaryId: string | null;
  secondaryId: string | null;
};

/** Organisations that leave the student's pair. A swap of the same two stays empty. */
export function departedOrganisationIds(
  current: OrganisationChoiceIds,
  next: { primaryId: string; secondaryId: string },
): { primaryId: string | null; secondaryId: string | null } {
  const staying = new Set([next.primaryId, next.secondaryId]);
  return {
    primaryId: current.primaryId && !staying.has(current.primaryId) ? current.primaryId : null,
    secondaryId: current.secondaryId && !staying.has(current.secondaryId) ? current.secondaryId : null,
  };
}

export function organisationChangeCounts(changes: OrganisationChangeView[]): { times: number; organisations: number } {
  return {
    times: changes.length,
    organisations: changes.reduce((total, change) => total + change.removedNames.length, 0),
  };
}

export function contributionStatus(input: {
  mergedAt: Date | null;
  closedAt?: Date | null;
  status?: string | null;
}): OrganisationChangeStatus {
  if (input.mergedAt) {
    return "Merged";
  }
  if (input.closedAt || input.status === "CLOSED") {
    return "Closed";
  }
  return "Open";
}
