import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { focusRing } from "@/components/ui/styles";
import { requireStudent } from "@/lib/auth/authorization";
import { listEnrolledPrograms } from "@/lib/student/programs";

export const metadata = { title: "Program Onboarding" };

export default async function StudentOnboardingPage() {
  const student = await requireStudent();
  const programs = await listEnrolledPrograms(student.id);

  return (
    <main className="flex flex-col gap-6">
      <Link href="/student/overview" className={`w-fit text-sm font-medium underline-offset-4 hover:underline ${focusRing}`}>
        Overview
      </Link>
      <PageHeader title="Program Onboarding" description="Getting started with your program." />
      {programs.length === 0 ? (
        <p className="text-sm text-ink/70 dark:text-paper/70">You are not enrolled in a program.</p>
      ) : (
        <section className="border border-ink/20 p-4 sm:p-6 dark:border-paper/20">
          <h2 className="text-lg font-medium">Your programs</h2>
          <ul className="mt-4 flex flex-col gap-2">
            {programs.map((program) => (
              <li key={program.id} className="text-sm">
                {program.name}
                <span className="text-ink/70 dark:text-paper/70"> · {program.spanLabel}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-ink/70 dark:text-paper/70">Onboarding tasks will appear here.</p>
        </section>
      )}
    </main>
  );
}
