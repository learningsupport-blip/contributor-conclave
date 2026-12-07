import { db } from "@/lib/db";
import { github as defaultGitHub } from "@/lib/github/service";
import type { GitHubPullRequestDetails, GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { logError } from "@/lib/log";

type PullRequestCheck = {
  validatePullRequestUrl: (value: string) => Promise<GitHubResult<ValidatedPullRequest>>;
};

type LiveStatus = "merged" | "closed" | "open";

const refreshLimit = 6;

export function liveContributionStatus(pull: Pick<GitHubPullRequestDetails, "merged" | "state">): LiveStatus {
  if (pull.merged) {
    return "merged";
  }
  if (pull.state.toLowerCase() === "closed") {
    return "closed";
  }
  return "open";
}

/** Refresh open program pull requests from GitHub and store merged or closed. */
export async function syncProgramContributionStatus(
  programId: string,
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<void> {
  const [prep, sprint, raised] = await Promise.all([
    db.prepSubmission.findMany({
      where: { programId, mergedAt: null, closedAt: null },
      select: { id: true, githubPrUrl: true },
    }),
    db.pRSubmission.findMany({
      where: {
        mergedAt: null,
        status: { not: "CLOSED" },
        student: { enrollments: { some: { programId } } },
      },
      select: { id: true, githubPrUrl: true, status: true },
    }),
    db.mentorRaisedPullRequest.findMany({
      where: {
        merged: false,
        state: { not: "closed" },
        organisation: { programs: { some: { programId } } },
        mentor: { programEnrollments: { some: { programId } } },
      },
      select: { id: true, githubPrUrl: true },
    }),
  ]);

  const urls = new Set<string>();
  for (const row of prep) {
    urls.add(row.githubPrUrl);
  }
  for (const row of sprint) {
    urls.add(row.githubPrUrl);
  }
  for (const row of raised) {
    urls.add(row.githubPrUrl);
  }
  if (urls.size === 0) {
    return;
  }

  const fetched = new Map<string, LiveStatus>();
  await mapLimited([...urls], refreshLimit, async (url) => {
    try {
      const validated = await pullRequests.validatePullRequestUrl(url);
      if (validated.ok) {
        fetched.set(url, liveContributionStatus(validated.data.pullRequest));
      }
    } catch (error) {
      logError("contribution_status_refresh_failed", { name: error instanceof Error ? error.name : "Error" });
    }
  });

  const fetchedAt = new Date();
  await Promise.all(
    [...fetched.entries()].map(async ([url, status]) => {
      if (status === "open") {
        return;
      }
      const prepIds = prep.filter((row) => row.githubPrUrl === url).map((row) => row.id);
      const sprintIds = sprint.filter((row) => row.githubPrUrl === url).map((row) => row.id);
      const raisedIds = raised.filter((row) => row.githubPrUrl === url).map((row) => row.id);
      if (status === "merged") {
        await Promise.all([
          prepIds.length > 0
            ? db.prepSubmission.updateMany({ where: { id: { in: prepIds }, mergedAt: null }, data: { mergedAt: fetchedAt, closedAt: null } })
            : Promise.resolve(),
          sprintIds.length > 0
            ? db.pRSubmission.updateMany({ where: { id: { in: sprintIds }, mergedAt: null }, data: { mergedAt: fetchedAt } })
            : Promise.resolve(),
          raisedIds.length > 0
            ? db.mentorRaisedPullRequest.updateMany({
                where: { id: { in: raisedIds } },
                data: { merged: true, state: "closed", draft: false, fetchedAt },
              })
            : Promise.resolve(),
        ]);
        return;
      }
      await Promise.all([
        prepIds.length > 0
          ? db.prepSubmission.updateMany({ where: { id: { in: prepIds }, mergedAt: null, closedAt: null }, data: { closedAt: fetchedAt } })
          : Promise.resolve(),
        sprintIds.length > 0
          ? db.pRSubmission.updateMany({
              where: { id: { in: sprintIds }, mergedAt: null, status: "PENDING" },
              data: { status: "CLOSED" },
            })
          : Promise.resolve(),
        raisedIds.length > 0
          ? db.mentorRaisedPullRequest.updateMany({
              where: { id: { in: raisedIds } },
              data: { merged: false, state: "closed", draft: false, fetchedAt },
            })
          : Promise.resolve(),
      ]);
    }),
  );
}

async function mapLimited<T>(items: T[], limit: number, worker: (item: T) => Promise<void>): Promise<void> {
  let index = 0;
  async function next(): Promise<void> {
    const current = index;
    index += 1;
    if (current >= items.length) {
      return;
    }
    await worker(items[current] as T);
    await next();
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
}
