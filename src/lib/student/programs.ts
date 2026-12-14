import { db } from "@/lib/db";
import { gsocOrganisationWhere, organisationAcceptsRepository } from "@/lib/student/program-organisations";
import { mergeRate, reselectionIsOpen, type OrganisationRoleName } from "@/lib/student/program-enrollment-shared";
import { syncProgramContributionStatus } from "@/lib/github/contribution-status";
import { rankLeaderboard, scoreContributions, type LeaderboardRow } from "@/lib/student/leaderboard";
import { qualifySprint, sprintIsLocked } from "@/lib/student/sprint-qualification";
import { describeSprints, formatIsoDate, formatRange, PREP_PULL_REQUESTS, prepWindow, type SprintSchedule, type SprintWeek } from "@/lib/superadmin/program-schedule";
import type { OrganisationChangeView } from "@/lib/student/organisation-change";
import { sessionStatus, type SessionStatus } from "@/lib/student/session-status";
import { listStudentOrganisationChanges } from "@/lib/superadmin/student-organisation-changes";
import { formatSessionCardLabel, SESSION_TIME_ZONE } from "@/lib/superadmin/session-time";

const sessionDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: SESSION_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function sessionWeekNumber(startsAt: Date, podWeek: number | null, weeks: SprintWeek[]): number | null {
  if (podWeek !== null) {
    const exact = weeks.find((week) => week.weekNumber === podWeek);
    if (exact) {
      return exact.weekNumber;
    }
    const last = weeks[weeks.length - 1];
    if (last && podWeek >= last.weekNumber) {
      return last.weekNumber;
    }
  }
  const day = sessionDayFormat.format(startsAt);
  return weeks.find((week) => day >= week.startsOn && day <= week.endsOn)?.weekNumber ?? null;
}

export type EnrolledProgram = {
  id: string;
  name: string;
  spanLabel: string;
  gPoints: number;
  active: boolean;
};

export type WeekAssignment = {
  id: string;
  url: string;
  repository: string;
  organisationName: string | null;
};

export type EnrolledWeek = {
  weekNumber: number;
  label: string;
  endsOn: string;
  submitted: number;
  target: number;
  assignments: WeekAssignment[];
};

export type EnrolledSession = {
  id: string;
  name: string;
  startsAtLabel: string;
  meetingUrl: string;
  recordingUrl: string | null;
  discordUrl: string | null;
  status: SessionStatus;
  weekNumber: number | null;
  mentorNames: string[];
};

export type OrganisationStanding = {
  id: string;
  name: string;
  role: OrganisationRoleName;
  raised: number;
  merged: number;
  mergeRate: number;
};

export type EnrolledMonth = {
  id: string;
  monthNumber: number;
  sprintName: string;
  rangeLabel: string;
  startsOn: string;
  endsOn: string;
  monthlyPullRequests: number;
  weeklyPullRequests: number;
  submitted: number;
  qualified: boolean;
  open: boolean;
  locked: boolean;
  mentorNames: string[];
  previousMentorNames: string[];
  announcementUrl: string | null;
  weeks: EnrolledWeek[];
  sessions: EnrolledSession[];
};

export type EnrolledPrep = {
  startsOn: string;
  endsOn: string;
  rangeLabel: string;
  required: number;
  submitted: number;
  qualified: boolean;
};

export type ProgramLeaderboard = {
  position: number;
  raised: number;
  gPoints: number;
  rows: (LeaderboardRow & { viewer: boolean })[];
};

export type EnrolledProgramDetail = EnrolledProgram & {
  today: string;
  reselectionOpen: boolean;
  organisationsUnlocked: boolean;
  organisationChangeRequested: boolean;
  organisations: OrganisationStanding[];
  organisationChanges: OrganisationChangeView[];
  prep: EnrolledPrep;
  leaderboard: ProgramLeaderboard;
  months: EnrolledMonth[];
};

