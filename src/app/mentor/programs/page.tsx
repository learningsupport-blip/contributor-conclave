import { MentorPrograms, MyPrograms } from "@/components/mentor/program-enrollment";
import { MentorSection } from "@/components/mentor/section";
import { ErrorState } from "@/components/ui/error-state";
import { requireMentor } from "@/lib/auth/authorization";
import { listMentorPrograms } from "@/lib/mentor/program-enrollment";

export const metadata = { title: "My Programs" };

export default async function MyProgramsPage() {
  const mentor = await requireMentor();
  const programs = await listMentorPrograms(mentor.id);

  return (
    <MentorSection
      title="My Programs"
      description="Programs that are open for you appear here after your profile is complete. Organisation choices stay locked until a super admin unlocks them."
    >
      {programs.ok ? (
        <>
          <MentorPrograms offers={programs.data.offers} />
          {programs.data.enrolled.length > 0 || programs.data.offers.length === 0 ? (
            <MyPrograms programs={programs.data.enrolled} />
          ) : null}
        </>
      ) : (
        <ErrorState title="Programs unavailable" message={programs.message} />
      )}
    </MentorSection>
  );
}
