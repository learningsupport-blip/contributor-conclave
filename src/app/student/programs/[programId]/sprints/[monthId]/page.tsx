import { notFound } from "next/navigation";

import { SprintWeeks } from "@/components/student/sprint-weeks";
import { requireStudent } from "@/lib/auth/authorization";
import { getEnrolledProgram } from "@/lib/student/programs";

export const metadata = { title: "Sprint" };

export default async function StudentSprintPage({ params }: { params: Promise<{ programId: string; monthId: string }> }) {
  const { programId, monthId } = await params;
  const student = await requireStudent();
  const program = await getEnrolledProgram(student.id, programId);
  const sprint = program?.months.find((month) => month.id === monthId);
  if (!program || !sprint) {
    notFound();
  }
  if (sprint.locked) {
    return (
      <main className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">{sprint.sprintName}</h1>
        <p className="max-w-2xl text-sm leading-6 text-ink/75 dark:text-paper/75">
          {sprint.monthNumber === 1
            ? "This sprint is locked. Submit one pull request in Pre Month Prep to open it."
            : "This sprint is locked. Qualify the previous sprint with your primary organisation, or ask an administrator to approve this sprint."}
        </p>
      </main>
    );
  }

  return (
    <main>
      <SprintWeeks
        programId={program.id}
        programName={program.name}
        sprint={sprint}
        today={program.today}
      />
    </main>
  );
}
