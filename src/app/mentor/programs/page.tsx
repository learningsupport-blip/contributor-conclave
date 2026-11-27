import { MyPrograms } from "@/components/mentor/program-enrollment";
import { MentorSection } from "@/components/mentor/section";
import { ErrorState } from "@/components/ui/error-state";
import { requireMentor } from "@/lib/auth/authorization";
import { listMentorPrograms } from "@/lib/mentor/program-enrollment";

export const metadata = { title: "My Programs" };

export default async function MyProgramsPage() {
  const mentor = await requireMentor();
  const programs = await listMentorPrograms(mentor.id);

  return (
      <MentorSection title="My Programs" description="Open raised pull requests and assigned pods for a program you enrolled in. Organisation choices stay locked until a super admin unlocks them.">
      {!programs.ok ? <ErrorState title="Programs unavailable" message={programs.message} /> : <MyPrograms programs={programs.data.enrolled} />}
    </MentorSection>
  );
}
