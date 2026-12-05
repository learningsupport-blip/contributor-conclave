import { notFound } from "next/navigation";

import { submitStudentPrepAction } from "@/app/actions/prep";
import { PrepForm } from "@/components/prep/prep-form";
import { requireStudent } from "@/lib/auth/authorization";
import { getStudentPrep } from "@/lib/prep/submissions";

export const metadata = { title: "Pre Month Prep" };

export default async function StudentPrepPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const student = await requireStudent();
  const board = await getStudentPrep(student.id, programId);
  if (!board) {
    notFound();
  }

  return (
    <main className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Pre Month Prep</h1>
      </div>
      <PrepForm board={board} action={submitStudentPrepAction} />
    </main>
  );
}
