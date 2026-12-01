import { repositoryMatchesOrganisation } from "@/lib/student/program-organisations";

type OrganisationTarget = {
  name: string;
  websiteUrl: string;
  repositoryUrl: string;
  projects: { websiteUrl: string; repositoryUrl: string }[];
};

export type LeaderboardScore = {
  studentId: string;
  name: string;
  raised: number;
  gPoints: number;
};

export type LeaderboardRow = LeaderboardScore & {
  position: number;
};

function matchesOrganisation(repository: string, organisation: OrganisationTarget): boolean {
  return (
    repositoryMatchesOrganisation(repository, organisation) ||
    organisation.projects.some((project) =>
      repositoryMatchesOrganisation(repository, {
        name: organisation.name,
        websiteUrl: project.websiteUrl,
        repositoryUrl: project.repositoryUrl,
      }),
    )
  );
}

/** Raised pull requests in the student's organisations, plus Pre Month Prep. A pull request counts once. G-points are the merged ones. */
export function scoreContributions(
  organisations: OrganisationTarget[],
  submissions: { url: string; repository: string; mergedAt: Date | null }[],
  prep: { url: string; mergedAt: Date | null }[],
): { raised: number; gPoints: number } {
  const seen = new Set<string>();
  let raised = 0;
  let gPoints = 0;
  for (const submission of submissions) {
    if (seen.has(submission.url) || !organisations.some((organisation) => matchesOrganisation(submission.repository, organisation))) {
      continue;
    }
    seen.add(submission.url);
    raised += 1;
    if (submission.mergedAt) {
      gPoints += 1;
    }
  }
  for (const submission of prep) {
    if (seen.has(submission.url)) {
      if (submission.mergedAt) {
        const alreadyMerged = submissions.some((item) => item.url === submission.url && item.mergedAt);
        if (!alreadyMerged) {
          gPoints += 1;
        }
      }
      continue;
    }
    seen.add(submission.url);
    raised += 1;
    if (submission.mergedAt) {
      gPoints += 1;
    }
  }
  return { raised, gPoints };
}

/** Position follows the number of pull requests raised. Equal counts share a position. */
export function rankLeaderboard(scores: readonly LeaderboardScore[]): LeaderboardRow[] {
  const sorted = [...scores].sort(
    (left, right) => right.raised - left.raised || right.gPoints - left.gPoints || left.name.localeCompare(right.name),
  );
  let position = 0;
  let previousRaised: number | null = null;
  return sorted.map((score, index) => {
    if (previousRaised !== score.raised) {
      position = index + 1;
      previousRaised = score.raised;
    }
    return { ...score, position };
  });
}
