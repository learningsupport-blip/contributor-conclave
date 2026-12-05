import type { PRSubmissionStatus, ReviewState } from "@/generated/prisma/client";

import { db } from "@/lib/db";
import { mentorInvalid, parseUuid, requireMentorActor, type MentorError, type MentorSuccess } from "@/lib/mentor/access";
import { repositoryMatchesOrganisation } from "@/lib/student/program-organisations";

export type MentorPodPullRequest = {
  submissionId: string;
  studentName: string;
  podName: string;
  organisationName: string;
  repository: string;
  githubPrUrl: string;
  submittedAt: Date;
  status: PRSubmissionStatus;
  reviewState: ReviewState;
};

export type MentorProgramPullRequests = {
  programName: string;
  truncated: boolean;
  items: MentorPodPullRequest[];
};

export type PodSubmissionAccess = {
  submissionId: string;
  studentUserId: string;
  podName: string;
  organisationName: string;
};

type PodMatch = {
  name: string;
  weekNumber: number;
  organisationName: string;
  studentIds: Set<string>;
  targets: { name: string; websiteUrl: string; repositoryUrl: string }[];
};

const SUBMISSION_LIMIT = 200;

async function enrolledProgram(mentorId: string, programId: string) {
  if (!parseUuid(programId)) {
    return null;
  }
  return db.mentorProgramEnrollment.findUnique({
    where: { mentorId_programId: { mentorId, programId } },
    select: { program: { select: { name: true } } },
  });
}

async function mentorPods(mentorId: string, programId: string): Promise<PodMatch[]> {
  const pods = await db.programPod.findMany({
    where: { programId, mentorId },
    orderBy: [{ weekNumber: "asc" }, { name: "asc" }],
    take: 100,
    select: {
      name: true,
      weekNumber: true,
      organisation: {
        select: {
          name: true,
          websiteUrl: true,
          repositoryUrl: true,
          umbrella: true,
          githubLinks: { select: { repositoryUrl: true } },
          projects: { select: { websiteUrl: true, repositoryUrl: true }, take: 40 },
        },
      },
      students: { select: { enrollment: { select: { studentId: true } } } },
    },
  });

  return pods.map((pod) => ({
    name: pod.name,
    weekNumber: pod.weekNumber,
    organisationName: pod.organisation.name,
    studentIds: new Set(pod.students.map((student) => student.enrollment.studentId)),
    targets: [
      {
        name: pod.organisation.name,
        websiteUrl: pod.organisation.websiteUrl,
        repositoryUrl: pod.organisation.repositoryUrl,
      },
      ...pod.organisation.projects.map((project) => ({
        name: pod.organisation.name,
        websiteUrl: project.websiteUrl,
        repositoryUrl: project.repositoryUrl,
      })),
      ...(pod.organisation.umbrella
        ? pod.organisation.githubLinks.map((link) => ({
            name: pod.organisation.name,
            websiteUrl: "",
            repositoryUrl: link.repositoryUrl,
          }))
        : []),
    ],
  }));
}

function matchingPods(pods: PodMatch[], studentId: string, repository: string): PodMatch[] {
  return pods.filter(
    (pod) => pod.studentIds.has(studentId) && pod.targets.some((target) => repositoryMatchesOrganisation(repository, target)),
  );
}

function podLabel(pods: PodMatch[]): { podName: string; organisationName: string } {
  const organisations = [...new Set(pods.map((pod) => pod.organisationName))];
  return {
    podName: pods.map((pod) => pod.name).join(", "),
    organisationName: organisations.join(", "),
  };
}

export async function listMentorProgramPullRequests(
  userId: string,
  programId: string,
): Promise<MentorSuccess<MentorProgramPullRequests> | MentorError> {
  const actor = await requireMentorActor(userId);
  if (!actor.ok) {
    return actor;
  }
  const enrollment = await enrolledProgram(actor.data.mentorId, programId);
  if (!enrollment) {
    return mentorInvalid("Program not found.");
  }

  const pods = await mentorPods(actor.data.mentorId, programId);
  const studentIds = [...new Set(pods.flatMap((pod) => [...pod.studentIds]))];
  if (studentIds.length === 0) {
    return { ok: true, data: { programName: enrollment.program.name, truncated: false, items: [] } };
  }

  const submissions = await db.pRSubmission.findMany({
    where: { studentId: { in: studentIds } },
    orderBy: { submittedAt: "desc" },
    take: SUBMISSION_LIMIT,
    select: {
      id: true,
      studentId: true,
      repository: true,
      githubPrUrl: true,
      status: true,
      reviewState: true,
      submittedAt: true,
      student: { select: { user: { select: { firstName: true, lastName: true } } } },
    },
  });

  const items = submissions.flatMap((submission) => {
    const matched = matchingPods(pods, submission.studentId, submission.repository);
    if (matched.length === 0) {
      return [];
    }
    const labels = podLabel(matched);
    return [
      {
        submissionId: submission.id,
        studentName: `${submission.student.user.firstName} ${submission.student.user.lastName}`,
        podName: labels.podName,
        organisationName: labels.organisationName,
        repository: submission.repository,
        githubPrUrl: submission.githubPrUrl,
        submittedAt: submission.submittedAt,
        status: submission.status,
        reviewState: submission.reviewState,
      },
    ];
  });

  return {
    ok: true,
    data: { programName: enrollment.program.name, truncated: submissions.length === SUBMISSION_LIMIT, items },
  };
}

export async function findPodSubmission(mentorId: string, programId: string, submissionId: string): Promise<PodSubmissionAccess | null> {
  if (!parseUuid(submissionId) || !(await enrolledProgram(mentorId, programId))) {
    return null;
  }
  const submission = await db.pRSubmission.findUnique({
    where: { id: submissionId },
    select: { id: true, studentId: true, repository: true, student: { select: { userId: true } } },
  });
  if (!submission) {
    return null;
  }
  const matched = matchingPods(await mentorPods(mentorId, programId), submission.studentId, submission.repository);
  if (matched.length === 0) {
    return null;
  }
  const labels = podLabel(matched);
  return {
    submissionId: submission.id,
    studentUserId: submission.student.userId,
    podName: labels.podName,
    organisationName: labels.organisationName,
  };
}
