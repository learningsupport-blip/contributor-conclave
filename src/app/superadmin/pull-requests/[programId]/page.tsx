import Link from "next/link";
import { notFound } from "next/navigation";

import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { focusRing } from "@/components/ui/styles";
import { requireScreen } from "@/lib/auth/authorization";
import { getPullRequestProgram } from "@/lib/superadmin/pull-request-programs";

export const metadata = { title: "PR Management" };

export default async function ProgramPullRequestPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const actor = await requireScreen("prs");
  const program = await getPullRequestProgram(actor.id, programId);
  if (!program.ok) {
    if (program.code === "invalid") {
      notFound();
    }
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Program unavailable" message={program.message} />
      </main>
    );
  }

  const cards = [
    {
      href: `/superadmin/pull-requests/${program.data.id}/mentors`,
      title: "Mentor PR Management",
      text: "Pull requests mentors raised in an assigned organisation, with GitHub status and a manual score.",
    },
    {
      href: `/superadmin/pull-requests/${program.data.id}/students`,
      title: "Student PR Management",
      text: "Pre Month Prep submissions and pull requests students raised for this program, with a manual score.",
    },
  ];

  return (
    <main className="flex flex-col gap-6">
      <p className="text-sm">
        <Link className={`underline underline-offset-4 ${focusRing}`} href="/superadmin/pull-requests">
          PR Management
        </Link>
      </p>
      <PageHeader title={program.data.name} description="Choose whose pull requests to review." />
      <ul className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <li key={card.href}>
            <Link
              href={card.href}
              className={`flex h-full flex-col gap-3 border border-ink/15 px-6 py-8 dark:border-paper/15 ${focusRing}`}
            >
              <h2 className="text-xl font-semibold">{card.title}</h2>
              <p className="text-sm text-ink/75 dark:text-paper/75">{card.text}</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