type OrganisationTarget = {
  id: string;
  name: string;
  role: OrganisationRoleName;
  websiteUrl: string;
  repositoryUrl: string;
  umbrella?: boolean;
  githubLinks?: { repositoryUrl: string }[];
  otherLinks?: { repositoryUrl: string }[];
  projects: { websiteUrl: string; repositoryUrl: string }[];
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

function completeEnrollment(userId: string) {
  return {
    student: { userId },
    AND: [
      { organisations: { some: { role: "PRIMARY" as const, organisation: gsocOrganisationWhere } } },
      { organisations: { some: { role: "SECONDARY" as const, organisation: gsocOrganisationWhere } } },
    ],
  };
}

function matchesOrganisation(
  repository: string,
  organisation: {
    name: string;
    websiteUrl: string;
    repositoryUrl: string;
    umbrella?: boolean;
    githubLinks?: { repositoryUrl: string }[];
    otherLinks?: { repositoryUrl: string }[];
    projects: { websiteUrl: string; repositoryUrl: string }[];
  },
): boolean {
  return organisationAcceptsRepository(repository, organisation);
}

function standingsFor(
  organisations: OrganisationTarget[],
  submissions: { repository: string; mergedAt: Date | null }[],
): OrganisationStanding[] {
  return organisations.map((organisation) => {
    const matched = submissions.filter((submission) => matchesOrganisation(submission.repository, organisation));
    const raised = matched.length;
    const merged = matched.filter((submission) => submission.mergedAt !== null).length;
    return {
      id: organisation.id,
      name: organisation.name,
      role: organisation.role,
      raised,
      merged,
      mergeRate: mergeRate(raised, merged),
    };
  });
}

function februaryEndsOn(schedule: SprintSchedule[], endsOn: Date, months: { calendarMonth: number }[]): string | null {
  const described = describeSprints(schedule, endsOn);
  if (!described.ok) {
    return null;
  }
  const index = months.findIndex((month) => month.calendarMonth === 2);
  if (index < 0) {
    return null;
  }
  return described.sprints[index]?.endsOn ?? null;
}

async function programLeaderboard(programId: string, viewerUserId: string): Promise<ProgramLeaderboard> {
  const enrollments = await db.programEnrollment.findMany({
    where: {
      programId,
      AND: [
        { organisations: { some: { role: "PRIMARY", organisation: gsocOrganisationWhere } } },
        { organisations: { some: { role: "SECONDARY", organisation: gsocOrganisationWhere } } },
      ],
    },
    select: {
      student: { select: { id: true, user: { select: { id: true, firstName: true, lastName: true } } } },
      organisations: {
        where: { organisation: gsocOrganisationWhere },
        select: { organisation: { select: organisationSelect } },
      },
    },
  });
  const studentIds = enrollments.map((enrollment) => enrollment.student.id);
  const [submissions, prep] = await Promise.all([
    db.pRSubmission.findMany({
      where: { studentId: { in: studentIds } },
      select: { studentId: true, githubPrUrl: true, repository: true, mergedAt: true },
    }),
    db.prepSubmission.findMany({
      where: { programId, studentId: { in: studentIds } },
      select: { studentId: true, githubPrUrl: true, mergedAt: true },
    }),
  ]);
  const rows = rankLeaderboard(
    enrollments.map((enrollment) => {
      const score = scoreContributions(
        enrollment.organisations.map((choice) => choice.organisation),
        submissions
          .filter((submission) => submission.studentId === enrollment.student.id)
          .map((submission) => ({ url: submission.githubPrUrl, repository: submission.repository, mergedAt: submission.mergedAt })),
        prep
          .filter((submission) => submission.studentId === enrollment.student.id)
          .map((submission) => ({ url: submission.githubPrUrl, mergedAt: submission.mergedAt })),
      );
      return {
        userId: enrollment.student.user.id,
        name: `${enrollment.student.user.firstName} ${enrollment.student.user.lastName}`,
        raised: score.raised,
        gPoints: score.gPoints,
      };
    }),
  ).map((row) => ({ ...row, viewer: row.userId === viewerUserId }));
  const viewer = rows.find((row) => row.viewer);
  return {
    position: viewer?.position ?? rows.length + 1,
    raised: viewer?.raised ?? 0,
    gPoints: viewer?.gPoints ?? 0,
    rows,
  };
}

async function enrolledProductId(userId: string): Promise<string | null> {
  const profile = await db.studentProfile.findUnique({
    where: { userId },
    select: { productId: true },
  });
  return profile?.productId ?? null;
}

export async function listEnrolledPrograms(userId: string): Promise<EnrolledProgram[]> {
  const productId = await enrolledProductId(userId);
  if (!productId) {
    return [];
  }

  const programs = await db.program.findMany({
    where: { products: { some: { productId } }, enrollments: { some: completeEnrollment(userId) } },
    orderBy: { name: "asc" },
    take: 20,
    select: { id: true },
  });
  await Promise.all(programs.map((program) => syncProgramContributionStatus(program.id)));
  const [listed, submissions] = await Promise.all([
    db.program.findMany({
      where: { id: { in: programs.map((program) => program.id) } },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        active: true,
        startsOn: true,
        endsOn: true,
        enrollments: {
          where: { student: { userId } },
          select: {
            organisations: {
              where: { organisation: gsocOrganisationWhere },
              select: { role: true, organisation: { select: organisationSelect } },
            },
          },
        },
      },
    }),
    db.pRSubmission.findMany({
      where: { student: { userId } },
      select: { repository: true, mergedAt: true },
    }),
  ]);

  return listed.map((program) => {
    const organisations = (program.enrollments[0]?.organisations ?? []).map((choice) => ({ ...choice.organisation, role: choice.role }));
    const standings = standingsFor(organisations, submissions);
    return {
      id: program.id,
      name: program.name,
      spanLabel: formatRange(program.startsOn, program.endsOn),
      gPoints: standings.reduce((total, organisation) => total + organisation.merged, 0),
      active: program.active,
    };
  });
}

