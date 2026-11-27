import { notFound } from "next/navigation";

import { WeekSessions } from "@/components/student/sprint-weeks";
import { requireStudent } from "@/lib/auth/authorization";
import { getEnrolledProgram } from "@/lib/student/programs";

export const metadata = { title: "Week sessions" };

export default async function StudentWeekSessionsPage({ params }: { params: Promise<{ programId: string; monthId: string; weekNumber: string }> }) {
  const { programId, monthId, weekNumber } = await params;
  const week = Number(weekNumber);
  if (!Number.isInteger(week) || week < 1) {
    notFound();
  }
  const student = await requireStudent();
  const program = await getEnrolledProgram(student.id, programId);
  const sprint = program?.months.find((month) => month.id === monthId);
  const chosen = sprint?.weeks.find((item) => item.weekNumber === week);
  if (!program || !sprint || !chosen || sprint.locked) {
    notFound();
  }

  return (
    <main>
      <WeekSessions
        programId={program.id}
        sprintId={sprint.id}
        programName={program.name}
        weekNumber={chosen.weekNumber}
        weekLabel={chosen.label}
        target={chosen.target}
        submitted={chosen.submitted}
        assignments={chosen.assignments}
        sessions={sprint.sessions.filter((session) => session.weekNumber === chosen.weekNumber)}
      />
    </main>
  );
}
