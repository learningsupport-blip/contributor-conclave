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
  primaryChanged: boolean;
  secondaryChanged: boolean;
  nextPrimaryName: string;
  nextSecondaryName: string;
  nextSummary?: string;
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

/** Distinct organisation names that have at least one pull request. */
export function distinctOrganisationCount(names: readonly string[]): number {
  return new Set(names.map((name) => name.trim()).filter((name) => name.length > 0 && name !== "Primary organisation")).size;
}

/** Replaced organisations that had a pull request, so they belong under Other organisation. */
export function movedOrganisationCount(changes: readonly OrganisationChangeView[]): number {
  return distinctOrganisationCount(changes.flatMap((change) => change.pullRequests.map((row) => row.organisationName)));
}

/** Archived pull requests whose organisation is not a current primary or secondary choice. */
export function otherOrganisationPullRequests(
  changes: readonly OrganisationChangeView[],
  currentOrganisationNames: readonly string[],
): Map<string, string> {
  const current = new Set(currentOrganisationNames.map((name) => name.trim().toLowerCase()).filter((name) => name.length > 0));
  const away = new Map<string, string>();
  for (const change of changes) {
    for (const row of change.pullRequests) {
      if (current.has(row.organisationName.trim().toLowerCase())) {
        continue;
      }
      away.set(row.url, row.organisationName);
    }
  }
  return away;
}

export function roleChangeCount(changes: OrganisationChangeView[], role: "PRIMARY" | "SECONDARY"): number {
  return changes.filter((change) => (role === "PRIMARY" ? change.primaryChanged : change.secondaryChanged)).length;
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
