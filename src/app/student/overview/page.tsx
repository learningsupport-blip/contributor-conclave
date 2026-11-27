import { EnrolledHome } from "@/components/student/enrolled-home";
import { OrganisationSelection } from "@/components/student/organisation-selection";
import { ProgramEnrollment } from "@/components/student/program-enrollment";
import { requireStudent } from "@/lib/auth/authorization";
import { listOrganisationChoices, listProgramOffers } from "@/lib/student/program-enrollment";
import { listEnrolledPrograms } from "@/lib/student/programs";

export const metadata = { title: "Overview" };

export default async function StudentOverviewPage() {
  const student = await requireStudent();
  const [offers, choices, programs] = await Promise.all([
    listProgramOffers(student.id),
    listOrganisationChoices(student.id),
    listEnrolledPrograms(student.id),
  ]);

  return (
    <main className="flex flex-col gap-8">
      <ProgramEnrollment offers={offers} />
      <OrganisationSelection choices={choices} />
      {programs.length > 0 ? <EnrolledHome programs={programs} /> : null}
    </main>
  );
}
