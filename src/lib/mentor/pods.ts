import { db } from "@/lib/db";
import { mentorInvalid, parseUuid, requireMentorActor, type MentorError, type MentorSuccess } from "@/lib/mentor/access";

export type MentorPodMeeting = {
  id: string;
  name: string;
  startsAt: Date;
  meetingUrl: string;
};

export type MentorPodStudent = {
  enrollmentId: string;
  name: string;
  batch: string | null;
  university: string | null;
};

export type MentorPod = {
  id: string;
  name: string;
  organisationName: string;
  sprintName: string;
  weekNumber: number;
  discordUrl: string | null;
  meetings: MentorPodMeeting[];
  students: MentorPodStudent[];
};

export type MentorProgramPods = {
  programName: string;
  pods: MentorPod[];
};

export async function listMentorProgramPods(userId: string, programId: string): Promise<MentorSuccess<MentorProgramPods> | MentorError> {
  const actor = await requireMentorActor(userId);
  if (!actor.ok) {
    return actor;
  }
  if (!parseUuid(programId)) {
    return mentorInvalid("Program not found.");
  }

  const enrollment = await db.mentorProgramEnrollment.findUnique({
    where: { mentorId_programId: { mentorId: actor.data.mentorId, programId } },
    select: { program: { select: { name: true } } },
  });
  if (!enrollment) {
    return mentorInvalid("Program not found.");
  }

  const pods = await db.programPod.findMany({
    where: { programId, mentorId: actor.data.mentorId },
    orderBy: [{ month: { monthNumber: "asc" } }, { weekNumber: "asc" }, { name: "asc" }],
    take: 100,
    select: {
      id: true,
      name: true,
      weekNumber: true,
      discordUrl: true,
      organisation: { select: { name: true } },
      month: { select: { sprintName: true } },
      sessions: {
        orderBy: { startsAt: "asc" },
        take: 20,
        select: { id: true, name: true, startsAt: true, meetingUrl: true },
      },
      students: {
        orderBy: { enrollment: { student: { user: { firstName: "asc" } } } },
        select: {
          enrollmentId: true,
          enrollment: {
            select: {
              student: {
                select: {
                  batch: true,
                  universityName: true,
                  user: { select: { firstName: true, lastName: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  return {
    ok: true,
    data: {
      programName: enrollment.program.name,
      pods: pods.map((pod) => ({
        id: pod.id,
        name: pod.name,
        organisationName: pod.organisation.name,
        sprintName: pod.month.sprintName,
        weekNumber: pod.weekNumber,
        discordUrl: pod.discordUrl,
        meetings: pod.sessions.map((session) => ({
          id: session.id,
          name: session.name,
          startsAt: session.startsAt,
          meetingUrl: session.meetingUrl,
        })),
        students: pod.students.map((student) => ({
          enrollmentId: student.enrollmentId,
          name: `${student.enrollment.student.user.firstName} ${student.enrollment.student.user.lastName}`,
          batch: student.enrollment.student.batch,
          university: student.enrollment.student.universityName,
        })),
      })),
    },
  };
}
