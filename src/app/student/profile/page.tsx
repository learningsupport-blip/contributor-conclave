import { ProfileForm } from "@/components/account/profile-form";
import { StudentSection } from "@/components/student/student-section";
import { ErrorState } from "@/components/ui/error-state";
import { requireStudent } from "@/lib/auth/authorization";
import { getStudentAccount } from "@/lib/student/dashboard";
import { studentProfileGate } from "@/lib/student/profile-completion";

export const metadata = { title: "Profile" };

export default async function StudentProfilePage() {
  const user = await requireStudent();
  const [student, gate] = await Promise.all([getStudentAccount(user.id), studentProfileGate(user.id)]);

  if (!student) {
    return (
      <StudentSection crumb="Profile" title="Profile" description="Update the details saved on your student account.">
        <ErrorState title="Student profile missing" message="This account has no student profile." />
      </StudentSection>
    );
  }

  const niatCampus = gate.category === "NIAT";
  const campus =
    gate.campuses.find((item) => item.id === student.universityId) ??
    gate.campuses.find((item) => item.name === student.universityName);
  const batch =
    gate.batches.find((item) => item.id === student.batchId) ??
    gate.batches.find((item) => item.universityId === campus?.id && item.year === student.batch);

  return (
    <StudentSection crumb="Profile" title="Profile" description="Update the details saved on your student account.">
      <ProfileForm
        campuses={gate.campuses}
        batches={gate.batches}
        values={{
          firstName: student.firstName,
          lastName: student.lastName,
          email: student.email,
          niatId: student.niatId,
          universityName: campus?.name || student.universityName,
          universityId: campus?.id ?? student.universityId,
          batch: batch?.year || student.batch,
          batchId: batch?.id ?? student.batchId,
          mobileNumber: student.mobileNumber ?? "",
          githubUsername: student.githubUsername ?? "",
          showStudent: true,
          showMentor: false,
          niatCampus,
        }}
      />
    </StudentSection>
  );
}
