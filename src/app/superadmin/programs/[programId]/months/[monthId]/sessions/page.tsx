import { notFound } from "next/navigation";

import { SprintSessions } from "@/components/superadmin/sprint-sessions";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { listPodStudentChoices } from "@/lib/superadmin/program-pods";
import { listSessionMentors } from "@/lib/superadmin/program-sessions";
import { getProgram, listLinkableOrganisations } from "@/lib/superadmin/programs";

export const metadata = { title: "Pod Management" };

export default async function MonthSessionsPage({ params }: { params: Promise<{ programId: string; monthId: string }> }) {
  const { programId, monthId } = await params;
  const actor = await requireScreen("programs");
  const [program, organisations, mentors, students] = await Promise.all([
    getProgram(actor.id, programId),
    listLinkableOrganisations(actor.id),
    listSessionMentors(actor.id),
    listPodStudentChoices(actor.id, programId),
  ]);

  if (!program.ok) {
    if (program.message === "Program not found.") {
      notFound();
    }
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Program unavailable" message={program.message} />
      </main>
    );
  }
  const month = program.data.months.find((item) => item.id === monthId);
  if (!month) {
    notFound();
  }
  if (!organisations.ok) {
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Organisations unavailable" message={organisations.message} />
      </main>
    );
  }
  if (!mentors.ok) {
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Mentors unavailable" message={mentors.message} />
      </main>
    );
  }
  if (!students.ok) {
    return (
      <main className="flex flex-col gap-6">
        <ErrorState title="Students unavailable" message={students.message} />
      </main>
    );
  }

  const linkedOrganisations = organisations.data.filter(
    (organisation) => program.data.organisationIds.includes(organisation.id) && organisation.program.trim().toLowerCase() === "gsoc",
  );
  const organisationMentors = mentors.data.filter((mentor) =>
    mentor.organisationIds.some((id) => linkedOrganisations.some((organisation) => organisation.id === id)),
  );

  return (
    <main className="flex flex-1 flex-col gap-6">
      <PageHeader title="Pod Management" description={`${month.sprintName} · ${month.rangeLabel || `Month ${month.monthNumber}`}`} />
      <SprintSessions
        programId={program.data.id}
        monthId={month.id}
        sessions={month.sessions.filter((session) => session.audience === "ORGANISATION")}
        mentors={organisationMentors}
        weeks={month.weeks}
        pods={month.pods}
        podSessions={month.sessions.filter((session) => session.audience === "POD")}
        students={students.data}
      />
    </main>
  );
}
