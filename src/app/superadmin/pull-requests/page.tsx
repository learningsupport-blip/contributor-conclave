import Link from "next/link";

import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { focusRing } from "@/components/ui/styles";
import { requireScreen } from "@/lib/auth/authorization";
import { listPullRequestPrograms } from "@/lib/superadmin/pull-request-programs";

export const metadata = { title: "PR Management" };

export default async function PullRequestManagementPage() {
  const actor = await requireScreen("prs");
  const programs = await listPullRequestPrograms(actor.id);

  return (
    <main className="flex flex-col gap-6">
      <PageHeader title="PR Management" description="Choose a program to review its pull requests." />
      {!programs.ok ? (
        <ErrorState title="Programs unavailable" message={programs.message} />
      ) : programs.data.length === 0 ? (
        <p className="text-sm text-ink/75 dark:text-paper/75">No programs yet.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {programs.data.map((program) => (
            <li key={program.id}>
              <Link
                href={`/superadmin/pull-requests/${program.id}`}
                className={`flex h-full flex-col gap-3 border border-ink/15 px-6 py-8 dark:border-paper/15 ${focusRing}`}
              >
                <h2 className="text-xl font-semibold">{program.name}</h2>
                <p className="text-sm text-ink/75 dark:text-paper/75">
                  {program.startLabel} – {program.endLabel}
                </p>
                <p className="text-sm text-ink/75 dark:text-paper/75">{program.durationLabel}</p>
                {program.active ? null : <p className="text-sm text-ink/70 dark:text-paper/70">Unpublished</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
