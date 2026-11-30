import Link from "next/link";
import { notFound } from "next/navigation";

import { submitStudentPrepAction } from "@/app/actions/prep";
import { PrepForm } from "@/components/prep/prep-form";
import { buttonCorners, focusRing } from "@/components/ui/styles";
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
      <div className="flex items-center gap-3 border-b border-ink/15 pb-4 dark:border-paper/15">
        <Link
          href={`/student/programs/${board.programId}`}
          aria-label="Back to sprint sequence"
          className={`inline-flex size-9 items-center justify-center border border-ink/20 dark:border-paper/25 ${buttonCorners} ${focusRing}`}
        >
          <span aria-hidden="true">←</span>
        </Link>
        <p className="text-sm font-medium sm:text-base">{board.programName}</p>
      </div>
      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Pre Month Prep</h1>
      </div>
      <PrepForm board={board} action={submitStudentPrepAction} />
    </main>
  );
}
