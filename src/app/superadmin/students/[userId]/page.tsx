import Link from "next/link";
import { notFound } from "next/navigation";

import { StudentProgramControls } from "@/components/superadmin/student-program-controls";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { getStudentProgramControl } from "@/lib/superadmin/student-programs";

export const metadata = { title: "Student program" };

export default async function StudentProgramPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const actor = await requireScreen("students");
  const control = await getStudentProgramControl(actor.id, userId);
  if (!control.ok) {
    if (control.message === "Student not found.") {
      notFound();
    }
    return (
      <main>
        <ErrorState title="Student unavailable" message={control.message} />
      </main>
    );
  }

  return (
    <main className="flex flex-col gap-6">
      <Link href="/superadmin/students" className="text-sm font-medium underline-offset-4 hover:underline">
        Student Management
      </Link>
      <PageHeader
        title={control.data.name}
        description="Override the primary and secondary organisations, open reselection without waiting for February, approve the next sprint, and mark pull requests merged."
      />
      <StudentProgramControls studentUserId={userId} programs={control.data.programs} />
    </main>
  );
}
