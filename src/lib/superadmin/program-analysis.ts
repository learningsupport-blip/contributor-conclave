import { z } from "zod";

import { adminInvalid, type AdminError, type AdminSuccess } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { syncProgramContributionStatus } from "@/lib/github/contribution-status";
import { github as defaultGitHub } from "@/lib/github/service";
import type { GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { requireSuperAdminActor } from "@/lib/superadmin/access";
import { formatRange } from "@/lib/superadmin/program-schedule";
import { gsocOrganisationWhere } from "@/lib/student/program-organisations";
import { scoreContributions } from "@/lib/student/leaderboard";

export type AnalysisGroupRow = {
  label: string;
  enrolled: number;
  studentsRaised: number;
  studentsMerged: number;
  pullRequestsRaised: number;
  pullRequestsMerged: number;
};

export type ProgramAnalysis = {
  programName: string;
  spanLabel: string;
  active: boolean;
  totals: {
    enrolled: number;
    choseOrganisations: number;
    studentsRaised: number;
    studentsMerged: number;
    pullRequestsRaised: number;
    pullRequestsMerged: number;
    mentors: number;
    pods: number;
    campuses: number;
    products: number;
  };
  campuses: AnalysisGroupRow[];
  products: AnalysisGroupRow[];
  organisationChoices: { label: string; count: number }[];
};

type OrganisationTarget = {
  name: string;
  websiteUrl: string;
  repositoryUrl: string;
  umbrella?: boolean;
  githubLinks?: { repositoryUrl: string }[];
  projects: { websiteUrl: string; repositoryUrl: string }[];
};

export type AnalysisStudent = {
  campus: string;
  product: string;
  organisations: OrganisationTarget[];
  submissions: { url: string; repository: string; mergedAt: Date | null }[];
  prep: { url: string; mergedAt: Date | null }[];
};

export const NO_CAMPUS_LABEL = "No campus on record";
export const NO_PRODUCT_LABEL = "No product on record";

function addToGroup(groups: Map<string, AnalysisGroupRow>, label: string, raised: number, merged: number): void {
  const row = groups.get(label) ?? {
    label,
    enrolled: 0,
    studentsRaised: 0,
    studentsMerged: 0,
    pullRequestsRaised: 0,
    pullRequestsMerged: 0,
  };
  row.enrolled += 1;
  row.pullRequestsRaised += raised;
  row.pullRequestsMerged += merged;
  if (raised > 0) {
    row.studentsRaised += 1;
  }
  if (merged > 0) {
    row.studentsMerged += 1;
  }
  groups.set(label, row);
}

function sortedRows(groups: Map<string, AnalysisGroupRow>): AnalysisGroupRow[] {
  return [...groups.values()].sort(
    (left, right) => right.enrolled - left.enrolled || left.label.localeCompare(right.label),
  );
}

/** Pure aggregation so the campus and product numbers are testable without a database. */
export function aggregateProgramAnalysis(students: AnalysisStudent[]): Pick<ProgramAnalysis, "campuses" | "products" | "organisationChoices"> & {
  totals: Omit<ProgramAnalysis["totals"], "mentors" | "pods">;
} {
  const campuses = new Map<string, AnalysisGroupRow>();
  const products = new Map<string, AnalysisGroupRow>();
  const choices = new Map<string, number>();
  let choseOrganisations = 0;
  let studentsRaised = 0;
  let studentsMerged = 0;
  let pullRequestsRaised = 0;
  let pullRequestsMerged = 0;

  for (const student of students) {
    const score = scoreContributions(student.organisations, student.submissions, student.prep);
    if (student.organisations.length > 0) {
      choseOrganisations += 1;
    }
    for (const organisation of student.organisations) {
      choices.set(organisation.name, (choices.get(organisation.name) ?? 0) + 1);
    }
    pullRequestsRaised += score.raised;
    pullRequestsMerged += score.gPoints;
    if (score.raised > 0) {
      studentsRaised += 1;
    }
    if (score.gPoints > 0) {
      studentsMerged += 1;
    }
    addToGroup(campuses, student.campus, score.raised, score.gPoints);
    addToGroup(products, student.product, score.raised, score.gPoints);
  }

  return {
    totals: {
      enrolled: students.length,
      choseOrganisations,
      studentsRaised,
      studentsMerged,
      pullRequestsRaised,
      pullRequestsMerged,
      campuses: campuses.size,
      products: products.size,
    },
    campuses: sortedRows(campuses),
    products: sortedRows(products),
    organisationChoices: [...choices.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label)),
  };
}

export async function getProgramAnalysis(
  actorId: string,
  programId: string,
  pullRequests: { validatePullRequestUrl: (value: string) => Promise<GitHubResult<ValidatedPullRequest>> } = defaultGitHub,
): Promise<AdminSuccess<ProgramAnalysis> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }

  const program = await db.program.findUnique({
    where: { id: programId },
    select: { id: true, name: true, active: true, startsOn: true, endsOn: true },
  });
  if (!program) {
    return adminInvalid("Program not found.");
  }

  await syncProgramContributionStatus(program.id, pullRequests);
  const enrollments = await db.programEnrollment.findMany({
    where: { programId },
    take: 2000,
    select: {
      student: {
        select: {
          id: true,
          universityName: true,
          universityRef: { select: { name: true } },
          product: { select: { name: true } },
        },
      },
      organisations: {
        where: { organisation: gsocOrganisationWhere },
        select: {
          organisation: {
            select: {
              name: true,
              websiteUrl: true,
              repositoryUrl: true,
              umbrella: true,
              githubLinks: { select: { repositoryUrl: true } },
              projects: { select: { websiteUrl: true, repositoryUrl: true } },
            },
          },
        },
      },
    },
  });
  const studentIds = enrollments.map((enrollment) => enrollment.student.id);

  const [submissions, prep, mentors, pods] = await Promise.all([
    studentIds.length === 0
      ? Promise.resolve([])
      : db.pRSubmission.findMany({
          where: { studentId: { in: studentIds } },
          select: { studentId: true, githubPrUrl: true, repository: true, mergedAt: true },
        }),
    db.prepSubmission.findMany({
      where: { programId },
      select: { studentId: true, githubPrUrl: true, mergedAt: true },
    }),
    db.mentorProgramEnrollment.count({ where: { programId } }),
    db.programPod.count({ where: { programId } }),
  ]);

  const aggregated = aggregateProgramAnalysis(
    enrollments.map((enrollment) => ({
      campus: enrollment.student.universityRef?.name ?? enrollment.student.universityName ?? NO_CAMPUS_LABEL,
      product: enrollment.student.product?.name ?? NO_PRODUCT_LABEL,
      organisations: enrollment.organisations.map((choice) => choice.organisation),
      submissions: submissions
        .filter((submission) => submission.studentId === enrollment.student.id)
        .map((submission) => ({ url: submission.githubPrUrl, repository: submission.repository, mergedAt: submission.mergedAt })),
      prep: prep
        .filter((submission) => submission.studentId === enrollment.student.id)
        .map((submission) => ({ url: submission.githubPrUrl, mergedAt: submission.mergedAt })),
    })),
  );

  return {
    ok: true,
    data: {
      programName: program.name,
      spanLabel: formatRange(program.startsOn, program.endsOn),
      active: program.active,
      totals: { ...aggregated.totals, mentors, pods },
      campuses: aggregated.campuses,
      products: aggregated.products,
      organisationChoices: aggregated.organisationChoices,
    },
  };
}
