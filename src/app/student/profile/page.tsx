import { ProfileForm } from "@/components/account/profile-form";
import { StudentSection } from "@/components/student/student-section";
import { ErrorState } from "@/components/ui/error-state";
import { requireStudent } from "@/lib/auth/authorization";
import { getStudentAccount } from "@/lib/student/dashboard";

export const metadata = { title: "Profile" };

export default async function StudentProfilePage() {
  const user = await requireStudent();
  const student = await getStudentAccount(user.id);

  if (!student) {
    return (
      <StudentSection crumb="Profile" title="Profile" description="Update the details saved on your student account.">
        <ErrorState title="Student profile missing" message="This account has no student profile." />
      </StudentSection>
    );
  }

  return (
    <StudentSection crumb="Profile" title="Profile" description="Update the details saved on your student account.">
      <ProfileForm
        values={{
          firstName: student.firstName,
          lastName: student.lastName,
          email: student.email,
          niatId: student.niatId,
          universityName: student.universityName,
          batch: student.batch,
          mobileNumber: student.mobileNumber ?? "",
          githubUsername: student.githubUsername ?? "",
          showStudent: true,
          showMentor: false,
        }}
      />
    </StudentSection>
  );
}
