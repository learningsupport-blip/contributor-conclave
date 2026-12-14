import { Prisma } from "@/generated/prisma/client";

import { github as defaultGitHub } from "@/lib/github/service";
import type { GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { db } from "@/lib/db";
import { logError } from "@/lib/log";
import { parseOtherPullRequest } from "@/lib/organisations/other-link";
import { gsocOrganisationWhere, organisationAcceptsRepository } from "@/lib/student/program-organisations";
import { getEnrolledProgram } from "@/lib/student/programs";
import { canonicalSubmission, pullRequestAuthorMatches } from "@/lib/student/submission-schema";
import { weekAssignmentError } from "@/lib/student/week-assignment-rules";
import { SESSION_TIME_ZONE } from "@/lib/superadmin/session-time";

export type WeekAssignmentFailure = {
  ok: false;
  formError?: string;
  fieldErrors?: Record<string, string[]>;
};

export type WeekAssignmentCheck = {
  ok: true;
  valid: true;
  url: string;
  raisedOn: string;
  organisationId: string;
  message: string;
};

type PullRequestCheck = {
  validatePullRequestUrl: (value: string) => Promise<GitHubResult<ValidatedPullRequest>>;
};

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: SESSION_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function sprintCalendarDay(date: Date): string {
  return dayFormat.format(date);
}

function fieldError(message: string): WeekAssignmentFailure {
  return { ok: false, fieldErrors: { pullRequestUrl: [message] } };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

const organisationFields = {
  name: true,
  websiteUrl: true,
  repositoryUrl: true,
  umbrella: true,
  githubLinks: { select: { repositoryUrl: true } },
  otherLinks: { select: { repositoryUrl: true } },
  projects: { select: { websiteUrl: true, repositoryUrl: true } },
} as const;

async function sprintOrganisationId(userId: string, programId: string, repository: string): Promise<{ organisationId: string } | { error: string }> {
  const enrollment = await db.programEnrollment.findFirst({
    where: { programId, student: { userId } },
    select: {
      organisations: {
        where: { role: { in: ["PRIMARY", "SECONDARY"] }, organisation: gsocOrganisationWhere },
        select: { role: true, organisationId: true, organisation: { select: organisationFields } },
      },
    },
  });
  const choices = enrollment?.organisations ?? [];
  const primary = choices.find((choice) => choice.role === "PRIMARY");
  const secondary = choices.find((choice) => choice.role === "SECONDARY");
  if (!primary || !secondary) {
    return { error: "Choose a primary organisation and a secondary organisation before submitting a pull request." };
  }
  if (organisationAcceptsRepository(repository, primary.organisation)) {
    return { organisationId: primary.organisationId };
  }
  if (organisationAcceptsRepository(repository, secondary.organisation)) {
    return { organisationId: secondary.organisationId };
  }
  return { error: "Submit a pull request to your primary organisation or your secondary organisation." };
}

async function inspectWeekPullRequest(
  userId: string,
  input: { programId: string; monthId: string; weekNumber: number; pullRequestUrl: string; today?: string },
  pullRequests: PullRequestCheck,
): Promise<WeekAssignmentCheck | WeekAssignmentFailure> {
  const program = await getEnrolledProgram(userId, input.programId);
  const sprint = program?.months.find((month) => month.id === input.monthId);
  const week = sprint?.weeks.find((item) => item.weekNumber === input.weekNumber);
  if (!program || !sprint || !week || sprint.locked) {
    return { ok: false, formError: "This week is not open for pull requests." };
  }

  const profile = await db.studentProfile.findUnique({
    where: { userId },
    select: { id: true, user: { select: { githubAccount: { select: { username: true } } } } },
  });
  if (!profile) {
    return { ok: false, formError: "This account has no student profile." };
  }
  const githubUsername = profile.user.githubAccount?.username ?? null;
  if (!githubUsername) {
    return { ok: false, formError: "Link a GitHub username before submitting a pull request." };
  }

  const githubCanonical = canonicalSubmission(input.pullRequestUrl);
  const canonical = githubCanonical ?? parseOtherPullRequest(input.pullRequestUrl);
  if (!canonical) {
    return fieldError("Enter a pull request URL, such as https://github.com/owner/repo/pull/1.");
  }

  const existing = await db.pRSubmission.findUnique({
    where: { githubPrUrl: canonical.url },
    select: { id: true },
  });
  if (existing) {
    return fieldError("This pull request has already been submitted.");
  }

  const organisation = await sprintOrganisationId(userId, input.programId, canonical.repository);
  if ("error" in organisation) {
    return fieldError(organisation.error);
  }

  let raisedOn = input.today ?? sprintCalendarDay(new Date());
  if (githubCanonical) {
    const validated = await pullRequests.validatePullRequestUrl(input.pullRequestUrl);
    if (!validated.ok) {
      if (validated.code === "invalid_url" || validated.code === "not_found") {
        return fieldError(validated.message);
      }
      return { ok: false, formError: validated.message };
    }
    if (!pullRequestAuthorMatches(validated.data.pullRequest.authorLogin, githubUsername)) {
      return fieldError("Submit a pull request opened by your linked GitHub account.");
    }
    raisedOn = sprintCalendarDay(new Date(validated.data.pullRequest.createdAt));
  }
  const today = input.today ?? sprintCalendarDay(new Date());
  const dateError = weekAssignmentError({
    raisedOn,
    sprintStartsOn: sprint.startsOn,
    sprintEndsOn: sprint.endsOn,
    today,
  });
  if (dateError) {
    return fieldError(dateError);
  }

  return {
    ok: true,
    valid: true,
    url: canonical.url,
    raisedOn,
    organisationId: organisation.organisationId,
    message: "This pull request can be submitted to this week.",
  };
}

export async function validateWeekAssignment(
  userId: string,
  input: { programId: string; monthId: string; weekNumber: number; pullRequestUrl: string; today?: string },
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<WeekAssignmentCheck | WeekAssignmentFailure> {
  return inspectWeekPullRequest(userId, input, pullRequests);
}

export async function submitWeekAssignment(
  userId: string,
  input: { programId: string; monthId: string; weekNumber: number; pullRequestUrl: string; today?: string },
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<WeekAssignmentCheck | WeekAssignmentFailure> {
  const checked = await inspectWeekPullRequest(userId, input, pullRequests);
  if (!checked.ok) {
    return checked;
  }

  const profile = await db.studentProfile.findUnique({ where: { userId }, select: { id: true } });
  const enrollment = await db.programEnrollment.findFirst({
    where: { programId: input.programId, student: { userId } },
    select: { id: true },
  });
  const canonical = canonicalSubmission(checked.url) ?? parseOtherPullRequest(checked.url);
  if (!profile || !enrollment || !canonical) {
    return { ok: false, formError: "The pull request could not be submitted. Try again." };
  }

  try {
    await db.$transaction(async (tx) => {
      const created = await tx.pRSubmission.create({
        data: {
          studentId: profile.id,
          githubPrUrl: canonical.url,
          repository: canonical.repository,
          status: "PENDING",
        },
        select: { id: true },
      });
      await tx.sprintAssignment.create({
        data: {
          enrollmentId: enrollment.id,
          monthId: input.monthId,
          weekNumber: input.weekNumber,
          submissionId: created.id,
          organisationId: checked.organisationId,
          raisedOn: new Date(`${checked.raisedOn}T00:00:00.000Z`),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: "SUBMISSION_SUBMITTED",
          targetType: "PR_SUBMISSION",
          targetId: created.id,
          detail: `week=${input.weekNumber} repository=${canonical.repository} pull=${canonical.number}`.slice(0, 500),
        },
      });
    });
    return checked;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return fieldError("This pull request has already been submitted.");
    }
    logError("sprint_assignment.create_failed", { userId });
    return { ok: false, formError: "The pull request could not be submitted. Try again." };
  }
}
