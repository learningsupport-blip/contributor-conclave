import "server-only";

import { Prisma } from "@/generated/prisma/client";

import { db } from "@/lib/db";
import { github as defaultGitHub } from "@/lib/github/service";
import type { GitHubResult, ValidatedPullRequest } from "@/lib/github/types";
import { logError } from "@/lib/log";
import { requireMentorActor } from "@/lib/mentor/access";
import { parseOtherPullRequest } from "@/lib/organisations/other-link";
import { organisationAcceptsRepository } from "@/lib/student/program-organisations";
import { canonicalSubmission, pullRequestAuthorMatches } from "@/lib/student/submission-schema";
import { sprintCalendarDay } from "@/lib/student/week-assignment";
import { PREP_PULL_REQUESTS, prepRaisedInWindow, prepWindow, type PrepWindow } from "@/lib/superadmin/program-schedule";

export type PrepOrganisation = { id: string; name: string };

export type PrepEntry = {
  id: string;
  url: string;
  repository: string;
  organisationName: string;
};

export type PrepBoard = {
  programId: string;
  programName: string;
  window: PrepWindow;
  required: number;
  submitted: number;
  qualified: boolean;
  organisations: PrepOrganisation[];
  submissions: PrepEntry[];
};

export type PrepFailure = {
  ok: false;
  formError?: string;
  fieldErrors?: Record<string, string[]>;
};

export type PrepCheck = {
  ok: true;
  url: string;
  raisedOn: string;
  message: string;
};

type PullRequestCheck = {
  validatePullRequestUrl: (value: string) => Promise<GitHubResult<ValidatedPullRequest>>;
};

const organisationSelect = {
  id: true,
  name: true,
  websiteUrl: true,
  repositoryUrl: true,
  umbrella: true,
  githubLinks: { select: { repositoryUrl: true } },
  otherLinks: { select: { repositoryUrl: true } },
  projects: { select: { websiteUrl: true, repositoryUrl: true } },
} as const;

function fieldError(message: string): PrepFailure {
  return { ok: false, fieldErrors: { pullRequestUrl: [message] } };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function boardFrom(input: {
  programId: string;
  programName: string;
  startsOn: Date;
  organisations: PrepOrganisation[];
  submissions: PrepEntry[];
}): PrepBoard {
  const submitted = input.submissions.length;
  return {
    programId: input.programId,
    programName: input.programName,
    window: prepWindow(input.startsOn),
    required: PREP_PULL_REQUESTS,
    submitted,
    qualified: submitted >= PREP_PULL_REQUESTS,
    organisations: input.organisations,
    submissions: input.submissions,
  };
}

export async function getStudentPrep(userId: string, programId: string): Promise<PrepBoard | null> {
  const enrollment = await db.programEnrollment.findFirst({
    where: { programId, student: { userId } },
    select: {
      program: {
        select: {
          id: true,
          name: true,
          startsOn: true,
          organisations: {
            where: { organisation: { approved: true } },
            orderBy: { organisation: { name: "asc" } },
            select: { organisation: { select: { id: true, name: true } } },
          },
        },
      },
    },
  });
  if (!enrollment) {
    return null;
  }
  const submissions = await db.prepSubmission.findMany({
    where: { programId, student: { userId } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      githubPrUrl: true,
      repository: true,
      organisation: { select: { name: true } },
    },
  });
  return boardFrom({
    programId: enrollment.program.id,
    programName: enrollment.program.name,
    startsOn: enrollment.program.startsOn,
    organisations: enrollment.program.organisations.map((link) => link.organisation),
    submissions: submissions.map((submission) => ({
      id: submission.id,
      url: submission.githubPrUrl,
      repository: submission.repository,
      organisationName: submission.organisation.name,
    })),
  });
}

export async function getMentorPrep(userId: string, programId: string): Promise<PrepBoard | null> {
  const actor = await requireMentorActor(userId);
  if (!actor.ok) {
    return null;
  }
  const enrollment = await db.mentorProgramEnrollment.findFirst({
    where: { programId, mentorId: actor.data.mentorId },
    select: {
      program: {
        select: {
          id: true,
          name: true,
          startsOn: true,
          organisations: {
            where: { organisation: { approved: true } },
            orderBy: { organisation: { name: "asc" } },
            select: { organisation: { select: { id: true, name: true } } },
          },
        },
      },
    },
  });
  if (!enrollment) {
    return null;
  }
  const submissions = await db.prepSubmission.findMany({
    where: { programId, mentorId: actor.data.mentorId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      githubPrUrl: true,
      repository: true,
      organisation: { select: { name: true } },
    },
  });
  return boardFrom({
    programId: enrollment.program.id,
    programName: enrollment.program.name,
    startsOn: enrollment.program.startsOn,
    organisations: enrollment.program.organisations.map((link) => link.organisation),
    submissions: submissions.map((submission) => ({
      id: submission.id,
      url: submission.githubPrUrl,
      repository: submission.repository,
      organisationName: submission.organisation.name,
    })),
  });
}

async function participant(userId: string, role: "STUDENT" | "MENTOR", programId: string) {
  if (role === "STUDENT") {
    const profile = await db.studentProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        user: { select: { githubAccount: { select: { username: true } } } },
        enrollments: { where: { programId }, select: { id: true } },
      },
    });
    if (!profile || profile.enrollments.length === 0) {
      return { ok: false as const, formError: "Enroll in this program before submitting a pull request." };
    }
    return { ok: true as const, role: "STUDENT" as const, studentId: profile.id, githubUsername: profile.user.githubAccount?.username ?? null };
  }
  const actor = await requireMentorActor(userId);
  if (!actor.ok) {
    return { ok: false as const, formError: "Enroll in this program before submitting a pull request." };
  }
  const enrollment = await db.mentorProgramEnrollment.findFirst({
    where: { programId, mentorId: actor.data.mentorId },
    select: { id: true },
  });
  if (!enrollment) {
    return { ok: false as const, formError: "Enroll in this program before submitting a pull request." };
  }
  const profile = await db.mentorProfile.findUnique({
    where: { id: actor.data.mentorId },
    select: { user: { select: { githubAccount: { select: { username: true } } } } },
  });
  return { ok: true as const, role: "MENTOR" as const, mentorId: actor.data.mentorId, githubUsername: profile?.user.githubAccount?.username ?? null };
}