export function programIdFromStudentPath(pathname: string): string | null {
  const match = pathname.match(
    /^\/student\/programs\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})(?:\/|$)/i,
  );
  return match?.[1] ?? null;
}

export async function enrolledProgramName(userId: string, programId: string): Promise<string | null> {
  const program = await db.program.findFirst({
    where: { id: programId, enrollments: { some: { student: { userId } } } },
    select: { name: true },
  });
  return program?.name ?? null;
}

export async function getEnrolledProgram(userId: string, programId: string): Promise<EnrolledProgramDetail | null> {
  const productId = await enrolledProductId(userId);
  if (!productId) {
    return null;
  }

  const program = await db.program.findFirst({
    where: {
      id: programId,
      active: true,
      products: { some: { productId } },
      enrollments: { some: completeEnrollment(userId) },
    },
    select: {
      id: true,
      name: true,
      startsOn: true,
      endsOn: true,
      reselectionOpen: true,
      months: {
        orderBy: { monthNumber: "asc" },
        select: {
          id: true,
          monthNumber: true,
          sprintName: true,
          calendarYear: true,
          calendarMonth: true,
          startDay: true,
          monthlyPullRequests: true,
          weeklyPullRequests: true,
        },
      },
      enrollments: {
        where: { student: { userId } },
        select: {
          id: true,
          reselectionOpen: true,
          organisationsUnlocked: true,
          organisationChangeRequested: true,
          progressGrants: { select: { monthId: true } },
          organisations: {
            where: { organisation: gsocOrganisationWhere },
            select: { role: true, organisation: { select: organisationSelect } },
          },
        },
      },
    },
  });
  const enrollment = program?.enrollments[0];
  if (!program || !enrollment) {
    return null;
  }

  const organisations = enrollment.organisations.map((choice) => ({ ...choice.organisation, role: choice.role }));
  await syncProgramContributionStatus(program.id);
  const primary = organisations.find((organisation) => organisation.role === "PRIMARY");
  const [submissions, sessions, pods, assignments, prepRows] = await Promise.all([
    db.pRSubmission.findMany({
      where: { student: { userId } },
      select: { id: true, submittedAt: true, repository: true, mergedAt: true },
    }),
    db.programSession.findMany({
      where: {
        programId,
        OR: [
          ...(primary
            ? [
                {
                  audience: "ORGANISATION" as const,
                  mentors: { some: { mentor: { organisationAssignments: { some: { organisationId: primary.id } } } } },
                },
              ]
            : []),
          { audience: { in: ["INDIVIDUAL", "GROUP"] }, students: { some: { enrollmentId: enrollment.id } } },
          { audience: "POD", pod: { students: { some: { enrollmentId: enrollment.id } } } },
        ],
      },
      orderBy: { startsAt: "asc" },
      select: {
        id: true,
        monthId: true,
        name: true,
        startsAt: true,
        meetingUrl: true,
        recordingUrl: true,
        pod: { select: { discordUrl: true, weekNumber: true } },
        mentors: { select: { mentor: { select: { user: { select: { firstName: true, lastName: true } } } } } },
      },
    }),
    db.programPod.findMany({
      where: { programId, students: { some: { enrollmentId: enrollment.id } } },
      select: {
        monthId: true,
        discordUrl: true,
        mentor: { select: { user: { select: { firstName: true, lastName: true } } } },
        students: {
          where: { enrollmentId: enrollment.id },
          select: { previousMentor: { select: { user: { select: { firstName: true, lastName: true } } } } },
        },
      },
    }),
    db.sprintAssignment.findMany({
      where: { enrollmentId: enrollment.id },
      select: {
        id: true,
        monthId: true,
        weekNumber: true,
        submissionId: true,
        organisation: { select: { name: true } },
        submission: { select: { githubPrUrl: true, repository: true } },
      },
    }),
    db.prepSubmission.findMany({
      where: { programId, student: { userId } },
      select: { id: true },
    }),
  ]);
  const standings = standingsFor(organisations, submissions);
  const assignedSubmissionIds = new Set(assignments.map((assignment) => assignment.submissionId));
  const primarySubmittedOn = submissions
    .filter((submission) => primary && matchesOrganisation(submission.repository, primary) && !assignedSubmissionIds.has(submission.id))
    .map((submission) => formatIsoDate(submission.submittedAt));
  const today = formatIsoDate(new Date());
  const now = new Date();
  const schedule: SprintSchedule[] = program.months.map((month) => ({
    sprintName: month.sprintName,
    calendarYear: month.calendarYear,
    calendarMonth: month.calendarMonth,
    startDay: month.startDay,
  }));
  const described = describeSprints(schedule, program.endsOn);
  const prepWindowForProgram = prepWindow(program.startsOn);
  const prepSubmitted = prepRows.length;
  const prepQualified = prepSubmitted >= PREP_PULL_REQUESTS;
  const leaderboard = await programLeaderboard(program.id, userId);
  const grants = new Set(enrollment.progressGrants.map((grant) => grant.monthId));
  const qualifications = program.months.map((month, index) => {
    const sprint = described.ok ? described.sprints[index] : undefined;
    return sprint
      ? qualifySprint({
          startsOn: sprint.startsOn,
          endsOn: sprint.endsOn,
          monthlyPullRequests: month.monthlyPullRequests,
          weeklyPullRequests: month.weeklyPullRequests,
          weeks: sprint.weeks,
          submittedOn: primarySubmittedOn,
          today,
        })
      : null;
  });

  return {
    id: program.id,
    name: program.name,
    spanLabel: formatRange(program.startsOn, program.endsOn),
    gPoints: leaderboard.gPoints,
    active: true,
    today,
    reselectionOpen: reselectionIsOpen({
      februaryEndsOn: februaryEndsOn(schedule, program.endsOn, program.months),
      today,
      programOpen: program.reselectionOpen,
      enrollmentOpen: enrollment.reselectionOpen,
    }),
    organisationsUnlocked: enrollment.organisationsUnlocked,
    organisationChangeRequested: enrollment.organisationChangeRequested,
    organisations: standings,
    organisationChanges: await listStudentOrganisationChanges(enrollment.id),
    prep: {
      startsOn: prepWindowForProgram.startsOn,
      endsOn: prepWindowForProgram.endsOn,
      rangeLabel: prepWindowForProgram.rangeLabel,
      required: PREP_PULL_REQUESTS,
      submitted: prepSubmitted,
      qualified: prepQualified,
    },
    leaderboard,
    months: program.months.map((month, index) => {
      const sprint = described.ok ? described.sprints[index] : undefined;
      const qualification = qualifications[index] ?? null;
      const locked = sprintIsLocked(index, qualifications[index - 1]?.qualified ?? false, grants.has(month.id));
      const monthAssignments = assignments.filter((assignment) => assignment.monthId === month.id);
      const submitted = (qualification?.submitted ?? 0) + monthAssignments.length;
      return {
        id: month.id,
        monthNumber: month.monthNumber,
        sprintName: month.sprintName,
        rangeLabel: sprint?.rangeLabel ?? "",
        startsOn: sprint?.startsOn ?? "",
        endsOn: sprint?.endsOn ?? "",
        monthlyPullRequests: month.monthlyPullRequests,
        weeklyPullRequests: month.weeklyPullRequests,
        submitted,
        qualified: submitted >= month.monthlyPullRequests,
        open: qualification?.open ?? false,
        locked,
        mentorNames: [
          ...new Set(
            pods.flatMap((pod) =>
              pod.monthId === month.id && pod.mentor ? [`${pod.mentor.user.firstName} ${pod.mentor.user.lastName}`] : [],
            ),
          ),
        ],
        previousMentorNames: [
          ...new Set(
            pods.flatMap((pod) =>
              pod.monthId === month.id
                ? pod.students.flatMap((student) =>
                    student.previousMentor ? [`${student.previousMentor.user.firstName} ${student.previousMentor.user.lastName}`] : [],
                  )
                : [],
            ),
          ),
        ],
        announcementUrl: pods.find((pod) => pod.monthId === month.id && pod.discordUrl)?.discordUrl ?? null,
        weeks: (sprint?.weeks ?? []).map((week) => {
          const pace = qualification?.weeks.find((item) => item.weekNumber === week.weekNumber);
          const placed = monthAssignments.filter((assignment) => assignment.weekNumber === week.weekNumber);
          return {
            weekNumber: week.weekNumber,
            label: week.label,
            endsOn: week.endsOn,
            submitted: (pace?.submitted ?? 0) + placed.length,
            target: month.weeklyPullRequests,
            assignments: placed.map((assignment) => ({
              id: assignment.id,
              url: assignment.submission.githubPrUrl,
              repository: assignment.submission.repository,
              organisationName: assignment.organisation?.name ?? null,
            })),
          };
        }),
        sessions: sessions
          .filter((session) => session.monthId === month.id)
          .map((session) => ({
            id: session.id,
            name: session.name,
            startsAtLabel: formatSessionCardLabel(session.startsAt),
            meetingUrl: session.meetingUrl,
            recordingUrl: session.recordingUrl,
            discordUrl: session.pod?.discordUrl ?? null,
            status: sessionStatus(session.startsAt, now),
            weekNumber: sessionWeekNumber(session.startsAt, session.pod?.weekNumber ?? null, sprint?.weeks ?? []),
            mentorNames: session.mentors.map((link) => `${link.mentor.user.firstName} ${link.mentor.user.lastName}`),
          })),
      };
    }),
  };
}
