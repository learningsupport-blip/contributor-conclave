import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { focusRing } from "@/components/ui/styles";
import { requireMentor } from "@/lib/auth/authorization";

export const metadata = { title: "Overview" };

export default async function MentorPage() {
  const mentor = await requireMentor();

  return (
    <main className="flex flex-1 flex-col gap-6">
      <PageHeader title={`Hello, ${mentor.firstName}`} />
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center">
        <p className="text-xl font-semibold">Overview coming soon</p>
        <p className="text-ink/75 dark:text-paper/75">
          Go to the{" "}
          <Link href="/mentor/programs" className={`underline underline-offset-4 ${focusRing}`}>
            My Programs
          </Link>{" "}
          section.
        </p>
      </div>
    </main>
  );
}