export async function submitPrepPullRequest(
  userId: string,
  role: "STUDENT" | "MENTOR",
  input: { programId: string; organisationId: string; pullRequestUrl: string },
  pullRequests: PullRequestCheck = defaultGitHub,
): Promise<PrepCheck | PrepFailure> {
  const person = await participant(userId, role, input.programId);
  if (!person.ok) {
    return person;
  }
  if (!person.githubUsername) {
    return { ok: false, formError: "Link a GitHub username before submitting a pull request." };
  }

  const program = await db.program.findUnique({
    where: { id: input.programId },
    select: { id: true, startsOn: true },
  });
  if (!program) {
    return { ok: false, formError: "Choose a program." };
  }

  const organisation = await db.organisation.findFirst({
    where: { id: input.organisationId, approved: true, programs: { some: { programId: input.programId } } },
    select: organisationSelect,
  });
  if (!organisation) {
    return { ok: false, fieldErrors: { organisationId: ["Choose an organisation linked to this program."] } };
  }

  const githubCanonical = canonicalSubmission(input.pullRequestUrl);
  const canonical = githubCanonical ?? parseOtherPullRequest(input.pullRequestUrl);
  if (!canonical) {
    return fieldError("Enter a pull request URL, such as https://github.com/owner/repo/pull/1.");
  }

  const allowed = organisationAcceptsRepository(canonical.repository, organisation);
  if (!allowed) {
    return fieldError("Submit a pull request to the organisation you selected.");
  }

  const existing = await db.prepSubmission.findUnique({ where: { githubPrUrl: canonical.url }, select: { id: true } });
  if (existing) {
    return fieldError("This pull request has already been submitted.");
  }

  let raisedOn = sprintCalendarDay(new Date());
  if (githubCanonical) {
    const validated = await pullRequests.validatePullRequestUrl(input.pullRequestUrl);
    if (!validated.ok) {
      if (validated.code === "invalid_url" || validated.code === "not_found") {
        return fieldError(validated.message);
      }
      return { ok: false, formError: validated.message };
    }
    if (!pullRequestAuthorMatches(validated.data.pullRequest.authorLogin, person.githubUsername)) {
      return fieldError("Submit a pull request opened by your linked GitHub account.");
    }
    raisedOn = sprintCalendarDay(new Date(validated.data.pullRequest.createdAt));
  }
  const window = prepWindow(program.startsOn);
  if (!prepRaisedInWindow(raisedOn, window)) {
    return fieldError(`Submit a pull request raised on or before ${window.rangeLabel.replace("Till ", "")}.`);
  }

  try {
    await db.prepSubmission.create({
      data: {
        programId: program.id,
        organisationId: organisation.id,
        githubPrUrl: canonical.url,
        repository: canonical.repository,
        raisedOn: new Date(`${raisedOn}T00:00:00.000Z`),
        ...(person.role === "STUDENT" ? { studentId: person.studentId } : { mentorId: person.mentorId }),
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return fieldError("This pull request has already been submitted.");
    }
    logError("prep_submission.create_failed", { userId });
    return { ok: false, formError: "The pull request could not be submitted. Try again." };
  }

  return {
    ok: true,
    url: canonical.url,
    raisedOn,
    message: "Pull request submitted for Pre Month Prep.",
  };
}
