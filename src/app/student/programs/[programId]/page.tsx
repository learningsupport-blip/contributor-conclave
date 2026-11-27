import { notFound } from "next/navigation";

import { SprintSequence } from "@/components/student/sprint-sequence";
import { requireStudent } from "@/lib/auth/authorization";
import { getEnrolledProgram } from "@/lib/student/programs";

export const metadata = { title: "Sprint Sequence" };

export default async function StudentProgramPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const student = await requireStudent();
  const program = await getEnrolledProgram(student.id, programId);
  if (!program) {
    notFound();
  }

  return (
    <main>
      <SprintSequence program={program} />
    </main>
  );
}
